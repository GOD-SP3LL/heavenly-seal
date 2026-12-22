use std::collections::HashSet;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufReader, BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use base64::{engine::general_purpose::STANDARD, Engine as _};
use chrono::Utc;
use rand::rngs::OsRng;
use rand::Rng;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use zeroize::{Zeroize, ZeroizeOnDrop, Zeroizing};

use crate::core::crypto::{self, KdfParams, PinnedKey};
use crate::core::hardware::{self, HardwareFingerprint};
use crate::core::win_protect;
use crate::core::wipe;
use crate::models::{
    AddFilesReport, AuthResult, DecryptedPreviewPayload, ExportFilesReport, FileOperationFailure,
    PasswordChangeResult, RecoveryBackupReport, RecoveryImportReport, SealProgressEvent,
    SecurityStatus, SessionInitInfo, ShredFilesReport, SupportGateResult, TrashFilesReport,
    VaultError, VaultFileCategory, VaultFileEntry,
};

/// Opaque GUID filename inside the vault storage directory (no extension, zero plaintext labels).
const HEADER_BLOB_FILENAME: &str = "c7a3e910-5b2f-48d4-91a7-3e8c4f1d2b90";
const HEADER_FORMAT_VERSION: u32 = 1;
const MANIFEST_FORMAT_VERSION: u32 = 1;
const HSEAL_BACKUP_MAGIC: &[u8; 8] = b"HSEALBK1";
const HSEAL_BACKUP_VERSION: u32 = 1;
const WRONG_ATTEMPT_LIMIT: u8 = 4;
const DEFAULT_AUTO_LOCK_SECONDS: u64 = 300;
const MAX_PREVIEW_BYTES: u64 = 100 * 1024 * 1024; // 100 MiB in-memory IPC limit

const DECEPTIVE_ERROR_CODES: &[u16] = &[
    400, 401, 403, 404, 408, 410, 418, 421, 426, 429, 451, 500, 502, 503, 504, 507, 508, 520, 521,
    522, 523, 524,
];

#[derive(Debug, Clone)]
struct DeceptiveErrorInfo {
    code: u16,
    title: String,
    subtitle: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct ManifestRecord {
    id: String,
    original_name: String,
    relative_path: Option<String>,
    extension: String,
    mime_type: String,
    #[zeroize(skip)]
    category: VaultFileCategory,
    size_bytes: u64,
    sealed_at: String,
    sha256_prefix: String,
    file_key: [u8; 32],
    #[serde(default)]
    trashed_at: Option<String>,
}

impl ManifestRecord {
    fn to_public_entry(&self) -> VaultFileEntry {
        VaultFileEntry {
            id: self.id.clone(),
            original_name: self.original_name.clone(),
            relative_path: self.relative_path.clone(),
            extension: self.extension.clone(),
            mime_type: self.mime_type.clone(),
            category: self.category,
            size_bytes: self.size_bytes,
            sealed_at: self.sealed_at.clone(),
            sha256_prefix: self.sha256_prefix.clone(),
            trashed_at: self.trashed_at.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct VaultManifest {
    version: u32,
    entries: Vec<ManifestRecord>,
}

impl VaultManifest {
    fn empty() -> Self {
        Self {
            version: MANIFEST_FORMAT_VERSION,
            entries: Vec::new(),
        }
    }

    fn public_entries(&self) -> Vec<VaultFileEntry> {
        self.entries.iter().map(|r| r.to_public_entry()).collect()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct PortableRecord {
    id: String,
    original_name: String,
    relative_path: Option<String>,
    extension: String,
    mime_type: String,
    #[zeroize(skip)]
    category: VaultFileCategory,
    size_bytes: u64,
    sealed_at: String,
    sha256_prefix: String,
    item_key: [u8; 32],
    blob_len: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct PortableManifest {
    version: u32,
    records: Vec<PortableRecord>,
}

/// DPAPI-sealed structural guard state. Notice `wrong_attempts` is NEVER persisted here;
/// failed attempts are tracked strictly in RAM per session.
#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
struct SealedGuardState {
    auto_lock_seconds: u64,
    real_manifest_id: String,
    decoy_manifest_id: String,
    real_blob_ids: Vec<String>,
    decoy_blob_ids: Vec<String>,
}

/// Binary-packed vault header with zero plaintext ASCII keys on disk.
struct VaultHeaderDisk {
    version: u32,
    kdf: KdfParams,
    real_salt: [u8; 32],
    decoy_salt: [u8; 32],
    real_key_blob: Vec<u8>,
    decoy_key_blob: Vec<u8>,
    guard_blob: Vec<u8>,
}

impl VaultHeaderDisk {
    fn encode(&self) -> Result<Vec<u8>, VaultError> {
        let len_r = u32::try_from(self.real_key_blob.len())
            .map_err(|_| VaultError::crypto("Header blob size overflow"))?;
        let len_d = u32::try_from(self.decoy_key_blob.len())
            .map_err(|_| VaultError::crypto("Header blob size overflow"))?;
        let len_g = u32::try_from(self.guard_blob.len())
            .map_err(|_| VaultError::crypto("Header blob size overflow"))?;

        let total = 16
            + 32
            + 32
            + 12
            + self.real_key_blob.len()
            + self.decoy_key_blob.len()
            + self.guard_blob.len();
        let mut out = Vec::with_capacity(total);
        out.extend_from_slice(&self.version.to_le_bytes());
        out.extend_from_slice(&self.kdf.m_cost_kib.to_le_bytes());
        out.extend_from_slice(&self.kdf.t_cost.to_le_bytes());
        out.extend_from_slice(&self.kdf.p_cost.to_le_bytes());
        out.extend_from_slice(&self.real_salt);
        out.extend_from_slice(&self.decoy_salt);
        out.extend_from_slice(&len_r.to_le_bytes());
        out.extend_from_slice(&self.real_key_blob);
        out.extend_from_slice(&len_d.to_le_bytes());
        out.extend_from_slice(&self.decoy_key_blob);
        out.extend_from_slice(&len_g.to_le_bytes());
        out.extend_from_slice(&self.guard_blob);
        Ok(out)
    }

    fn decode(bytes: &[u8]) -> Result<Self, VaultError> {
        if bytes.len() < 16 + 32 + 32 + 12 {
            return Err(VaultError::crypto("Corrupt vault header: truncated file."));
        }
        let mut cursor = 0usize;

        let read_u32 = |c: &mut usize| -> Result<u32, VaultError> {
            if *c + 4 > bytes.len() {
                return Err(VaultError::crypto("Corrupt vault header: unexpected EOF."));
            }
            let val = u32::from_le_bytes(bytes[*c..*c + 4].try_into().unwrap());
            *c += 4;
            Ok(val)
        };

        let read_blob = |c: &mut usize| -> Result<Vec<u8>, VaultError> {
            let len = read_u32(c)? as usize;
            if len > 1024 * 1024 || *c + len > bytes.len() {
                return Err(VaultError::crypto("Corrupt vault header: invalid blob length."));
            }
            let data = bytes[*c..*c + len].to_vec();
            *c += len;
            Ok(data)
        };

        let version = read_u32(&mut cursor)?;
        if version != HEADER_FORMAT_VERSION {
            return Err(VaultError::crypto("Unsupported vault header version."));
        }
        let m_cost_kib = read_u32(&mut cursor)?;
        let t_cost = read_u32(&mut cursor)?;
        let p_cost = read_u32(&mut cursor)?;

        let mut real_salt = [0u8; 32];
        real_salt.copy_from_slice(&bytes[cursor..cursor + 32]);
        cursor += 32;

        let mut decoy_salt = [0u8; 32];
        decoy_salt.copy_from_slice(&bytes[cursor..cursor + 32]);
        cursor += 32;

        let real_key_blob = read_blob(&mut cursor)?;
        let decoy_key_blob = read_blob(&mut cursor)?;
        let guard_blob = read_blob(&mut cursor)?;

        if cursor != bytes.len() {
            return Err(VaultError::crypto("Corrupt vault header: trailing bytes."));
        }

        Ok(Self {
            version,
            kdf: KdfParams {
                m_cost_kib,
                t_cost,
                p_cost,
            },
            real_salt,
            decoy_salt,
            real_key_blob,
            decoy_key_blob,
            guard_blob,
        })
    }
}

enum ActiveSession {
    Locked,
    Real {
        master_key: PinnedKey,
        decoy_master_key_backup: PinnedKey,
        manifest_id: String,
        manifest: VaultManifest,
    },
    RealPostDestruct,
    Decoy {
        master_key: PinnedKey,
        manifest_id: String,
        manifest: VaultManifest,
    },
}

struct VaultInner {
    vault_dir: PathBuf,
    is_test_sandbox: bool,
    hw: HardwareFingerprint,
    default_kdf: KdfParams,
    is_initialized: bool,
    ntfs_hardened: bool,
    deceptive_error: DeceptiveErrorInfo,
    consecutive_real_primed: bool,
    wrong_attempts: u8,
    session: ActiveSession,
}

impl Drop for VaultInner {
    fn drop(&mut self) {
        self.session = ActiveSession::Locked;
        self.consecutive_real_primed = false;
        self.wrong_attempts = 0;
        self.hw.zeroize();
    }
}

pub struct VaultManager {
    inner: Mutex<VaultInner>,
    screenshot_blocked: AtomicBool,
}

impl VaultManager {
    pub fn new() -> Result<Self, VaultError> {
        let hw = hardware::collect_hardware_fingerprint()?;
        let vault_dir = resolve_active_vault_dir(&hw.digest)?;
        Self::init_with_state(vault_dir, false, hw, KdfParams::strong())
    }

    /// Creates an isolated `VaultManager` bound to a test directory and KDF parameters.
    #[cfg(test)]
    pub fn with_test_config(vault_dir: PathBuf, kdf_params: KdfParams) -> Result<Self, VaultError> {
        let hw = hardware::collect_hardware_fingerprint()?;
        Self::init_with_state(vault_dir, true, hw, kdf_params)
    }

    fn init_with_state(
        vault_dir: PathBuf,
        is_test_sandbox: bool,
        hw: HardwareFingerprint,
        default_kdf: KdfParams,
    ) -> Result<Self, VaultError> {
        let header_path = vault_dir.join(HEADER_BLOB_FILENAME);
        let is_initialized = header_path.is_file();
        let ntfs_hardened = if is_initialized {
            win_protect::harden_vault_directory(&vault_dir).unwrap_or(false)
        } else {
            false
        };

        let deceptive_error = generate_deceptive_error(None);

        Ok(Self {
            inner: Mutex::new(VaultInner {
                vault_dir,
                is_test_sandbox,
                hw,
                default_kdf,
                is_initialized,
                ntfs_hardened,
                deceptive_error,
                consecutive_real_primed: false,
                wrong_attempts: 0,
                session: ActiveSession::Locked,
            }),
            screenshot_blocked: AtomicBool::new(false),
        })
    }

    pub fn set_window_hwnd(&self, hwnd_raw: isize) -> bool {
        let blocked = win_protect::apply_capture_protection(hwnd_raw);
        self.screenshot_blocked.store(blocked, Ordering::SeqCst);
        blocked
    }

    pub fn get_session_init_info(&self) -> SessionInitInfo {
        let guard = self.inner.lock().expect("Vault mutex poisoned");
        self.build_session_init_info(&guard)
    }

    fn build_session_init_info(&self, state: &VaultInner) -> SessionInitInfo {
        SessionInitInfo {
            is_initialized: state.is_initialized,
            error_code: state.deceptive_error.code,
            error_title: state.deceptive_error.title.clone(),
            error_subtitle: state.deceptive_error.subtitle.clone(),
            hardware_id_preview: state.hw.preview.clone(),
            screenshot_blocked: self.screenshot_blocked.load(Ordering::SeqCst),
        }
    }

    pub fn setup_vault(
        &self,
        real_password: String,
        decoy_password: String,
        custom_vault_dir: Option<String>,
    ) -> Result<SessionInitInfo, VaultError> {
        let real_pwd = Zeroizing::new(real_password);
        let decoy_pwd = Zeroizing::new(decoy_password);

        if real_pwd.is_empty() || decoy_pwd.is_empty() {
            return Err(VaultError::invalid_input(
                "Both primary and secondary passwords are required.",
            ));
        }
        if crypto::constant_time_str_eq(&real_pwd, &decoy_pwd) {
            return Err(VaultError::invalid_input(
                "Primary and secondary passwords must be distinct.",
            ));
        }

        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        if state.is_initialized {
            return Err(VaultError::already_initialized());
        }

        if let Some(custom_dir) = custom_vault_dir {
            let trimmed = custom_dir.trim();
            if !trimmed.is_empty() {
                let target_dir = PathBuf::from(trimmed);
                if target_dir.join(HEADER_BLOB_FILENAME).exists() {
                    return Err(VaultError::already_initialized());
                }
                if !state.is_test_sandbox {
                    save_custom_vault_pointer(&target_dir, &state.hw.digest)?;
                }
                state.vault_dir = target_dir;
            }
        }

        let ntfs_hardened = win_protect::harden_vault_directory(&state.vault_dir)?;

        let real_salt = crypto::random_bytes::<32>();
        let decoy_salt = crypto::random_bytes::<32>();
        let real_master_key = PinnedKey::from_zeroizing(crypto::random_bytes::<32>());
        let decoy_master_key = PinnedKey::from_zeroizing(crypto::random_bytes::<32>());

        let kdf = state.default_kdf;
        let real_kek = crypto::derive_kek(&real_pwd, &real_salt, &state.hw.digest, kdf)?;
        let decoy_kek = crypto::derive_kek(&decoy_pwd, &decoy_salt, &state.hw.digest, kdf)?;

        let real_key_blob = wrap_real_key_blob(
            &real_kek,
            &real_master_key,
            &decoy_master_key,
            &state.hw.digest,
        )?;
        let decoy_key_blob =
            wrap_decoy_key_blob(&decoy_kek, &decoy_master_key, &state.hw.digest)?;

        let real_manifest_id = Uuid::new_v4().to_string();
        let decoy_manifest_id = Uuid::new_v4().to_string();

        let empty_manifest = VaultManifest::empty();
        save_encrypted_manifest(
            &state.vault_dir,
            &real_manifest_id,
            &real_master_key,
            &state.hw.digest,
            &empty_manifest,
        )?;
        save_encrypted_manifest(
            &state.vault_dir,
            &decoy_manifest_id,
            &decoy_master_key,
            &state.hw.digest,
            &empty_manifest,
        )?;

        let guard_state = SealedGuardState {
            auto_lock_seconds: DEFAULT_AUTO_LOCK_SECONDS,
            real_manifest_id,
            decoy_manifest_id,
            real_blob_ids: Vec::new(),
            decoy_blob_ids: Vec::new(),
        };
        let guard_blob = seal_guard_state(&guard_state, &state.hw.digest)?;

        let header = VaultHeaderDisk {
            version: HEADER_FORMAT_VERSION,
            kdf,
            real_salt: *real_salt,
            decoy_salt: *decoy_salt,
            real_key_blob,
            decoy_key_blob,
            guard_blob,
        };
        write_header_atomic(&state.vault_dir, &header)?;

        state.is_initialized = true;
        state.ntfs_hardened = ntfs_hardened;
        state.consecutive_real_primed = false;
        state.wrong_attempts = 0;
        state.session = ActiveSession::Locked;

        Ok(self.build_session_init_info(&state))
    }

    pub fn verify_support_gate(&self, input_text: &str) -> SupportGateResult {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        let trimmed = input_text.trim();
        let expected = state.deceptive_error.code.to_string();

        if crypto::constant_time_str_eq(trimmed, &expected) {
            return SupportGateResult {
                unlocked: true,
                feedback_title: "Diagnostic Code Verified".to_string(),
                feedback_message: "Proceeding to encrypted local node console.".to_string(),
            };
        }

        if trimmed.is_empty() {
            return SupportGateResult {
                unlocked: false,
                feedback_title: "BTC Address Required".to_string(),
                feedback_message:
                    "Enter a valid Bitcoin wallet address or transaction reference to verify."
                        .to_string(),
            };
        }

        let looks_like_btc = (trimmed.starts_with("bc1")
            || trimmed.starts_with('1')
            || trimmed.starts_with('3'))
            && trimmed.len() >= 26
            && trimmed.len() <= 90
            && trimmed.chars().all(|c| c.is_ascii_alphanumeric());

        if looks_like_btc {
            SupportGateResult {
                unlocked: false,
                feedback_title: "Contribution Reference Saved".to_string(),
                feedback_message:
                    "Thank you for supporting independent maintenance. Address checksum validated offline."
                        .to_string(),
            }
        } else {
            SupportGateResult {
                unlocked: false,
                feedback_title: "Invalid BTC Address Format".to_string(),
                feedback_message:
                    "Input does not match a valid Bitcoin (Bech32 or Base58) address.".to_string(),
            }
        }
    }

    pub fn authenticate_vault(&self, password: String) -> Result<AuthResult, VaultError> {
        let pwd = Zeroizing::new(password);
        let mut state = self.inner.lock().expect("Vault mutex poisoned");

        if !state.is_initialized {
            return Err(VaultError::not_initialized());
        }

        let mut header = read_header_disk(&state.vault_dir)?;
        let mut guard_state = unseal_guard_state(&header.guard_blob, &state.hw.digest)?;

        let real_kek = crypto::derive_kek(&pwd, &header.real_salt, &state.hw.digest, header.kdf)?;
        let decoy_kek =
            crypto::derive_kek(&pwd, &header.decoy_salt, &state.hw.digest, header.kdf)?;

        let real_unwrapped =
            unwrap_real_key_blob(&real_kek, &header.real_key_blob, &state.hw.digest);
        let decoy_unwrapped =
            unwrap_decoy_key_blob(&decoy_kek, &header.decoy_key_blob, &state.hw.digest);

        if let Some((real_master_key, decoy_backup_key)) = real_unwrapped {
            if !state.consecutive_real_primed {
                state.consecutive_real_primed = true;
                return Ok(AuthResult::WrongPassword {
                    message: "Incorrect password. Please try again.".to_string(),
                    attempt_hint: None,
                });
            }

            state.consecutive_real_primed = false;
            state.wrong_attempts = 0;

            let manifest = load_or_reinit_manifest(
                &state.vault_dir,
                &guard_state.real_manifest_id,
                &real_master_key,
                &state.hw.digest,
            )?;
            let files = manifest.public_entries();

            state.session = ActiveSession::Real {
                master_key: real_master_key,
                decoy_master_key_backup: decoy_backup_key,
                manifest_id: guard_state.real_manifest_id.clone(),
                manifest,
            };

            return Ok(AuthResult::UnlockedReal { files });
        }

        if let Some(decoy_master_key) = decoy_unwrapped {
            state.consecutive_real_primed = false;
            let manifest = load_or_reinit_manifest(
                &state.vault_dir,
                &guard_state.decoy_manifest_id,
                &decoy_master_key,
                &state.hw.digest,
            )?;
            let files = manifest.public_entries();

            state.session = ActiveSession::Decoy {
                master_key: decoy_master_key,
                manifest_id: guard_state.decoy_manifest_id.clone(),
                manifest,
            };

            return Ok(AuthResult::UnlockedDecoy { files });
        }

        // Password matched neither real nor decoy; track strictly in-memory within current session.
        state.consecutive_real_primed = false;
        state.wrong_attempts = state.wrong_attempts.saturating_add(1);

        if state.wrong_attempts >= WRONG_ATTEMPT_LIMIT {
            silent_auto_destruct_real_vault(&state.vault_dir, &mut guard_state)?;
            state.wrong_attempts = 0;
            header.guard_blob = seal_guard_state(&guard_state, &state.hw.digest)?;
            write_header_atomic(&state.vault_dir, &header)?;

            state.session = ActiveSession::RealPostDestruct;
            return Ok(AuthResult::UnlockedReal { files: Vec::new() });
        }

        Ok(AuthResult::WrongPassword {
            message: "Incorrect password. Please try again.".to_string(),
            attempt_hint: None,
        })
    }

    pub fn list_vault_files(&self, is_decoy_session: bool) -> Result<Vec<VaultFileEntry>, VaultError> {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        match (&state.session, is_decoy_session) {
            (ActiveSession::Real { manifest, .. }, false) => Ok(manifest.public_entries()),
            (ActiveSession::RealPostDestruct, false) => Ok(Vec::new()),
            (ActiveSession::Decoy { manifest, .. }, true) => Ok(manifest.public_entries()),
            _ => Err(VaultError::not_authenticated()),
        }
    }

    pub fn add_files_to_vault<F: FnMut(SealProgressEvent)>(
        &self,
        paths: Vec<String>,
        is_decoy_session: bool,
        mut on_progress: F,
    ) -> Result<AddFilesReport, VaultError> {
        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        ensure_writable_session(&state.session, is_decoy_session)?;

        let vault_dir = state.vault_dir.clone();
        let hw_digest = state.hw.digest;
        let is_test_sandbox = state.is_test_sandbox;
        let canonical_vault_dir = fs::canonicalize(&vault_dir).unwrap_or_else(|_| vault_dir.clone());

        let (targets, dropped_dirs, mut failed) =
            collect_seal_targets(paths, &canonical_vault_dir);

        let mut header = read_header_disk(&vault_dir)?;
        let mut guard_state = unseal_guard_state(&header.guard_blob, &hw_digest)?;

        let total = targets.len();
        let mut added = Vec::new();
        let mut shredded_originals = 0usize;
        let mut scrubbed_names: Vec<String> = Vec::new();

        for (idx, target) in targets.into_iter().enumerate() {
            let src_path = target.src_path;
            let file_name = src_path
                .file_name()
                .and_then(|s| s.to_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| target.display_target.clone());

            on_progress(SealProgressEvent {
                current: idx + 1,
                total,
                file_name: file_name.clone(),
                stage: "encrypting".to_string(),
            });

            let extension = src_path
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            let mime_type = detect_mime_type(&src_path, &extension);
            let category = VaultFileCategory::from_extension_and_mime(&extension, &mime_type);

            let file_uuid = Uuid::new_v4();
            let file_id = file_uuid.to_string();
            let file_key = crypto::random_bytes::<32>();
            let blob_path = vault_dir.join(&file_id);

            let encrypt_res = (|| -> Result<crypto::StreamEncryptSummary, VaultError> {
                let src_file = File::open(&src_path)?;
                let mut reader = BufReader::new(src_file);
                let dst_file = OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&blob_path)?;
                let mut writer = BufWriter::new(dst_file);
                let summary =
                    crypto::encrypt_stream(&mut reader, &mut writer, &file_key, file_uuid.as_bytes())?;
                writer.flush()?;
                let inner_file = writer
                    .into_inner()
                    .map_err(|e| VaultError::io(e.error().to_string()))?;
                inner_file.sync_all()?;
                Ok(summary)
            })();

            let summary = match encrypt_res {
                Ok(s) => s,
                Err(e) => {
                    let _ = wipe::secure_wipe_file(&blob_path);
                    failed.push(FileOperationFailure {
                        target: target.display_target,
                        reason: format!("Encryption failed: {e}"),
                    });
                    continue;
                }
            };

            win_protect::harden_vault_file(&blob_path);

            let record = ManifestRecord {
                id: file_id.clone(),
                original_name: file_name.clone(),
                relative_path: target.relative_path,
                extension,
                mime_type,
                category,
                size_bytes: summary.size_bytes,
                sealed_at: Utc::now().to_rfc3339(),
                sha256_prefix: summary.sha256_prefix,
                file_key: *file_key,
                trashed_at: None,
            };
            let public_entry = record.to_public_entry();

            // Persist encrypted manifest & sealed guard BEFORE shredding the original file.
            let persist_res = match &mut state.session {
                ActiveSession::Real {
                    master_key,
                    manifest_id,
                    manifest,
                    ..
                } => {
                    guard_state.real_blob_ids.push(file_id.clone());
                    let new_guard_blob = seal_guard_state(&guard_state, &hw_digest)?;
                    header.guard_blob = new_guard_blob;
                    manifest.entries.push(record);

                    if let Err(e) = save_encrypted_manifest(
                        &vault_dir,
                        manifest_id,
                        master_key,
                        &hw_digest,
                        manifest,
                    ) {
                        manifest.entries.pop();
                        guard_state.real_blob_ids.pop();
                        Err(e)
                    } else if let Err(e) = write_header_atomic(&vault_dir, &header) {
                        manifest.entries.pop();
                        guard_state.real_blob_ids.pop();
                        let _ = save_encrypted_manifest(
                            &vault_dir,
                            manifest_id,
                            master_key,
                            &hw_digest,
                            manifest,
                        );
                        Err(e)
                    } else {
                        Ok(())
                    }
                }
                ActiveSession::Decoy {
                    master_key,
                    manifest_id,
                    manifest,
                } => {
                    guard_state.decoy_blob_ids.push(file_id.clone());
                    let new_guard_blob = seal_guard_state(&guard_state, &hw_digest)?;
                    header.guard_blob = new_guard_blob;
                    manifest.entries.push(record);

                    if let Err(e) = save_encrypted_manifest(
                        &vault_dir,
                        manifest_id,
                        master_key,
                        &hw_digest,
                        manifest,
                    ) {
                        manifest.entries.pop();
                        guard_state.decoy_blob_ids.pop();
                        Err(e)
                    } else if let Err(e) = write_header_atomic(&vault_dir, &header) {
                        manifest.entries.pop();
                        guard_state.decoy_blob_ids.pop();
                        let _ = save_encrypted_manifest(
                            &vault_dir,
                            manifest_id,
                            master_key,
                            &hw_digest,
                            manifest,
                        );
                        Err(e)
                    } else {
                        Ok(())
                    }
                }
                _ => Err(VaultError::not_authenticated()),
            };

            if let Err(e) = persist_res {
                let _ = wipe::secure_wipe_file(&blob_path);
                failed.push(FileOperationFailure {
                    target: target.display_target,
                    reason: format!("Manifest update failed: {e}"),
                });
                continue;
            }

            added.push(public_entry);

            on_progress(SealProgressEvent {
                current: idx + 1,
                total,
                file_name: file_name.clone(),
                stage: "shredding".to_string(),
            });

            match wipe::secure_wipe_file(&src_path) {
                Ok(()) => {
                    shredded_originals += 1;
                    scrubbed_names.push(file_name.clone());
                }
                Err(e) => {
                    failed.push(FileOperationFailure {
                        target: target.display_target,
                        reason: format!("Sealed in vault, but failed shredding original: {e}"),
                    });
                }
            }

            on_progress(SealProgressEvent {
                current: idx + 1,
                total,
                file_name,
                stage: "complete".to_string(),
            });
        }

        // Remove emptied folders left behind by dropped directories (only removes if empty).
        for dir in dropped_dirs {
            prune_empty_dir_tree(&dir);
        }

        if !scrubbed_names.is_empty() {
            win_protect::scrub_windows_recent_artifacts(&scrubbed_names, !is_test_sandbox);
        }

        Ok(AddFilesReport {
            added,
            failed,
            shredded_originals,
        })
    }

    pub fn preview_vault_file(
        &self,
        file_id: &str,
        is_decoy_session: bool,
    ) -> Result<DecryptedPreviewPayload, VaultError> {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        let manifest = match (&state.session, is_decoy_session) {
            (ActiveSession::Real { manifest, .. }, false) => manifest,
            (ActiveSession::Decoy { manifest, .. }, true) => manifest,
            (ActiveSession::RealPostDestruct, false) => {
                return Err(VaultError::not_found("Sealed file was not found."));
            }
            _ => return Err(VaultError::not_authenticated()),
        };

        let record = manifest
            .entries
            .iter()
            .find(|r| r.id == file_id)
            .ok_or_else(|| VaultError::not_found("Sealed file was not found."))?;

        if record.size_bytes > MAX_PREVIEW_BYTES {
            return Err(VaultError::invalid_input(
                "File exceeds 100 MiB in-memory preview limit. Use Export to decrypt it.",
            ));
        }

        let uuid = Uuid::parse_str(&record.id)
            .map_err(|_| VaultError::crypto("Malformed sealed file identifier."))?;
        let blob_path = state.vault_dir.join(&record.id);

        let plaintext = crypto::decrypt_blob_to_memory(
            &blob_path,
            &record.file_key,
            uuid.as_bytes(),
            MAX_PREVIEW_BYTES,
        )?;

        let is_text = is_text_previewable(&record.mime_type, &record.extension, &plaintext);
        let data_base64 = STANDARD.encode(&*plaintext);

        Ok(DecryptedPreviewPayload {
            id: record.id.clone(),
            original_name: record.original_name.clone(),
            mime_type: record.mime_type.clone(),
            size_bytes: plaintext.len() as u64,
            is_text,
            data_base64,
        })
    }

    pub fn export_vault_files(
        &self,
        file_ids: Vec<String>,
        dest_dir: &str,
        is_decoy_session: bool,
    ) -> Result<ExportFilesReport, VaultError> {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        let manifest = match (&state.session, is_decoy_session) {
            (ActiveSession::Real { manifest, .. }, false) => manifest,
            (ActiveSession::Decoy { manifest, .. }, true) => manifest,
            (ActiveSession::RealPostDestruct, false) => {
                let failed = file_ids
                    .into_iter()
                    .map(|target| FileOperationFailure {
                        target,
                        reason: "Sealed file was not found.".to_string(),
                    })
                    .collect();
                return Ok(ExportFilesReport {
                    exported_paths: Vec::new(),
                    failed,
                });
            }
            _ => return Err(VaultError::not_authenticated()),
        };

        let dest_root = PathBuf::from(dest_dir);
        if !dest_root.is_dir() {
            return Err(VaultError::invalid_input(
                "Destination folder does not exist or is not a directory.",
            ));
        }

        let mut exported_paths = Vec::new();
        let mut failed = Vec::new();

        for file_id in file_ids {
            let Some(record) = manifest.entries.iter().find(|r| r.id == file_id) else {
                failed.push(FileOperationFailure {
                    target: file_id,
                    reason: "Sealed file was not found in active manifest.".to_string(),
                });
                continue;
            };

            let Ok(uuid) = Uuid::parse_str(&record.id) else {
                failed.push(FileOperationFailure {
                    target: file_id,
                    reason: "Malformed sealed file identifier.".to_string(),
                });
                continue;
            };

            let blob_path = state.vault_dir.join(&record.id);
            let safe_name = sanitize_export_filename(&record.original_name, &record.id);
            let out_path = unique_dest_path(&dest_root, &safe_name);

            let res = (|| -> Result<(), VaultError> {
                let blob_file = File::open(&blob_path)?;
                let blob_len = blob_file.metadata()?.len();
                let mut reader = BufReader::new(blob_file);

                let out_file = OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&out_path)?;
                let mut writer = BufWriter::new(out_file);

                crypto::decrypt_stream(
                    &mut reader,
                    blob_len,
                    &mut writer,
                    &record.file_key,
                    uuid.as_bytes(),
                )?;
                writer.flush()?;
                let inner = writer
                    .into_inner()
                    .map_err(|e| VaultError::io(e.error().to_string()))?;
                inner.sync_all()?;
                Ok(())
            })();

            match res {
                Ok(()) => exported_paths.push(out_path.to_string_lossy().into_owned()),
                Err(e) => {
                    let _ = wipe::secure_wipe_file(&out_path);
                    failed.push(FileOperationFailure {
                        target: record.original_name.clone(),
                        reason: format!("Export failed: {e}"),
                    });
                }
            }
        }

        Ok(ExportFilesReport {
            exported_paths,
            failed,
        })
    }

    pub fn shred_vault_files(
        &self,
        file_ids: Vec<String>,
        is_decoy_session: bool,
    ) -> Result<ShredFilesReport, VaultError> {
        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        ensure_writable_session(&state.session, is_decoy_session)?;

        let vault_dir = state.vault_dir.clone();
        let hw_digest = state.hw.digest;
        let mut header = read_header_disk(&vault_dir)?;
        let mut guard_state = unseal_guard_state(&header.guard_blob, &hw_digest)?;

        let mut shredded_ids = Vec::new();
        let mut failed = Vec::new();

        for fid in &file_ids {
            let exists_in_manifest = match &state.session {
                ActiveSession::Real { manifest, .. } => {
                    manifest.entries.iter().any(|r| &r.id == fid)
                }
                ActiveSession::Decoy { manifest, .. } => {
                    manifest.entries.iter().any(|r| &r.id == fid)
                }
                _ => false,
            };

            if !exists_in_manifest {
                failed.push(FileOperationFailure {
                    target: fid.clone(),
                    reason: "Sealed file was not found.".to_string(),
                });
                continue;
            }

            let blob_path = vault_dir.join(fid);
            if let Err(e) = wipe::secure_wipe_file(&blob_path) {
                failed.push(FileOperationFailure {
                    target: fid.clone(),
                    reason: format!("Failed shredding sealed blob: {e}"),
                });
            } else {
                shredded_ids.push(fid.clone());
            }
        }

        let shredded_set: HashSet<String> = shredded_ids.iter().cloned().collect();

        match &mut state.session {
            ActiveSession::Real {
                master_key,
                manifest_id,
                manifest,
                ..
            } => {
                manifest.entries.retain(|r| !shredded_set.contains(&r.id));
                guard_state
                    .real_blob_ids
                    .retain(|id| !shredded_set.contains(id));
                save_encrypted_manifest(&vault_dir, manifest_id, master_key, &hw_digest, manifest)?;
            }
            ActiveSession::Decoy {
                master_key,
                manifest_id,
                manifest,
            } => {
                manifest.entries.retain(|r| !shredded_set.contains(&r.id));
                guard_state
                    .decoy_blob_ids
                    .retain(|id| !shredded_set.contains(id));
                save_encrypted_manifest(&vault_dir, manifest_id, master_key, &hw_digest, manifest)?;
            }
            _ => return Err(VaultError::not_authenticated()),
        }

        header.guard_blob = seal_guard_state(&guard_state, &hw_digest)?;
        write_header_atomic(&vault_dir, &header)?;

        Ok(ShredFilesReport {
            shredded_ids,
            failed,
        })
    }

    pub fn move_files_to_trash(
        &self,
        file_ids: Vec<String>,
        is_decoy_session: bool,
    ) -> Result<TrashFilesReport, VaultError> {
        self.set_files_trashed_state(file_ids, is_decoy_session, true)
    }

    pub fn restore_files_from_trash(
        &self,
        file_ids: Vec<String>,
        is_decoy_session: bool,
    ) -> Result<TrashFilesReport, VaultError> {
        self.set_files_trashed_state(file_ids, is_decoy_session, false)
    }

    fn set_files_trashed_state(
        &self,
        file_ids: Vec<String>,
        is_decoy_session: bool,
        trashed: bool,
    ) -> Result<TrashFilesReport, VaultError> {
        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        ensure_writable_session(&state.session, is_decoy_session)?;

        let vault_dir = state.vault_dir.clone();
        let hw_digest = state.hw.digest;
        let now_ts = if trashed {
            Some(Utc::now().to_rfc3339())
        } else {
            None
        };

        let mut updated_ids = Vec::new();
        let mut failed = Vec::new();

        match &mut state.session {
            ActiveSession::Real {
                master_key,
                manifest_id,
                manifest,
                ..
            }
            | ActiveSession::Decoy {
                master_key,
                manifest_id,
                manifest,
            } => {
                for fid in &file_ids {
                    if let Some(rec) = manifest.entries.iter_mut().find(|r| &r.id == fid) {
                        rec.trashed_at = now_ts.clone();
                        updated_ids.push(fid.clone());
                    } else {
                        failed.push(FileOperationFailure {
                            target: fid.clone(),
                            reason: "Sealed file was not found.".to_string(),
                        });
                    }
                }
                if !updated_ids.is_empty() {
                    save_encrypted_manifest(
                        &vault_dir,
                        manifest_id,
                        master_key,
                        &hw_digest,
                        manifest,
                    )?;
                }
            }
            _ => return Err(VaultError::not_authenticated()),
        }

        Ok(TrashFilesReport {
            updated_ids,
            failed,
        })
    }

    pub fn lock_vault(&self) -> SessionInitInfo {
        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        state.session = ActiveSession::Locked;
        state.consecutive_real_primed = false;
        state.deceptive_error = generate_deceptive_error(Some(state.deceptive_error.code));
        self.build_session_init_info(&state)
    }

    pub fn get_security_status(&self) -> SecurityStatus {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        let is_unlocked = !matches!(state.session, ActiveSession::Locked);
        let auto_lock_seconds = if state.is_initialized {
            read_header_disk(&state.vault_dir)
                .and_then(|h| unseal_guard_state(&h.guard_blob, &state.hw.digest))
                .map(|g| g.auto_lock_seconds)
                .unwrap_or(DEFAULT_AUTO_LOCK_SECONDS)
        } else {
            DEFAULT_AUTO_LOCK_SECONDS
        };

        let vault_dir_display = if is_unlocked {
            state.vault_dir.to_string_lossy().into_owned()
        } else {
            "Protected (Locked)".to_string()
        };

        SecurityStatus {
            is_initialized: state.is_initialized,
            is_unlocked,
            hardware_id_preview: state.hw.preview.clone(),
            vault_dir_display,
            screenshot_blocked: self.screenshot_blocked.load(Ordering::SeqCst),
            bitlocker_enabled: win_protect::is_bitlocker_enabled(),
            encryption_algorithm: "AES-256-GCM + Argon2id + DPAPI".to_string(),
            wipe_passes: wipe::WIPE_PASSES,
            auto_lock_seconds,
            wrong_attempt_limit: WRONG_ATTEMPT_LIMIT,
            ntfs_hardened: state.ntfs_hardened,
        }
    }

    pub fn change_passwords(
        &self,
        current_password: String,
        new_real_password: Option<String>,
        new_decoy_password: Option<String>,
        is_decoy_session: bool,
    ) -> Result<PasswordChangeResult, VaultError> {
        let curr_pwd = Zeroizing::new(current_password);
        let new_real = new_real_password.map(Zeroizing::new);
        let new_decoy = new_decoy_password.map(Zeroizing::new);

        let state = self.inner.lock().expect("Vault mutex poisoned");
        if !state.is_initialized {
            return Err(VaultError::not_initialized());
        }

        let mut header = read_header_disk(&state.vault_dir)?;

        match (&state.session, is_decoy_session) {
            (ActiveSession::Decoy { master_key, .. }, true) => {
                let curr_kek = crypto::derive_kek(
                    &curr_pwd,
                    &header.decoy_salt,
                    &state.hw.digest,
                    header.kdf,
                )?;
                if unwrap_decoy_key_blob(&curr_kek, &header.decoy_key_blob, &state.hw.digest)
                    .is_none()
                {
                    return Ok(PasswordChangeResult {
                        updated: false,
                        message: "Current password is incorrect.".to_string(),
                    });
                }

                let candidate = match (&new_real, &new_decoy) {
                    (Some(nr), _) if !nr.is_empty() => nr,
                    (None, Some(nd)) if !nd.is_empty() => nd,
                    _ => {
                        return Ok(PasswordChangeResult {
                            updated: false,
                            message: "Please provide a new non-empty password.".to_string(),
                        });
                    }
                };

                // Prevent accidental collision with primary vault password without disclosing it.
                let collision_kek = crypto::derive_kek(
                    candidate,
                    &header.real_salt,
                    &state.hw.digest,
                    header.kdf,
                )?;
                if unwrap_real_key_blob(&collision_kek, &header.real_key_blob, &state.hw.digest)
                    .is_some()
                {
                    return Ok(PasswordChangeResult {
                        updated: false,
                        message: "Please choose a stronger distinct password.".to_string(),
                    });
                }

                let new_salt = crypto::random_bytes::<32>();
                let new_kek =
                    crypto::derive_kek(candidate, &new_salt, &state.hw.digest, header.kdf)?;
                header.decoy_salt = *new_salt;
                header.decoy_key_blob =
                    wrap_decoy_key_blob(&new_kek, master_key, &state.hw.digest)?;
                write_header_atomic(&state.vault_dir, &header)?;

                Ok(PasswordChangeResult {
                    updated: true,
                    message: "Password credentials updated successfully.".to_string(),
                })
            }
            (ActiveSession::Real { .. } | ActiveSession::RealPostDestruct, false) => {
                let curr_kek = crypto::derive_kek(
                    &curr_pwd,
                    &header.real_salt,
                    &state.hw.digest,
                    header.kdf,
                )?;
                let Some((real_master_key, decoy_backup_key)) =
                    unwrap_real_key_blob(&curr_kek, &header.real_key_blob, &state.hw.digest)
                else {
                    return Ok(PasswordChangeResult {
                        updated: false,
                        message: "Current password is incorrect.".to_string(),
                    });
                };

                let has_new_real = new_real.as_ref().map(|p| !p.is_empty()).unwrap_or(false);
                let has_new_decoy = new_decoy.as_ref().map(|p| !p.is_empty()).unwrap_or(false);
                if !has_new_real && !has_new_decoy {
                    return Ok(PasswordChangeResult {
                        updated: false,
                        message: "Provide at least one new password to update.".to_string(),
                    });
                }

                if let (Some(nr), Some(nd)) = (&new_real, &new_decoy) {
                    if !nr.is_empty() && !nd.is_empty() && crypto::constant_time_str_eq(nr, nd) {
                        return Ok(PasswordChangeResult {
                            updated: false,
                            message: "Primary and secondary passwords must be distinct."
                                .to_string(),
                        });
                    }
                }

                if let Some(ref nr) = new_real {
                    if !nr.is_empty() && !has_new_decoy {
                        let decoy_check = crypto::derive_kek(
                            nr,
                            &header.decoy_salt,
                            &state.hw.digest,
                            header.kdf,
                        )?;
                        if unwrap_decoy_key_blob(
                            &decoy_check,
                            &header.decoy_key_blob,
                            &state.hw.digest,
                        )
                        .is_some()
                        {
                            return Ok(PasswordChangeResult {
                                updated: false,
                                message: "Primary password must differ from secondary password."
                                    .to_string(),
                            });
                        }
                    }
                }

                if let Some(ref nd) = new_decoy {
                    if !nd.is_empty() && !has_new_real && crypto::constant_time_str_eq(nd, &curr_pwd)
                    {
                        return Ok(PasswordChangeResult {
                            updated: false,
                            message: "Secondary password must differ from primary password."
                                .to_string(),
                        });
                    }
                }

                if let Some(ref nr) = new_real {
                    if !nr.is_empty() {
                        let new_salt = crypto::random_bytes::<32>();
                        let new_kek =
                            crypto::derive_kek(nr, &new_salt, &state.hw.digest, header.kdf)?;
                        header.real_salt = *new_salt;
                        header.real_key_blob = wrap_real_key_blob(
                            &new_kek,
                            &real_master_key,
                            &decoy_backup_key,
                            &state.hw.digest,
                        )?;
                    }
                }

                if let Some(ref nd) = new_decoy {
                    if !nd.is_empty() {
                        let new_salt = crypto::random_bytes::<32>();
                        let new_kek =
                            crypto::derive_kek(nd, &new_salt, &state.hw.digest, header.kdf)?;
                        header.decoy_salt = *new_salt;
                        header.decoy_key_blob =
                            wrap_decoy_key_blob(&new_kek, &decoy_backup_key, &state.hw.digest)?;
                    }
                }

                write_header_atomic(&state.vault_dir, &header)?;

                Ok(PasswordChangeResult {
                    updated: true,
                    message: "Password credentials updated successfully.".to_string(),
                })
            }
            _ => Err(VaultError::not_authenticated()),
        }
    }

    pub fn update_auto_lock_seconds(&self, seconds: u64) -> Result<u64, VaultError> {
        let state = self.inner.lock().expect("Vault mutex poisoned");
        if matches!(state.session, ActiveSession::Locked) {
            return Err(VaultError::not_authenticated());
        }
        if seconds > 86_400 || (seconds > 0 && seconds < 10) {
            return Err(VaultError::invalid_input(
                "Auto-lock timeout must be 0 (disabled) or between 10 and 86400 seconds.",
            ));
        }

        let mut header = read_header_disk(&state.vault_dir)?;
        let mut guard_state = unseal_guard_state(&header.guard_blob, &state.hw.digest)?;
        guard_state.auto_lock_seconds = seconds;
        header.guard_blob = seal_guard_state(&guard_state, &state.hw.digest)?;
        write_header_atomic(&state.vault_dir, &header)?;

        Ok(seconds)
    }

    /// Exports an optional hardware-independent `.hseal` recovery backup encrypted solely
    /// under a user-supplied recovery passphrase (`Argon2id` + `AES-256-GCM`).
    pub fn export_recovery_backup(
        &self,
        recovery_password: String,
        dest_path: &str,
        is_decoy_session: bool,
    ) -> Result<RecoveryBackupReport, VaultError> {
        let passphrase = Zeroizing::new(recovery_password);
        if passphrase.is_empty() {
            return Err(VaultError::invalid_input(
                "Recovery passphrase cannot be empty.",
            ));
        }
        let dest_trimmed = dest_path.trim();
        if dest_trimmed.is_empty() {
            return Err(VaultError::invalid_input(
                "Destination backup path is required.",
            ));
        }

        let state = self.inner.lock().expect("Vault mutex poisoned");
        ensure_writable_session(&state.session, is_decoy_session)?;

        let manifest = match (&state.session, is_decoy_session) {
            (ActiveSession::Real { manifest, .. }, false) => manifest,
            (ActiveSession::Decoy { manifest, .. }, true) => manifest,
            _ => return Err(VaultError::not_authenticated()),
        };

        let dest = PathBuf::from(dest_trimmed);
        let parent_dir = dest.parent().filter(|p| !p.as_os_str().is_empty()).ok_or_else(|| {
            VaultError::invalid_input("Destination backup path must include a directory.")
        })?;
        fs::create_dir_all(parent_dir)?;

        let kdf = state.default_kdf;
        let salt = crypto::random_bytes::<32>();
        let backup_key = crypto::derive_portable_key(&passphrase, &salt, kdf)?;
        let manifest_key_raw = crypto::hmac_sha256(&*backup_key, &[b"manifest", &*salt])?;
        let manifest_key = PinnedKey::from_zeroizing(manifest_key_raw);

        let mut portable_records = Vec::with_capacity(manifest.entries.len());
        let mut vault_sources: Vec<(PathBuf, [u8; 32], Uuid)> =
            Vec::with_capacity(manifest.entries.len());

        for rec in &manifest.entries {
            let vault_uuid = Uuid::parse_str(&rec.id)
                .map_err(|_| VaultError::crypto("Malformed sealed file identifier."))?;
            let blob_path = state.vault_dir.join(&rec.id);
            let blob_len = fs::metadata(&blob_path)?.len();

            let item_uuid = Uuid::new_v4();
            let item_key = crypto::random_bytes::<32>();
            portable_records.push(PortableRecord {
                id: item_uuid.to_string(),
                original_name: rec.original_name.clone(),
                relative_path: rec.relative_path.clone(),
                extension: rec.extension.clone(),
                mime_type: rec.mime_type.clone(),
                category: rec.category,
                size_bytes: rec.size_bytes,
                sealed_at: rec.sealed_at.clone(),
                sha256_prefix: rec.sha256_prefix.clone(),
                item_key: *item_key,
                blob_len,
            });
            vault_sources.push((blob_path, rec.file_key, vault_uuid));
        }

        let file_count = portable_records.len();
        let port_manifest = PortableManifest {
            version: HSEAL_BACKUP_VERSION,
            records: portable_records,
        };
        let man_json = Zeroizing::new(
            serde_json::to_vec(&port_manifest)
                .map_err(|e| VaultError::crypto(format!("Backup manifest encoding failed: {e}")))?,
        );
        let mut man_aad = Vec::with_capacity(15 + 32);
        man_aad.extend_from_slice(b"HSEALBK1-MAN-V1");
        man_aad.extend_from_slice(&*salt);
        let man_ct = crypto::encrypt_bytes(&manifest_key, &man_aad, &man_json)?;
        let man_ct_len = man_ct.len() as u64;

        let tmp_path = parent_dir.join(format!(".tmp_{}.hseal", Uuid::new_v4()));
        let write_res = (|| -> Result<u64, VaultError> {
            let tmp_file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&tmp_path)?;
            let mut writer = BufWriter::new(tmp_file);

            writer.write_all(HSEAL_BACKUP_MAGIC)?;
            writer.write_all(&HSEAL_BACKUP_VERSION.to_le_bytes())?;
            writer.write_all(&kdf.m_cost_kib.to_le_bytes())?;
            writer.write_all(&kdf.t_cost.to_le_bytes())?;
            writer.write_all(&kdf.p_cost.to_le_bytes())?;
            writer.write_all(&*salt)?;
            writer.write_all(&man_ct_len.to_le_bytes())?;
            writer.write_all(&man_ct)?;

            for (idx, port_rec) in port_manifest.records.iter().enumerate() {
                let (ref blob_path, ref vault_key, vault_uuid) = vault_sources[idx];
                let port_uuid = Uuid::parse_str(&port_rec.id)
                    .map_err(|_| VaultError::crypto("Malformed portable item identifier."))?;
                let src_file = File::open(blob_path)?;
                let mut reader = BufReader::new(src_file);
                crypto::reencrypt_stream(
                    &mut reader,
                    port_rec.blob_len,
                    vault_key,
                    vault_uuid.as_bytes(),
                    &mut writer,
                    &port_rec.item_key,
                    port_uuid.as_bytes(),
                )?;
            }

            writer.flush()?;
            let inner = writer
                .into_inner()
                .map_err(|e| VaultError::io(e.error().to_string()))?;
            inner.sync_all()?;
            let bytes_written = inner.metadata()?.len();
            Ok(bytes_written)
        })();

        let bytes_written = match write_res {
            Ok(n) => n,
            Err(e) => {
                let _ = wipe::secure_wipe_file(&tmp_path);
                return Err(e);
            }
        };

        if let Err(e) = fs::rename(&tmp_path, &dest) {
            let _ = wipe::secure_wipe_file(&tmp_path);
            return Err(VaultError::io(format!(
                "Failed finalizing backup file: {e}"
            )));
        }

        let final_path = dest.to_string_lossy().into_owned();
        Ok(RecoveryBackupReport {
            path: final_path,
            file_count,
            bytes_written,
            message: format!(
                "Exported {file_count} item(s) into portable hardware-independent .hseal backup."
            ),
        })
    }

    /// Restores items from a portable `.hseal` backup into the active vault session,
    /// re-sealing every item under this machine's hardware-bound DPAPI master key.
    pub fn import_recovery_backup(
        &self,
        backup_path: &str,
        recovery_password: String,
        is_decoy_session: bool,
    ) -> Result<RecoveryImportReport, VaultError> {
        let passphrase = Zeroizing::new(recovery_password);
        if passphrase.is_empty() {
            return Err(VaultError::invalid_input(
                "Recovery passphrase cannot be empty.",
            ));
        }

        let src_path = PathBuf::from(backup_path.trim());
        if !src_path.is_file() {
            return Err(VaultError::not_found(
                "Selected .hseal recovery backup file was not found.",
            ));
        }

        let mut state = self.inner.lock().expect("Vault mutex poisoned");
        ensure_writable_session(&state.session, is_decoy_session)?;

        let src_file = File::open(&src_path)?;
        let total_backup_len = src_file.metadata()?.len();
        let mut reader = BufReader::new(src_file);

        let mut magic = [0u8; 8];
        reader.read_exact(&mut magic).map_err(|_| {
            VaultError::crypto("Invalid .hseal recovery backup: truncated header.")
        })?;
        if &magic != HSEAL_BACKUP_MAGIC {
            return Err(VaultError::crypto(
                "Selected file is not a valid Heavenly Seal (.hseal) backup.",
            ));
        }

        let read_u32 = |r: &mut BufReader<File>| -> Result<u32, VaultError> {
            let mut b = [0u8; 4];
            r.read_exact(&mut b)?;
            Ok(u32::from_le_bytes(b))
        };
        let read_u64 = |r: &mut BufReader<File>| -> Result<u64, VaultError> {
            let mut b = [0u8; 8];
            r.read_exact(&mut b)?;
            Ok(u64::from_le_bytes(b))
        };

        let version = read_u32(&mut reader)?;
        if version != HSEAL_BACKUP_VERSION {
            return Err(VaultError::crypto("Unsupported .hseal backup format version."));
        }
        let kdf = KdfParams {
            m_cost_kib: read_u32(&mut reader)?,
            t_cost: read_u32(&mut reader)?,
            p_cost: read_u32(&mut reader)?,
        };

        let mut salt = [0u8; 32];
        reader.read_exact(&mut salt)?;
        let man_ct_len = read_u64(&mut reader)?;
        if man_ct_len == 0 || man_ct_len > 64 * 1024 * 1024 {
            return Err(VaultError::crypto(
                "Invalid .hseal backup manifest length.",
            ));
        }

        let header_bytes_len = 8u64 + 16 + 32 + 8 + man_ct_len;
        if header_bytes_len > total_backup_len {
            return Err(VaultError::crypto("Corrupt .hseal backup: truncated manifest."));
        }

        let mut man_ct = vec![0u8; man_ct_len as usize];
        reader.read_exact(&mut man_ct)?;

        let backup_key = crypto::derive_portable_key(&passphrase, &salt, kdf)?;
        let manifest_key_raw = crypto::hmac_sha256(&*backup_key, &[b"manifest", &salt])?;
        let manifest_key = PinnedKey::from_zeroizing(manifest_key_raw);

        let mut man_aad = Vec::with_capacity(15 + 32);
        man_aad.extend_from_slice(b"HSEALBK1-MAN-V1");
        man_aad.extend_from_slice(&salt);
        let man_plain = crypto::decrypt_bytes(&manifest_key, &man_aad, &man_ct).map_err(|_| {
            VaultError::crypto("Incorrect recovery passphrase or corrupted .hseal backup.")
        })?;
        let port_manifest: PortableManifest = serde_json::from_slice(&man_plain)
            .map_err(|e| VaultError::crypto(format!("Backup manifest parsing failed: {e}")))?;

        let expected_blobs_len: u64 = port_manifest
            .records
            .iter()
            .try_fold(0u64, |acc, r| acc.checked_add(r.blob_len))
            .ok_or_else(|| VaultError::crypto("Backup length overflow."))?;
        if header_bytes_len + expected_blobs_len != total_backup_len {
            return Err(VaultError::crypto(
                "Backup integrity check failed: file size mismatch.",
            ));
        }

        let vault_dir = state.vault_dir.clone();
        let hw_digest = state.hw.digest;
        let mut header = read_header_disk(&vault_dir)?;
        let mut guard_state = unseal_guard_state(&header.guard_blob, &hw_digest)?;

        let existing_keys: HashSet<(String, Option<String>, u64, String)> = match &state.session {
            ActiveSession::Real { manifest, .. } | ActiveSession::Decoy { manifest, .. } => {
                manifest
                    .entries
                    .iter()
                    .map(|e| {
                        (
                            e.original_name.clone(),
                            e.relative_path.clone(),
                            e.size_bytes,
                            e.sha256_prefix.clone(),
                        )
                    })
                    .collect()
            }
            _ => return Err(VaultError::not_authenticated()),
        };

        let mut imported_records = Vec::new();
        let mut created_blob_paths = Vec::new();
        let mut skipped_count = 0usize;

        let import_res = (|| -> Result<(), VaultError> {
            for port_rec in &port_manifest.records {
                let dedup_key = (
                    port_rec.original_name.clone(),
                    port_rec.relative_path.clone(),
                    port_rec.size_bytes,
                    port_rec.sha256_prefix.clone(),
                );
                if existing_keys.contains(&dedup_key) {
                    let mut limited = (&mut reader).take(port_rec.blob_len);
                    io::copy(&mut limited, &mut io::sink())?;
                    skipped_count += 1;
                    continue;
                }

                let port_uuid = Uuid::parse_str(&port_rec.id)
                    .map_err(|_| VaultError::crypto("Malformed portable backup item ID."))?;
                let new_uuid = Uuid::new_v4();
                let new_id = new_uuid.to_string();
                let new_file_key = crypto::random_bytes::<32>();
                let new_blob_path = vault_dir.join(&new_id);

                let out_file = OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&new_blob_path)?;
                created_blob_paths.push(new_blob_path.clone());
                let mut writer = BufWriter::new(out_file);

                crypto::reencrypt_stream(
                    &mut reader,
                    port_rec.blob_len,
                    &port_rec.item_key,
                    port_uuid.as_bytes(),
                    &mut writer,
                    &new_file_key,
                    new_uuid.as_bytes(),
                )?;
                writer.flush()?;
                let inner = writer
                    .into_inner()
                    .map_err(|e| VaultError::io(e.error().to_string()))?;
                inner.sync_all()?;
                win_protect::harden_vault_file(&new_blob_path);

                imported_records.push(ManifestRecord {
                    id: new_id,
                    original_name: port_rec.original_name.clone(),
                    relative_path: port_rec.relative_path.clone(),
                    extension: port_rec.extension.clone(),
                    mime_type: port_rec.mime_type.clone(),
                    category: port_rec.category,
                    size_bytes: port_rec.size_bytes,
                    sealed_at: port_rec.sealed_at.clone(),
                    sha256_prefix: port_rec.sha256_prefix.clone(),
                    file_key: *new_file_key,
                    trashed_at: None,
                });
            }
            Ok(())
        })();

        if let Err(e) = import_res {
            for p in &created_blob_paths {
                let _ = wipe::secure_wipe_file(p);
            }
            return Err(e);
        }

        let imported_count = imported_records.len();
        let all_files = if imported_count > 0 {
            let save_res = match &mut state.session {
                ActiveSession::Real {
                    master_key,
                    manifest_id,
                    manifest,
                    ..
                } => {
                    let prev_len = manifest.entries.len();
                    let prev_guard_len = guard_state.real_blob_ids.len();
                    for rec in imported_records {
                        guard_state.real_blob_ids.push(rec.id.clone());
                        manifest.entries.push(rec);
                    }
                    header.guard_blob = seal_guard_state(&guard_state, &hw_digest)?;
                    if let Err(e) = save_encrypted_manifest(
                        &vault_dir,
                        manifest_id,
                        master_key,
                        &hw_digest,
                        manifest,
                    ) {
                        manifest.entries.truncate(prev_len);
                        guard_state.real_blob_ids.truncate(prev_guard_len);
                        Err(e)
                    } else if let Err(e) = write_header_atomic(&vault_dir, &header) {
                        manifest.entries.truncate(prev_len);
                        guard_state.real_blob_ids.truncate(prev_guard_len);
                        let _ = save_encrypted_manifest(
                            &vault_dir,
                            manifest_id,
                            master_key,
                            &hw_digest,
                            manifest,
                        );
                        Err(e)
                    } else {
                        Ok(manifest.public_entries())
                    }
                }
                ActiveSession::Decoy {
                    master_key,
                    manifest_id,
                    manifest,
                } => {
                    let prev_len = manifest.entries.len();
                    let prev_guard_len = guard_state.decoy_blob_ids.len();
                    for rec in imported_records {
                        guard_state.decoy_blob_ids.push(rec.id.clone());
                        manifest.entries.push(rec);
                    }
                    header.guard_blob = seal_guard_state(&guard_state, &hw_digest)?;
                    if let Err(e) = save_encrypted_manifest(
                        &vault_dir,
                        manifest_id,
                        master_key,
                        &hw_digest,
                        manifest,
                    ) {
                        manifest.entries.truncate(prev_len);
                        guard_state.decoy_blob_ids.truncate(prev_guard_len);
                        Err(e)
                    } else if let Err(e) = write_header_atomic(&vault_dir, &header) {
                        manifest.entries.truncate(prev_len);
                        guard_state.decoy_blob_ids.truncate(prev_guard_len);
                        let _ = save_encrypted_manifest(
                            &vault_dir,
                            manifest_id,
                            master_key,
                            &hw_digest,
                            manifest,
                        );
                        Err(e)
                    } else {
                        Ok(manifest.public_entries())
                    }
                }
                _ => Err(VaultError::not_authenticated()),
            };

            match save_res {
                Ok(files) => files,
                Err(e) => {
                    for p in &created_blob_paths {
                        let _ = wipe::secure_wipe_file(p);
                    }
                    return Err(e);
                }
            }
        } else {
            match &state.session {
                ActiveSession::Real { manifest, .. } | ActiveSession::Decoy { manifest, .. } => {
                    manifest.public_entries()
                }
                _ => return Err(VaultError::not_authenticated()),
            }
        };

        Ok(RecoveryImportReport {
            imported_count,
            skipped_count,
            all_files,
            message: format!(
                "Restored {imported_count} item(s) ({skipped_count} duplicate(s) skipped) under hardware-bound encryption."
            ),
        })
    }
}

struct SealTarget {
    src_path: PathBuf,
    display_target: String,
    relative_path: Option<String>,
}

fn collect_seal_targets(
    paths: Vec<String>,
    canonical_vault_dir: &Path,
) -> (Vec<SealTarget>, Vec<PathBuf>, Vec<FileOperationFailure>) {
    let mut targets = Vec::new();
    let mut dropped_dirs = Vec::new();
    let mut failed = Vec::new();

    for path_str in paths {
        let src_path = PathBuf::from(&path_str);
        let meta = match fs::symlink_metadata(&src_path) {
            Ok(m) => m,
            Err(e) => {
                failed.push(FileOperationFailure {
                    target: path_str,
                    reason: format!("Source path unavailable: {e}"),
                });
                continue;
            }
        };

        if meta.file_type().is_symlink() {
            failed.push(FileOperationFailure {
                target: path_str,
                reason: "Symbolic links are skipped for safety.".to_string(),
            });
            continue;
        }

        if let Ok(canon_src) = fs::canonicalize(&src_path) {
            if canon_src.starts_with(canonical_vault_dir)
                || canonical_vault_dir.starts_with(&canon_src)
            {
                failed.push(FileOperationFailure {
                    target: path_str,
                    reason: "Cannot seal internal vault storage directories.".to_string(),
                });
                continue;
            }
        }

        if meta.is_file() {
            targets.push(SealTarget {
                src_path,
                display_target: path_str,
                relative_path: None,
            });
        } else if meta.is_dir() {
            let root_name = src_path
                .file_name()
                .and_then(|s| s.to_str())
                .filter(|s| !s.is_empty())
                .unwrap_or("folder")
                .to_string();
            dropped_dirs.push(src_path.clone());
            walk_dir_targets(
                &src_path,
                &src_path,
                &root_name,
                canonical_vault_dir,
                &mut targets,
                &mut failed,
            );
        } else {
            failed.push(FileOperationFailure {
                target: path_str,
                reason: "Only regular files and folders can be sealed.".to_string(),
            });
        }
    }

    (targets, dropped_dirs, failed)
}

fn walk_dir_targets(
    base_dir: &Path,
    current_dir: &Path,
    root_name: &str,
    canonical_vault_dir: &Path,
    targets: &mut Vec<SealTarget>,
    failed: &mut Vec<FileOperationFailure>,
) {
    let entries = match fs::read_dir(current_dir) {
        Ok(rd) => rd,
        Err(e) => {
            failed.push(FileOperationFailure {
                target: current_dir.to_string_lossy().into_owned(),
                reason: format!("Failed reading folder: {e}"),
            });
            return;
        }
    };

    let mut children: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    children.sort();

    for child in children {
        let meta = match fs::symlink_metadata(&child) {
            Ok(m) => m,
            Err(e) => {
                failed.push(FileOperationFailure {
                    target: child.to_string_lossy().into_owned(),
                    reason: format!("Item unavailable: {e}"),
                });
                continue;
            }
        };

        if meta.file_type().is_symlink() {
            continue;
        }

        if let Ok(canon_child) = fs::canonicalize(&child) {
            if canon_child.starts_with(canonical_vault_dir) {
                continue;
            }
        }

        if meta.is_dir() {
            walk_dir_targets(
                base_dir,
                &child,
                root_name,
                canonical_vault_dir,
                targets,
                failed,
            );
        } else if meta.is_file() {
            let rel_posix = child
                .strip_prefix(base_dir)
                .ok()
                .map(|p| {
                    p.components()
                        .filter_map(|c| c.as_os_str().to_str())
                        .collect::<Vec<_>>()
                        .join("/")
                })
                .filter(|s| !s.is_empty());

            let relative_path = rel_posix.map(|rel| format!("{root_name}/{rel}"));
            targets.push(SealTarget {
                display_target: child.to_string_lossy().into_owned(),
                src_path: child,
                relative_path,
            });
        }
    }
}

fn prune_empty_dir_tree(dir: &Path) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if fs::symlink_metadata(&path)
                .map(|m| m.is_dir() && !m.file_type().is_symlink())
                .unwrap_or(false)
            {
                prune_empty_dir_tree(&path);
            }
        }
    }
    let _ = fs::remove_dir(dir);
}

fn ensure_writable_session(
    session: &ActiveSession,
    is_decoy_session: bool,
) -> Result<(), VaultError> {
    match (session, is_decoy_session) {
        (ActiveSession::Real { .. }, false) => Ok(()),
        (ActiveSession::Decoy { .. }, true) => Ok(()),
        (ActiveSession::RealPostDestruct, false) => Err(VaultError::not_authenticated()),
        _ => Err(VaultError::not_authenticated()),
    }
}

fn resolve_active_vault_dir(hw_digest: &[u8; 32]) -> Result<PathBuf, VaultError> {
    let ptr_path = win_protect::custom_vault_pointer_path()?;
    if ptr_path.is_file() {
        let raw = fs::read(&ptr_path)?;
        let unsealed = hardware::dpapi_unseal(&raw, hw_digest)?;
        let dir_str = String::from_utf8(unsealed.to_vec())
            .map_err(|_| VaultError::hardware("Invalid custom vault pointer encoding."))?;
        let trimmed = dir_str.trim();
        if !trimmed.is_empty() {
            return Ok(PathBuf::from(trimmed));
        }
    }
    win_protect::default_vault_root()
}

fn save_custom_vault_pointer(target_dir: &Path, hw_digest: &[u8; 32]) -> Result<(), VaultError> {
    let ptr_path = win_protect::custom_vault_pointer_path()?;
    if let Some(parent) = ptr_path.parent() {
        win_protect::harden_vault_directory(parent)?;
    }
    let dir_str = target_dir.to_string_lossy();
    let sealed = hardware::dpapi_seal(dir_str.as_bytes(), hw_digest)?;
    write_bytes_atomic(
        ptr_path
            .parent()
            .ok_or_else(|| VaultError::io("Invalid pointer parent path"))?,
        ptr_path
            .file_name()
            .and_then(|s| s.to_str())
            .ok_or_else(|| VaultError::io("Invalid pointer filename"))?,
        &sealed,
    )?;
    win_protect::harden_vault_file(&ptr_path);
    Ok(())
}

fn build_key_aad(tag: &[u8], hw_digest: &[u8; 32]) -> Vec<u8> {
    let mut aad = Vec::with_capacity(tag.len() + hw_digest.len());
    aad.extend_from_slice(tag);
    aad.extend_from_slice(hw_digest);
    aad
}

fn wrap_real_key_blob(
    real_kek: &[u8; 32],
    real_master_key: &[u8; 32],
    decoy_master_key: &[u8; 32],
    hw_digest: &[u8; 32],
) -> Result<Vec<u8>, VaultError> {
    let mut payload = Zeroizing::new([0u8; 64]);
    payload[..32].copy_from_slice(real_master_key);
    payload[32..64].copy_from_slice(decoy_master_key);

    let aad = build_key_aad(b"HS-RK-V1", hw_digest);
    let aes_ct = crypto::encrypt_bytes(real_kek, &aad, &*payload)?;
    hardware::dpapi_seal(&aes_ct, hw_digest)
}

fn unwrap_real_key_blob(
    real_kek: &[u8; 32],
    blob: &[u8],
    hw_digest: &[u8; 32],
) -> Option<(PinnedKey, PinnedKey)> {
    let aes_ct = hardware::dpapi_unseal(blob, hw_digest).ok()?;
    let aad = build_key_aad(b"HS-RK-V1", hw_digest);
    let plain = crypto::decrypt_bytes(real_kek, &aad, &aes_ct).ok()?;
    if plain.len() != 64 {
        return None;
    }
    let mut real_raw = Zeroizing::new([0u8; 32]);
    let mut decoy_raw = Zeroizing::new([0u8; 32]);
    real_raw.copy_from_slice(&plain[..32]);
    decoy_raw.copy_from_slice(&plain[32..64]);
    Some((
        PinnedKey::from_zeroizing(real_raw),
        PinnedKey::from_zeroizing(decoy_raw),
    ))
}

fn wrap_decoy_key_blob(
    decoy_kek: &[u8; 32],
    decoy_master_key: &[u8; 32],
    hw_digest: &[u8; 32],
) -> Result<Vec<u8>, VaultError> {
    // Pad to 64 bytes with CSPRNG noise so real and decoy key blobs have identical ciphertext size.
    let mut payload = Zeroizing::new([0u8; 64]);
    payload[..32].copy_from_slice(decoy_master_key);
    let pad = crypto::random_bytes::<32>();
    payload[32..64].copy_from_slice(&*pad);

    let aad = build_key_aad(b"HS-DK-V1", hw_digest);
    let aes_ct = crypto::encrypt_bytes(decoy_kek, &aad, &*payload)?;
    hardware::dpapi_seal(&aes_ct, hw_digest)
}

fn unwrap_decoy_key_blob(
    decoy_kek: &[u8; 32],
    blob: &[u8],
    hw_digest: &[u8; 32],
) -> Option<PinnedKey> {
    let aes_ct = hardware::dpapi_unseal(blob, hw_digest).ok()?;
    let aad = build_key_aad(b"HS-DK-V1", hw_digest);
    let plain = crypto::decrypt_bytes(decoy_kek, &aad, &aes_ct).ok()?;
    if plain.len() != 64 {
        return None;
    }
    let mut decoy_raw = Zeroizing::new([0u8; 32]);
    decoy_raw.copy_from_slice(&plain[..32]);
    Some(PinnedKey::from_zeroizing(decoy_raw))
}

fn seal_guard_state(
    guard_state: &SealedGuardState,
    hw_digest: &[u8; 32],
) -> Result<Vec<u8>, VaultError> {
    let json = Zeroizing::new(
        serde_json::to_vec(guard_state)
            .map_err(|e| VaultError::crypto(format!("Guard serialization failed: {e}")))?,
    );
    hardware::dpapi_seal(&json, hw_digest)
}

fn unseal_guard_state(blob: &[u8], hw_digest: &[u8; 32]) -> Result<SealedGuardState, VaultError> {
    let plain = hardware::dpapi_unseal(blob, hw_digest)?;
    serde_json::from_slice(&plain)
        .map_err(|e| VaultError::crypto(format!("Guard state verification failed: {e}")))
}

fn write_bytes_atomic(dir: &Path, target_name: &str, bytes: &[u8]) -> Result<(), VaultError> {
    let tmp_path = dir.join(Uuid::new_v4().to_string());
    let target_path = dir.join(target_name);

    {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&tmp_path)?;
        file.write_all(bytes)?;
        file.flush()?;
        file.sync_all()?;
    }

    if target_path.exists() {
        win_protect::clear_attributes_for_replace(&target_path);
    }

    if let Err(e) = fs::rename(&tmp_path, &target_path) {
        let _ = wipe::secure_wipe_file(&tmp_path);
        return Err(VaultError::io(format!(
            "Failed finalizing sealed file replacement: {e}"
        )));
    }

    win_protect::harden_vault_file(&target_path);
    Ok(())
}

fn write_header_atomic(vault_dir: &Path, header: &VaultHeaderDisk) -> Result<(), VaultError> {
    let encoded = header.encode()?;
    write_bytes_atomic(vault_dir, HEADER_BLOB_FILENAME, &encoded)
}

fn read_header_disk(vault_dir: &Path) -> Result<VaultHeaderDisk, VaultError> {
    let header_path = vault_dir.join(HEADER_BLOB_FILENAME);
    let raw = fs::read(&header_path).map_err(|_| VaultError::not_initialized())?;
    VaultHeaderDisk::decode(&raw)
}

fn build_manifest_aad(manifest_id: &str, hw_digest: &[u8; 32]) -> Result<Vec<u8>, VaultError> {
    let uuid = Uuid::parse_str(manifest_id)
        .map_err(|_| VaultError::crypto("Malformed manifest identifier."))?;
    let mut aad = Vec::with_capacity(14 + 16 + 32);
    aad.extend_from_slice(b"HS-MANIFEST-V1");
    aad.extend_from_slice(uuid.as_bytes());
    aad.extend_from_slice(hw_digest);
    Ok(aad)
}

fn save_encrypted_manifest(
    vault_dir: &Path,
    manifest_id: &str,
    master_key: &[u8; 32],
    hw_digest: &[u8; 32],
    manifest: &VaultManifest,
) -> Result<(), VaultError> {
    let json = Zeroizing::new(
        serde_json::to_vec(manifest)
            .map_err(|e| VaultError::crypto(format!("Manifest serialization failed: {e}")))?,
    );
    let aad = build_manifest_aad(manifest_id, hw_digest)?;
    let encrypted = crypto::encrypt_bytes(master_key, &aad, &json)?;
    write_bytes_atomic(vault_dir, manifest_id, &encrypted)
}

fn load_or_reinit_manifest(
    vault_dir: &Path,
    manifest_id: &str,
    master_key: &[u8; 32],
    hw_digest: &[u8; 32],
) -> Result<VaultManifest, VaultError> {
    let manifest_path = vault_dir.join(manifest_id);
    if !manifest_path.is_file() {
        let fresh = VaultManifest::empty();
        save_encrypted_manifest(vault_dir, manifest_id, master_key, hw_digest, &fresh)?;
        return Ok(fresh);
    }

    let encrypted = fs::read(&manifest_path)?;
    let aad = build_manifest_aad(manifest_id, hw_digest)?;
    let decrypted = crypto::decrypt_bytes(master_key, &aad, &encrypted)?;
    serde_json::from_slice(&decrypted)
        .map_err(|e| VaultError::crypto(format!("Manifest verification failed: {e}")))
}

fn silent_auto_destruct_real_vault(
    vault_dir: &Path,
    guard_state: &mut SealedGuardState,
) -> Result<(), VaultError> {
    for blob_id in &guard_state.real_blob_ids {
        let _ = wipe::secure_wipe_file(&vault_dir.join(blob_id));
    }
    let _ = wipe::secure_wipe_file(&vault_dir.join(&guard_state.real_manifest_id));

    // Also wipe any orphaned files in the vault folder that do not belong to the header or decoy space.
    let mut keep_names: HashSet<String> = HashSet::new();
    keep_names.insert(HEADER_BLOB_FILENAME.to_string());
    keep_names.insert(guard_state.decoy_manifest_id.clone());
    for decoy_id in &guard_state.decoy_blob_ids {
        keep_names.insert(decoy_id.clone());
    }

    if let Ok(entries) = fs::read_dir(vault_dir) {
        for entry in entries.flatten() {
            let file_name = entry.file_name().to_string_lossy().into_owned();
            if !keep_names.contains(&file_name) {
                let path = entry.path();
                if path.is_file() {
                    let _ = wipe::secure_wipe_file(&path);
                }
            }
        }
    }

    guard_state.real_blob_ids.clear();
    guard_state.real_manifest_id = Uuid::new_v4().to_string();
    Ok(())
}

fn sanitize_export_filename(original_name: &str, fallback_id: &str) -> String {
    let candidate = Path::new(original_name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .trim();
    let cleaned: String = candidate
        .chars()
        .map(|c| {
            if matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') || c.is_control()
            {
                '_'
            } else {
                c
            }
        })
        .collect();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        format!("{fallback_id}.bin")
    } else {
        cleaned
    }
}

fn unique_dest_path(dest_dir: &Path, filename: &str) -> PathBuf {
    let initial = dest_dir.join(filename);
    if !initial.exists() {
        return initial;
    }

    let path = Path::new(filename);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("exported");
    let ext = path.extension().and_then(|s| s.to_str());

    for counter in 1..10_000 {
        let candidate_name = match ext {
            Some(e) if !e.is_empty() => format!("{stem} ({counter}).{e}"),
            _ => format!("{stem} ({counter})"),
        };
        let candidate = dest_dir.join(candidate_name);
        if !candidate.exists() {
            return candidate;
        }
    }

    dest_dir.join(format!("{}_{}", Uuid::new_v4(), filename))
}

fn detect_mime_type(path: &Path, ext_lower: &str) -> String {
    match ext_lower {
        "png" => return "image/png".to_string(),
        "jpg" | "jpeg" => return "image/jpeg".to_string(),
        "gif" => return "image/gif".to_string(),
        "webp" => return "image/webp".to_string(),
        "bmp" => return "image/bmp".to_string(),
        "svg" => return "image/svg+xml".to_string(),
        "ico" => return "image/x-icon".to_string(),
        "avif" => return "image/avif".to_string(),
        "pdf" => return "application/pdf".to_string(),
        "txt" | "log" | "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "toml" | "ini" | "cfg" => {
            return "text/plain".to_string()
        }
        "md" | "markdown" => return "text/markdown".to_string(),
        "json" => return "application/json".to_string(),
        "yaml" | "yml" => return "text/yaml".to_string(),
        "csv" => return "text/csv".to_string(),
        "html" | "htm" => return "text/html".to_string(),
        "css" => return "text/css".to_string(),
        "xml" => return "application/xml".to_string(),
        "mp3" => return "audio/mpeg".to_string(),
        "wav" => return "audio/wav".to_string(),
        "ogg" => return "audio/ogg".to_string(),
        "flac" => return "audio/flac".to_string(),
        "m4a" => return "audio/mp4".to_string(),
        "aac" => return "audio/aac".to_string(),
        "mp4" => return "video/mp4".to_string(),
        "webm" => return "video/webm".to_string(),
        "mov" => return "video/quicktime".to_string(),
        "mkv" => return "video/x-matroska".to_string(),
        "zip" => return "application/zip".to_string(),
        _ => {}
    }

    if let Ok(mut file) = File::open(path) {
        let mut head = [0u8; 512];
        if let Ok(n) = file.read(&mut head) {
            let slice = &head[..n];
            if slice.starts_with(b"\x89PNG\r\n\x1a\n") {
                return "image/png".to_string();
            }
            if slice.starts_with(&[0xFF, 0xD8, 0xFF]) {
                return "image/jpeg".to_string();
            }
            if slice.starts_with(b"GIF87a") || slice.starts_with(b"GIF89a") {
                return "image/gif".to_string();
            }
            if slice.starts_with(b"%PDF-") {
                return "application/pdf".to_string();
            }
            if slice.len() >= 12 && &slice[0..4] == b"RIFF" && &slice[8..12] == b"WEBP" {
                return "image/webp".to_string();
            }
            if slice.len() >= 12 && &slice[0..4] == b"RIFF" && &slice[8..12] == b"WAVE" {
                return "audio/wav".to_string();
            }
            if slice.starts_with(b"fLaC") {
                return "audio/flac".to_string();
            }
            if slice.starts_with(b"OggS") {
                return "audio/ogg".to_string();
            }
            if !slice.is_empty()
                && !slice.contains(&0)
                && std::str::from_utf8(slice).is_ok()
            {
                return "text/plain".to_string();
            }
        }
    }

    "application/octet-stream".to_string()
}

fn is_text_previewable(mime_type: &str, ext_lower: &str, plaintext: &[u8]) -> bool {
    let mime = mime_type.to_ascii_lowercase();
    if mime == "application/pdf" {
        return false;
    }
    if mime.starts_with("text/")
        || matches!(
            mime.as_str(),
            "application/json" | "application/xml" | "application/javascript"
        )
    {
        return std::str::from_utf8(plaintext).is_ok();
    }
    if matches!(
        ext_lower,
        "txt" | "md" | "markdown" | "json" | "yaml" | "yml" | "toml" | "csv" | "log" | "rs"
            | "ts" | "tsx" | "js" | "jsx" | "py" | "html" | "css" | "xml"
    ) {
        return std::str::from_utf8(plaintext).is_ok();
    }
    false
}

fn generate_deceptive_error(avoid_code: Option<u16>) -> DeceptiveErrorInfo {
    let mut code = DECEPTIVE_ERROR_CODES[OsRng.gen_range(0..DECEPTIVE_ERROR_CODES.len())];
    if let Some(prev) = avoid_code {
        if DECEPTIVE_ERROR_CODES.len() > 1 && code == prev {
            let idx = OsRng.gen_range(0..DECEPTIVE_ERROR_CODES.len());
            code = if DECEPTIVE_ERROR_CODES[idx] == prev {
                DECEPTIVE_ERROR_CODES[(idx + 1) % DECEPTIVE_ERROR_CODES.len()]
            } else {
                DECEPTIVE_ERROR_CODES[idx]
            };
        }
    }

    let (title, subtitle) = deceptive_copy(code);
    DeceptiveErrorInfo {
        code,
        title: title.to_string(),
        subtitle: subtitle.to_string(),
    }
}

fn deceptive_copy(code: u16) -> (&'static str, &'static str) {
    match code {
        400 => (
            "Bad Request",
            "The local telemetry handshake could not be parsed due to malformed request framing.",
        ),
        401 => (
            "Unauthorized",
            "Session token validation failed against the upstream sync endpoint.",
        ),
        403 => (
            "Forbidden",
            "Access to the requested edge configuration node was declined by policy.",
        ),
        404 => (
            "Not Found",
            "The requested resource could not be found on the remote synchronization server.",
        ),
        408 => (
            "Request Timeout",
            "The network socket closed before the upstream handshake completed.",
        ),
        410 => (
            "Resource Gone",
            "This synchronization endpoint has been retired and is no longer available.",
        ),
        418 => (
            "Protocol Rejected",
            "The remote service declined the client request header fingerprint.",
        ),
        421 => (
            "Misdirected Request",
            "The TLS host certificate does not match the resolved edge cluster.",
        ),
        426 => (
            "Upgrade Required",
            "Client protocol revision is below the minimum required transport version.",
        ),
        429 => (
            "Too Many Requests",
            "Rate limit threshold exceeded while polling node availability. Retry later.",
        ),
        451 => (
            "Unavailable For Policy Reasons",
            "Regional transport routing blocked access to the upstream mirror.",
        ),
        500 => (
            "Internal Server Error",
            "The remote cluster encountered an unexpected condition while fulfilling the request.",
        ),
        502 => (
            "Bad Gateway",
            "The edge proxy received an invalid response from the upstream relay.",
        ),
        503 => (
            "Service Unavailable",
            "Upstream synchronization workers are temporarily offline for maintenance.",
        ),
        504 => (
            "Gateway Timeout",
            "Upstream origin node failed to respond within the configured deadline.",
        ),
        507 => (
            "Insufficient Storage",
            "The remote synchronization buffer cannot allocate space for this state snapshot.",
        ),
        508 => (
            "Loop Detected",
            "Upstream proxy forwarding terminated after detecting a routing cycle.",
        ),
        520 => (
            "Web Server Returned an Unknown Error",
            "Origin returned an empty or unexpected response to the edge gateway.",
        ),
        521 => (
            "Web Server Is Down",
            "The origin host refused the TCP connection on port 443.",
        ),
        522 => (
            "Connection Timed Out",
            "TCP handshake with the origin synchronization server timed out.",
        ),
        523 => (
            "Origin Is Unreachable",
            "No route could be established to the upstream origin network prefix.",
        ),
        524 => (
            "A Timeout Occurred",
            "Connection established, but the origin did not transmit a timely HTTP response.",
        ),
        _ => (
            "Connection Error",
            "Unable to establish a secure connection to the remote endpoint.",
        ),
    }
}
