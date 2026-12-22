use std::fs;
use std::io::Cursor;
use std::path::PathBuf;

use base64::{engine::general_purpose::STANDARD, Engine as _};
use uuid::Uuid;

use crate::core::crypto::{self, KdfParams, PinnedKey};
use crate::core::hardware;
use crate::core::win_protect;
use crate::core::wipe;
use crate::core::VaultManager;
use crate::models::AuthResult;

struct TempDirGuard(PathBuf);

impl TempDirGuard {
    fn new(label: &str) -> Self {
        let dir = std::env::temp_dir().join(format!("hs_test_{label}_{}", Uuid::new_v4()));
        fs::create_dir_all(&dir).expect("create temp test dir");
        Self(dir)
    }

    fn path(&self) -> &PathBuf {
        &self.0
    }
}

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn unlock_real(manager: &VaultManager, real_pwd: &str) -> AuthResult {
    let first = manager
        .authenticate_vault(real_pwd.to_string())
        .expect("1st real auth call");
    assert!(
        matches!(first, AuthResult::WrongPassword { attempt_hint: None, .. }),
        "1st real password attempt must intentionally fail with WrongPassword"
    );

    manager
        .authenticate_vault(real_pwd.to_string())
        .expect("2nd real auth call")
}

#[test]
fn crypto_chunked_stream_64kb_padding_roundtrip_and_tamper_detection() {
    let key = PinnedKey::from_zeroizing(crypto::random_bytes::<32>());
    let file_id = *Uuid::new_v4().as_bytes();

    // Multi-chunk payload (> 2 full chunks) plus boundary cases
    let mut payload = Vec::with_capacity(crypto::STREAM_CHUNK_SIZE * 2 + 1337);
    for i in 0..(crypto::STREAM_CHUNK_SIZE * 2 + 1337) {
        payload.push(((i * 31 + 7) % 251) as u8);
    }

    let mut ciphertext = Vec::new();
    let summary = crypto::encrypt_stream(
        &mut Cursor::new(&payload),
        &mut ciphertext,
        &key,
        &file_id,
    )
    .expect("encrypt stream");
    assert_eq!(summary.size_bytes, payload.len() as u64);
    assert_eq!(
        ciphertext.len() % crypto::BLOB_PADDING_BLOCK_SIZE,
        0,
        "blob size must be an exact multiple of 64 KiB"
    );

    // Valid roundtrip
    let mut decrypted = Vec::new();
    let written = crypto::decrypt_stream(
        &mut Cursor::new(&ciphertext),
        ciphertext.len() as u64,
        &mut decrypted,
        &key,
        &file_id,
    )
    .expect("decrypt stream");
    assert_eq!(written, payload.len() as u64);
    assert_eq!(decrypted, payload);

    // Identical 64 KiB blob size for 12-byte vs 40,000-byte files (no exact size leak)
    let mut ct_small = Vec::new();
    crypto::encrypt_stream(
        &mut Cursor::new(b"tiny secret!"),
        &mut ct_small,
        &key,
        &file_id,
    )
    .expect("encrypt small");
    let mut ct_med = Vec::new();
    crypto::encrypt_stream(
        &mut Cursor::new(vec![0xABu8; 40_000]),
        &mut ct_med,
        &key,
        &file_id,
    )
    .expect("encrypt medium");
    assert_eq!(ct_small.len(), crypto::BLOB_PADDING_BLOCK_SIZE);
    assert_eq!(ct_med.len(), crypto::BLOB_PADDING_BLOCK_SIZE);

    // Exact chunk-boundary size (`STREAM_CHUNK_SIZE`) roundtrip + 64 KiB alignment
    let exact_chunk = vec![0x5Au8; crypto::STREAM_CHUNK_SIZE];
    let mut ct_exact = Vec::new();
    crypto::encrypt_stream(
        &mut Cursor::new(&exact_chunk),
        &mut ct_exact,
        &key,
        &file_id,
    )
    .expect("encrypt exact chunk");
    assert_eq!(ct_exact.len() % crypto::BLOB_PADDING_BLOCK_SIZE, 0);
    let mut pt_exact = Vec::new();
    crypto::decrypt_stream(
        &mut Cursor::new(&ct_exact),
        ct_exact.len() as u64,
        &mut pt_exact,
        &key,
        &file_id,
    )
    .expect("decrypt exact chunk");
    assert_eq!(pt_exact, exact_chunk);

    // 1. Flip a byte inside chunk ciphertext -> must fail
    let mut tampered = ciphertext.clone();
    tampered[50] ^= 0x42;
    let err = crypto::decrypt_stream(
        &mut Cursor::new(&tampered),
        tampered.len() as u64,
        &mut Vec::new(),
        &key,
        &file_id,
    )
    .expect_err("bitflip must fail GCM tag");
    assert_eq!(err.code, "CRYPTO_ERROR");

    // 2. Truncate final chunk cleanly at chunk boundary -> must fail `is_final` AAD check
    let first_chunk_only_len = crypto::STREAM_CHUNK_SIZE + crypto::GCM_TAG_SIZE;
    let truncated = &ciphertext[..first_chunk_only_len];
    let trunc_err = crypto::decrypt_stream(
        &mut Cursor::new(truncated),
        truncated.len() as u64,
        &mut Vec::new(),
        &key,
        &file_id,
    )
    .expect_err("chunk-boundary truncation must fail is_final AAD");
    assert_eq!(trunc_err.code, "CRYPTO_ERROR");

    // 3. Cross-file AAD mismatch -> must fail
    let other_id = *Uuid::new_v4().as_bytes();
    assert!(crypto::decrypt_stream(
        &mut Cursor::new(&ciphertext),
        ciphertext.len() as u64,
        &mut Vec::new(),
        &key,
        &other_id,
    )
    .is_err());

    // 4. Zero-byte stream roundtrip -> 64 KiB padded blob
    let mut empty_ct = Vec::new();
    let empty_summary = crypto::encrypt_stream(
        &mut Cursor::new(Vec::<u8>::new()),
        &mut empty_ct,
        &key,
        &file_id,
    )
    .expect("encrypt empty stream");
    assert_eq!(empty_summary.size_bytes, 0);
    assert_eq!(empty_ct.len(), crypto::BLOB_PADDING_BLOCK_SIZE);
    let mut empty_pt = Vec::new();
    let empty_written = crypto::decrypt_stream(
        &mut Cursor::new(&empty_ct),
        empty_ct.len() as u64,
        &mut empty_pt,
        &key,
        &file_id,
    )
    .expect("decrypt empty stream");
    assert_eq!(empty_written, 0);
    assert!(empty_pt.is_empty());
}

#[test]
fn argon2id_strong_kdf_hardware_binding_and_virtual_lock() {
    let hw = hardware::collect_hardware_fingerprint().expect("hardware fingerprint");
    assert!(hw.preview.starts_with("HW-"));
    assert_eq!(hw.preview.len(), 17);

    let salt = crypto::random_bytes::<32>();
    let k1 = crypto::derive_kek("strong-pass!", &salt, &hw.digest, KdfParams::strong())
        .expect("argon2id strong");
    let k2 = crypto::derive_kek("strong-pass!", &salt, &hw.digest, KdfParams::strong())
        .expect("argon2id deterministic");
    assert_eq!(&*k1, &*k2);
    #[cfg(windows)]
    assert!(k1.is_page_locked(), "PinnedKey must lock 4 KiB page via VirtualLock");

    // Changing hardware digest must yield an entirely different KEK
    let mut foreign_hw = hw.digest;
    foreign_hw[0] ^= 0xFF;
    let k_foreign =
        crypto::derive_kek("strong-pass!", &salt, &foreign_hw, KdfParams::strong())
            .expect("argon2id foreign hw");
    assert_ne!(&*k1, &*k_foreign);

    // DPAPI seal/unseal rejects mismatched hardware entropy
    let sealed = hardware::dpapi_seal(b"master-key-material-32bytes!", &hw.digest).expect("seal");
    let unsealed = hardware::dpapi_unseal(&sealed, &hw.digest).expect("unseal");
    assert_eq!(unsealed.as_slice(), b"master-key-material-32bytes!");
    assert!(hardware::dpapi_unseal(&sealed, &foreign_hw).is_err());
}

#[test]
fn secure_wipe_and_recent_shortcut_scrubbing() {
    let tmp = TempDirGuard::new("wipe");
    let file_path = tmp.path().join("sensitive.txt");
    fs::write(&file_path, b"TOP SECRET CONFIDENTIAL DOCUMENT").expect("write target");

    let mut perms = fs::metadata(&file_path).expect("meta").permissions();
    perms.set_readonly(true);
    fs::set_permissions(&file_path, perms).expect("set readonly");

    wipe::secure_wipe_file(&file_path).expect("wipe readonly file");
    assert!(!file_path.exists(), "wiped file must be unlinked");
    assert_eq!(
        fs::read_dir(tmp.path()).expect("read dir").count(),
        0,
        "renamed UUID temp file must also be removed"
    );

    // Recent shortcut scrubbing removes matching `.lnk` files while leaving unrelated `.lnk` files
    let recent_dir = tmp.path().join("Recent");
    fs::create_dir_all(&recent_dir).expect("mkdir Recent");
    let lnk_match_full = recent_dir.join("wallet_seed.txt.lnk");
    let lnk_match_stem = recent_dir.join("wallet_seed.lnk");
    let lnk_unrelated = recent_dir.join("notes.txt.lnk");
    fs::write(&lnk_match_full, b"shortcut1").expect("write lnk1");
    fs::write(&lnk_match_stem, b"shortcut2").expect("write lnk2");
    fs::write(&lnk_unrelated, b"shortcut3").expect("write lnk3");

    let scrubbed =
        win_protect::scrub_recent_shortcuts_in_dir(&recent_dir, &["wallet_seed.txt".to_string()]);
    assert_eq!(scrubbed, 2);
    assert!(!lnk_match_full.exists());
    assert!(!lnk_match_stem.exists());
    assert!(lnk_unrelated.exists());
}

#[test]
fn support_gate_and_double_consecutive_real_auth() {
    let tmp = TempDirGuard::new("auth");
    let vault_dir = tmp.path().join("vault");
    let mgr =
        VaultManager::with_test_config(vault_dir, KdfParams::test_fast()).expect("init manager");

    let init = mgr.get_session_init_info();
    assert!(!init.is_initialized);

    let wrong_gate = mgr.verify_support_gate("bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh");
    assert!(!wrong_gate.unlocked);
    let wrong_num = mgr.verify_support_gate("999");
    assert!(!wrong_num.unlocked);

    let ok_gate = mgr.verify_support_gate(&format!(" {} ", init.error_code));
    assert!(ok_gate.unlocked);

    let after_setup = mgr
        .setup_vault("real-secret".to_string(), "decoy-secret".to_string(), None)
        .expect("setup vault");
    assert!(after_setup.is_initialized);

    // 1st real -> fails
    let r1 = mgr
        .authenticate_vault("real-secret".to_string())
        .expect("r1");
    assert!(matches!(r1, AuthResult::WrongPassword { .. }));
    // Interleaved wrong password breaks consecutive streak
    let w1 = mgr
        .authenticate_vault("wrong-guess".to_string())
        .expect("w1");
    assert!(matches!(w1, AuthResult::WrongPassword { .. }));
    // Next real password is back to 1st consecutive attempt -> must fail
    let r2 = mgr
        .authenticate_vault("real-secret".to_string())
        .expect("r2");
    assert!(matches!(r2, AuthResult::WrongPassword { .. }));
    // 2nd consecutive real password -> unlocks
    let r3 = mgr
        .authenticate_vault("real-secret".to_string())
        .expect("r3");
    assert!(matches!(r3, AuthResult::UnlockedReal { .. }));
}

#[test]
fn folder_walk_relative_path_64kb_padding_preview_export_and_shred() {
    let tmp = TempDirGuard::new("ops");
    let vault_dir = tmp.path().join("vault");
    let src_dir = tmp.path().join("src");
    let folder_root = src_dir.join("TaxDocs");
    let sub_dir = folder_root.join("2025");
    let export_dir = tmp.path().join("export");
    fs::create_dir_all(&sub_dir).expect("mkdir sub");
    fs::create_dir_all(&export_dir).expect("mkdir export");

    let flat_file = src_dir.join("wallet_seed.txt");
    let secret_content = b"abandon ability able about above absent absorb abstract absurd abuse";
    fs::write(&flat_file, secret_content).expect("write source");

    let nested_file = sub_dir.join("return.pdf");
    fs::write(&nested_file, b"%PDF-1.7 nested tax return").expect("write nested");

    let mgr = VaultManager::with_test_config(vault_dir.clone(), KdfParams::test_fast())
        .expect("init manager");
    mgr.setup_vault("real-pw".to_string(), "decoy-pw".to_string(), None)
        .expect("setup");

    let unlocked = unlock_real(&mgr, "real-pw");
    assert!(matches!(unlocked, AuthResult::UnlockedReal { .. }));

    let mut stages = Vec::new();
    let add_report = mgr
        .add_files_to_vault(
            vec![
                flat_file.to_string_lossy().into_owned(),
                folder_root.to_string_lossy().into_owned(),
            ],
            false,
            |ev| stages.push(ev.stage),
        )
        .expect("add files & folder");
    assert_eq!(add_report.added.len(), 2);
    assert_eq!(add_report.shredded_originals, 2);
    assert!(!flat_file.exists(), "original file must be shredded");
    assert!(!nested_file.exists(), "nested file must be shredded");
    assert!(!folder_root.exists(), "emptied dropped folder should be pruned");
    assert!(stages.contains(&"encrypting".to_string()));
    assert!(stages.contains(&"shredding".to_string()));

    let flat_entry = add_report
        .added
        .iter()
        .find(|e| e.original_name == "wallet_seed.txt")
        .expect("flat entry");
    assert_eq!(flat_entry.relative_path, None);

    let nested_entry = add_report
        .added
        .iter()
        .find(|e| e.original_name == "return.pdf")
        .expect("nested entry");
    assert_eq!(
        nested_entry.relative_path.as_deref(),
        Some("TaxDocs/2025/return.pdf")
    );

    // Verify 64 KiB padding & zero plaintext filenames/contents on disk
    for item in fs::read_dir(&vault_dir).expect("list vault dir") {
        let item = item.expect("entry");
        let fname = item.file_name().to_string_lossy().into_owned();
        assert!(
            !fname.contains("wallet_seed") && !fname.contains("return") && !fname.ends_with(".txt"),
            "plaintext filename leaked on disk: {fname}"
        );
        let raw = fs::read(item.path()).expect("read opaque blob");
        assert!(
            !raw.windows(6).any(|w| w == b"wallet" || w == b"abando" || w == b"TaxDoc"),
            "plaintext content leaked on disk"
        );
        if fname == flat_entry.id || fname == nested_entry.id {
            assert_eq!(
                raw.len() % crypto::BLOB_PADDING_BLOCK_SIZE,
                0,
                "sealed vault blob must be padded to 64 KiB multiple"
            );
        }
    }

    // In-memory preview (zero %TEMP% writes)
    let preview = mgr
        .preview_vault_file(&flat_entry.id, false)
        .expect("in-memory preview");
    assert!(preview.is_text);
    assert_eq!(preview.original_name, "wallet_seed.txt");
    let decoded = STANDARD
        .decode(&preview.data_base64)
        .expect("decode preview base64");
    assert_eq!(decoded.as_slice(), secret_content);
    assert!(!std::env::temp_dir().join("wallet_seed.txt").exists());

    let sec_status = mgr.get_security_status();
    assert!(sec_status.is_unlocked);
    assert_eq!(sec_status.wipe_passes, 4);
    assert_eq!(sec_status.wrong_attempt_limit, 4);
    #[cfg(windows)]
    assert!(sec_status.ntfs_hardened);

    // Export decrypted copy
    let export_report = mgr
        .export_vault_files(
            vec![flat_entry.id.clone()],
            export_dir.to_str().unwrap(),
            false,
        )
        .expect("export");
    assert_eq!(export_report.exported_paths.len(), 1);
    assert_eq!(
        fs::read(&export_report.exported_paths[0]).expect("read exported"),
        secret_content
    );

    // Shred from vault
    let shred_report = mgr
        .shred_vault_files(
            vec![flat_entry.id.clone(), nested_entry.id.clone()],
            false,
        )
        .expect("shred");
    assert_eq!(shred_report.shredded_ids.len(), 2);
    assert!(!vault_dir.join(&flat_entry.id).exists());
    assert!(!vault_dir.join(&nested_entry.id).exists());
    assert!(mgr.list_vault_files(false).expect("list").is_empty());
}

#[test]
fn decoy_isolation_in_memory_attempts_and_four_wrong_silent_auto_destruct() {
    let tmp = TempDirGuard::new("destruct");
    let vault_dir = tmp.path().join("vault");
    let src_dir = tmp.path().join("src");
    fs::create_dir_all(&src_dir).expect("mkdir src");

    let real_src = src_dir.join("classified.pdf");
    fs::write(&real_src, b"%PDF-1.7 classified payload").expect("write real src");
    let decoy_src = src_dir.join("holiday.txt");
    fs::write(&decoy_src, b"benign grocery list").expect("write decoy src");

    let mgr = VaultManager::with_test_config(vault_dir.clone(), KdfParams::test_fast())
        .expect("init mgr");
    mgr.setup_vault("real-pass".to_string(), "decoy-pass".to_string(), None)
        .expect("setup");

    // Add real file
    assert!(matches!(
        unlock_real(&mgr, "real-pass"),
        AuthResult::UnlockedReal { .. }
    ));
    let real_add = mgr
        .add_files_to_vault(vec![real_src.to_string_lossy().into_owned()], false, |_| {})
        .expect("add real");
    let real_id = real_add.added[0].id.clone();
    assert!(vault_dir.join(&real_id).is_file());

    // Lock and open Decoy -> sees empty decoy space, cannot touch real vault
    mgr.lock_vault();
    let decoy_auth = mgr
        .authenticate_vault("decoy-pass".to_string())
        .expect("decoy auth");
    match decoy_auth {
        AuthResult::UnlockedDecoy { files } => assert!(files.is_empty()),
        other => panic!("expected UnlockedDecoy, got {other:?}"),
    }
    assert!(
        mgr.list_vault_files(false).is_err(),
        "decoy session must reject real vault queries"
    );

    let decoy_add = mgr
        .add_files_to_vault(vec![decoy_src.to_string_lossy().into_owned()], true, |_| {})
        .expect("add decoy");
    let decoy_id = decoy_add.added[0].id.clone();
    assert!(vault_dir.join(&real_id).is_file());
    assert!(vault_dir.join(&decoy_id).is_file());

    // Lock, enter 3 wrong attempts, restart manager -> in-memory counter MUST NOT persist across restarts
    mgr.lock_vault();
    for _ in 0..3 {
        let wrong = mgr
            .authenticate_vault("bad-guess".to_string())
            .expect("wrong auth");
        assert!(matches!(wrong, AuthResult::WrongPassword { .. }));
    }
    drop(mgr);

    let mgr_restarted =
        VaultManager::with_test_config(vault_dir.clone(), KdfParams::test_fast())
            .expect("restarted mgr");
    // 1st wrong guess in fresh session does NOT trigger destruct (in-memory only!)
    let fresh_wrong_1 = mgr_restarted
        .authenticate_vault("bad-1".to_string())
        .expect("fresh wrong 1");
    assert!(matches!(fresh_wrong_1, AuthResult::WrongPassword { .. }));
    assert!(vault_dir.join(&real_id).is_file());

    // 2nd & 3rd wrong guesses still fail, 4th consecutive wrong guess in session triggers silent destruct!
    for i in 2..=3 {
        let w = mgr_restarted
            .authenticate_vault(format!("bad-{i}"))
            .expect("wrong");
        assert!(matches!(w, AuthResult::WrongPassword { .. }));
    }
    let fourth = mgr_restarted
        .authenticate_vault("bad-4".to_string())
        .expect("4th wrong attempt");
    match fourth {
        AuthResult::UnlockedReal { files } => assert!(files.is_empty()),
        other => panic!("expected silent UnlockedReal empty on 4th wrong attempt, got {other:?}"),
    }

    assert!(
        !vault_dir.join(&real_id).exists(),
        "real vault blob must be wiped on 4th wrong attempt"
    );
    assert!(
        vault_dir.join(&decoy_id).exists(),
        "decoy blob must remain intact after real vault auto-destruct"
    );

    mgr_restarted.lock_vault();
    match unlock_real(&mgr_restarted, "real-pass") {
        AuthResult::UnlockedReal { files } => assert!(files.is_empty()),
        other => panic!("expected empty real vault after auto-destruct, got {other:?}"),
    }

    mgr_restarted.lock_vault();
    match mgr_restarted
        .authenticate_vault("decoy-pass".to_string())
        .expect("decoy re-auth")
    {
        AuthResult::UnlockedDecoy { files } => {
            assert_eq!(files.len(), 1);
            assert_eq!(files[0].original_name, "holiday.txt");
        }
        other => panic!("expected decoy files intact, got {other:?}"),
    }
}

#[test]
fn portable_hseal_backup_export_and_cross_vault_restore() {
    let tmp = TempDirGuard::new("hseal");
    let vault_dir_a = tmp.path().join("vault_a");
    let vault_dir_b = tmp.path().join("vault_b");
    let src_dir = tmp.path().join("src");
    let backup_path = tmp.path().join("portable.hseal");
    fs::create_dir_all(&src_dir).expect("mkdir src");

    let doc_path = src_dir.join("blueprint.md");
    let doc_bytes = b"# Heavenly Seal Blueprint\nStrictly confidential.";
    fs::write(&doc_path, doc_bytes).expect("write doc");

    let mgr_a = VaultManager::with_test_config(vault_dir_a, KdfParams::test_fast()).expect("mgr A");
    mgr_a
        .setup_vault("real-A".to_string(), "decoy-A".to_string(), None)
        .expect("setup A");
    assert!(matches!(
        unlock_real(&mgr_a, "real-A"),
        AuthResult::UnlockedReal { .. }
    ));

    let added = mgr_a
        .add_files_to_vault(vec![doc_path.to_string_lossy().into_owned()], false, |_| {})
        .expect("add A");
    assert_eq!(added.added.len(), 1);

    let backup_report = mgr_a
        .export_recovery_backup(
            "recovery-passphrase-2026".to_string(),
            backup_path.to_str().unwrap(),
            false,
        )
        .expect("export .hseal");
    assert_eq!(backup_report.file_count, 1);
    assert!(backup_path.is_file());
    let backup_raw = fs::read(&backup_path).expect("read .hseal bytes");
    assert!(
        !backup_raw
            .windows(9)
            .any(|w| w == b"blueprint" || w == b"Heavenly "),
        ".hseal backup must not leak plaintext filenames or contents"
    );

    // Wrong recovery passphrase must fail cleanly
    let mgr_b = VaultManager::with_test_config(vault_dir_b, KdfParams::test_fast()).expect("mgr B");
    mgr_b
        .setup_vault("real-B".to_string(), "decoy-B".to_string(), None)
        .expect("setup B");
    assert!(matches!(
        unlock_real(&mgr_b, "real-B"),
        AuthResult::UnlockedReal { .. }
    ));

    assert!(mgr_b
        .import_recovery_backup(
            backup_path.to_str().unwrap(),
            "wrong-recovery-pass".to_string(),
            false,
        )
        .is_err());

    // Correct passphrase restores into Vault B and skips duplicates on 2nd import
    let import1 = mgr_b
        .import_recovery_backup(
            backup_path.to_str().unwrap(),
            "recovery-passphrase-2026".to_string(),
            false,
        )
        .expect("import 1");
    assert_eq!(import1.imported_count, 1);
    assert_eq!(import1.skipped_count, 0);
    assert_eq!(import1.all_files.len(), 1);
    assert_eq!(import1.all_files[0].original_name, "blueprint.md");

    let preview = mgr_b
        .preview_vault_file(&import1.all_files[0].id, false)
        .expect("preview restored");
    let decoded = STANDARD.decode(&preview.data_base64).expect("decode");
    assert_eq!(decoded.as_slice(), doc_bytes);

    let import2 = mgr_b
        .import_recovery_backup(
            backup_path.to_str().unwrap(),
            "recovery-passphrase-2026".to_string(),
            false,
        )
        .expect("import 2 dedup");
    assert_eq!(import2.imported_count, 0);
    assert_eq!(import2.skipped_count, 1);
}

#[test]
fn password_rotation_preserves_real_and_decoy_separation() {
    let tmp = TempDirGuard::new("pwrot");
    let vault_dir = tmp.path().join("vault");
    let mgr = VaultManager::with_test_config(vault_dir, KdfParams::test_fast()).expect("init");
    mgr.setup_vault("real-1".to_string(), "decoy-1".to_string(), None)
        .expect("setup");

    assert!(matches!(
        mgr.authenticate_vault("decoy-1".to_string()).expect("decoy"),
        AuthResult::UnlockedDecoy { .. }
    ));
    let decoy_rot = mgr
        .change_passwords(
            "decoy-1".to_string(),
            Some("decoy-2".to_string()),
            None,
            true,
        )
        .expect("decoy rotate");
    assert!(decoy_rot.updated);

    mgr.lock_vault();
    assert!(matches!(
        mgr.authenticate_vault("decoy-2".to_string()).expect("decoy2"),
        AuthResult::UnlockedDecoy { .. }
    ));

    mgr.lock_vault();
    assert!(matches!(
        unlock_real(&mgr, "real-1"),
        AuthResult::UnlockedReal { .. }
    ));
    let real_rot = mgr
        .change_passwords(
            "real-1".to_string(),
            Some("real-2".to_string()),
            Some("decoy-3".to_string()),
            false,
        )
        .expect("real rotate");
    assert!(real_rot.updated);

    mgr.lock_vault();
    assert!(matches!(
        unlock_real(&mgr, "real-2"),
        AuthResult::UnlockedReal { .. }
    ));
    mgr.lock_vault();
    assert!(matches!(
        mgr.authenticate_vault("decoy-3".to_string()).expect("decoy3"),
        AuthResult::UnlockedDecoy { .. }
    ));
}
