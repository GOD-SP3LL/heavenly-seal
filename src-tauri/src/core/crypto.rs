use std::fs::File;
use std::io::{BufReader, Read, Write};
use std::ops::Deref;
use std::path::Path;

use aes_gcm::aead::{Aead, AeadInPlace, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use argon2::{Algorithm, Argon2, Params, Version};
use hmac::{Hmac, Mac};
use rand::rngs::OsRng;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;
use zeroize::{Zeroize, Zeroizing};

use crate::core::win_protect;
use crate::models::VaultError;

/// Every encrypted vault blob is padded to an exact multiple of 64 KiB on disk
/// so original plaintext sizes cannot be inferred from filesystem metadata.
pub const BLOB_PADDING_BLOCK_SIZE: usize = 64 * 1024;
pub const GCM_TAG_SIZE: usize = 16;
pub const GCM_NONCE_SIZE: usize = 12;
/// 8 x 64 KiB minus the 16-byte GCM tag => every full encrypted chunk is exact 512 KiB (8 x 64 KiB).
pub const STREAM_CHUNK_SIZE: usize = 8 * BLOB_PADDING_BLOCK_SIZE - GCM_TAG_SIZE;

pub const DEFAULT_ARGON2_M_COST: u32 = 65_536;
pub const DEFAULT_ARGON2_T_COST: u32 = 3;
pub const DEFAULT_ARGON2_P_COST: u32 = 1;

type HmacSha256 = Hmac<Sha256>;

/// 256-bit key stored on its own dedicated 4 KiB heap page pinned in physical RAM via
/// Win32 `VirtualLock` and scrubbed + `VirtualUnlock`ed on drop so secrets never hit pagefile.sys.
pub struct PinnedKey {
    page: Box<[u8; 4096]>,
    locked: bool,
}

impl PinnedKey {
    pub fn from_bytes(mut raw: [u8; 32]) -> Self {
        let mut page = Box::new([0u8; 4096]);
        page[..32].copy_from_slice(&raw);
        raw.zeroize();
        let locked = win_protect::lock_memory_page(page.as_ptr().cast(), page.len());
        Self { page, locked }
    }

    pub fn from_zeroizing(mut z: Zeroizing<[u8; 32]>) -> Self {
        let out = Self::from_bytes(*z);
        z.zeroize();
        out
    }

    pub fn is_page_locked(&self) -> bool {
        self.locked
    }
}

impl Deref for PinnedKey {
    type Target = [u8; 32];

    fn deref(&self) -> &Self::Target {
        (&self.page[..32])
            .try_into()
            .expect("PinnedKey slice is always 32 bytes")
    }
}

impl Zeroize for PinnedKey {
    fn zeroize(&mut self) {
        self.page.as_mut().zeroize();
    }
}

impl Drop for PinnedKey {
    fn drop(&mut self) {
        self.page.as_mut().zeroize();
        if self.locked {
            win_protect::unlock_memory_page(self.page.as_ptr().cast(), self.page.len());
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct KdfParams {
    pub m_cost_kib: u32,
    pub t_cost: u32,
    pub p_cost: u32,
}

impl KdfParams {
    pub const fn strong() -> Self {
        Self {
            m_cost_kib: DEFAULT_ARGON2_M_COST,
            t_cost: DEFAULT_ARGON2_T_COST,
            p_cost: DEFAULT_ARGON2_P_COST,
        }
    }

    #[cfg(test)]
    pub const fn test_fast() -> Self {
        Self {
            m_cost_kib: 4_096,
            t_cost: 1,
            p_cost: 1,
        }
    }
}

pub struct StreamEncryptSummary {
    pub size_bytes: u64,
    pub sha256_prefix: String,
}

pub fn random_bytes<const N: usize>() -> Zeroizing<[u8; N]> {
    let mut buf = Zeroizing::new([0u8; N]);
    OsRng.fill_bytes(&mut *buf);
    buf
}

pub fn hmac_sha256(key: &[u8], parts: &[&[u8]]) -> Result<Zeroizing<[u8; 32]>, VaultError> {
    let mut mac = <HmacSha256 as Mac>::new_from_slice(key)
        .map_err(|e| VaultError::crypto(format!("HMAC initialization failed: {e}")))?;
    for part in parts {
        mac.update(&(part.len() as u64).to_le_bytes());
        mac.update(part);
    }
    let tag = mac.finalize().into_bytes();
    let mut out = Zeroizing::new([0u8; 32]);
    out.copy_from_slice(&tag);
    Ok(out)
}

pub fn constant_time_str_eq(a: &str, b: &str) -> bool {
    let nonce = random_bytes::<32>();
    let Ok(tag_a) = hmac_sha256(&*nonce, &[a.as_bytes()]) else {
        return false;
    };
    let Ok(tag_b) = hmac_sha256(&*nonce, &[b.as_bytes()]) else {
        return false;
    };
    bool::from(tag_a.as_slice().ct_eq(tag_b.as_slice()))
}

/// Derives a hardware-bound 256-bit key-encryption key using Argon2id with random 32-byte salt
/// and Windows hardware fingerprint mixed into both input keying material and salt.
pub fn derive_kek(
    password: &str,
    salt: &[u8; 32],
    hw_digest: &[u8; 32],
    params: KdfParams,
) -> Result<PinnedKey, VaultError> {
    let ikm = hmac_sha256(hw_digest, &[b"heavenly-seal-ikm-v1", password.as_bytes()])?;

    let mut salt_hasher = Sha256::new();
    salt_hasher.update(b"heavenly-seal-salt-v1");
    salt_hasher.update(salt);
    salt_hasher.update(hw_digest);
    let effective_salt = salt_hasher.finalize();

    let argon_params = Params::new(params.m_cost_kib, params.t_cost, params.p_cost, Some(32))
        .map_err(|e| VaultError::crypto(format!("Invalid Argon2id parameters: {e}")))?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, argon_params);

    let mut kek = Zeroizing::new([0u8; 32]);
    argon2
        .hash_password_into(&*ikm, &effective_salt, &mut *kek)
        .map_err(|e| VaultError::crypto(format!("Argon2id derivation failed: {e}")))?;

    Ok(PinnedKey::from_zeroizing(kek))
}

/// Derives a portable hardware-independent 256-bit key for `.hseal` recovery backups.
pub fn derive_portable_key(
    passphrase: &str,
    salt: &[u8; 32],
    params: KdfParams,
) -> Result<PinnedKey, VaultError> {
    let mut salt_hasher = Sha256::new();
    salt_hasher.update(b"heavenly-seal-portable-salt-v1");
    salt_hasher.update(salt);
    let effective_salt = salt_hasher.finalize();

    let argon_params = Params::new(params.m_cost_kib, params.t_cost, params.p_cost, Some(32))
        .map_err(|e| VaultError::crypto(format!("Invalid Argon2id parameters: {e}")))?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, argon_params);

    let mut key = Zeroizing::new([0u8; 32]);
    argon2
        .hash_password_into(passphrase.as_bytes(), &effective_salt, &mut *key)
        .map_err(|e| VaultError::crypto(format!("Argon2id derivation failed: {e}")))?;

    Ok(PinnedKey::from_zeroizing(key))
}

pub fn encrypt_bytes(
    key: &[u8; 32],
    aad: &[u8],
    plaintext: &[u8],
) -> Result<Vec<u8>, VaultError> {
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| VaultError::crypto(format!("Invalid AES-256-GCM key: {e}")))?;
    let nonce_bytes = random_bytes::<GCM_NONCE_SIZE>();
    let nonce = Nonce::from_slice(&*nonce_bytes);

    let ciphertext = cipher
        .encrypt(
            nonce,
            Payload {
                msg: plaintext,
                aad,
            },
        )
        .map_err(|_| VaultError::crypto("AES-256-GCM encryption failed"))?;

    let mut out = Vec::with_capacity(GCM_NONCE_SIZE + ciphertext.len());
    out.extend_from_slice(&*nonce_bytes);
    out.extend_from_slice(&ciphertext);
    Ok(out)
}

pub fn decrypt_bytes(
    key: &[u8; 32],
    aad: &[u8],
    blob: &[u8],
) -> Result<Zeroizing<Vec<u8>>, VaultError> {
    if blob.len() < GCM_NONCE_SIZE + GCM_TAG_SIZE {
        return Err(VaultError::crypto(
            "Sealed payload is shorter than minimum authenticated ciphertext.",
        ));
    }
    let cipher = Aes256Gcm::new_from_slice(key)
        .map_err(|e| VaultError::crypto(format!("Invalid AES-256-GCM key: {e}")))?;
    let (nonce_bytes, ct) = blob.split_at(GCM_NONCE_SIZE);
    let nonce = Nonce::from_slice(nonce_bytes);

    let plaintext = cipher
        .decrypt(nonce, Payload { msg: ct, aad })
        .map_err(|_| VaultError::crypto("Authentication tag verification failed."))?;

    Ok(Zeroizing::new(plaintext))
}

fn derive_blob_nonce_prefix(file_key: &[u8; 32], file_id: &[u8; 16]) -> Result<[u8; 4], VaultError> {
    let tag = hmac_sha256(file_key, &[b"HS-BLOB-NONCE-V2", file_id])?;
    let mut prefix = [0u8; 4];
    prefix.copy_from_slice(&tag[..4]);
    Ok(prefix)
}

fn build_chunk_nonce(prefix: &[u8; 4], chunk_index: u64) -> [u8; GCM_NONCE_SIZE] {
    let mut nonce = [0u8; GCM_NONCE_SIZE];
    nonce[..4].copy_from_slice(prefix);
    nonce[4..].copy_from_slice(&chunk_index.to_le_bytes());
    nonce
}

fn build_chunk_aad(file_id: &[u8; 16], chunk_index: u64, is_final: bool) -> [u8; 25] {
    let mut aad = [0u8; 25];
    aad[..16].copy_from_slice(file_id);
    aad[16..24].copy_from_slice(&chunk_index.to_le_bytes());
    aad[24] = if is_final { 1 } else { 0 };
    aad
}

fn unpad_iso7816_4(buf: &mut Vec<u8>) -> Result<(), VaultError> {
    let marker_pos = buf
        .iter()
        .rposition(|&b| b != 0)
        .ok_or_else(|| VaultError::crypto("Malformed blob padding: missing sentinel."))?;
    if buf[marker_pos] != 0x80 {
        return Err(VaultError::crypto("Malformed blob padding: invalid marker."));
    }
    buf[marker_pos..].zeroize();
    buf.truncate(marker_pos);
    Ok(())
}

/// Streams plaintext from `reader` into 64 KiB block-padded chunked AES-256-GCM ciphertext.
/// Total output size is ALWAYS an exact multiple of 65,536 bytes (`BLOB_PADDING_BLOCK_SIZE`)
/// with zero unencrypted header bytes on disk.
pub fn encrypt_stream<R: Read, W: Write>(
    reader: &mut R,
    writer: &mut W,
    file_key: &[u8; 32],
    file_id: &[u8; 16],
) -> Result<StreamEncryptSummary, VaultError> {
    let cipher = Aes256Gcm::new_from_slice(file_key)
        .map_err(|e| VaultError::crypto(format!("Invalid AES-256-GCM file key: {e}")))?;

    let nonce_prefix = derive_blob_nonce_prefix(file_key, file_id)?;

    let mut hasher = Sha256::new();
    let mut total_size: u64 = 0;
    let mut chunk_index: u64 = 0;
    let mut buf: Zeroizing<Vec<u8>> =
        Zeroizing::new(Vec::with_capacity(STREAM_CHUNK_SIZE + GCM_TAG_SIZE));
    let mut carry: Option<u8> = None;

    loop {
        buf.clear();
        if let Some(first_byte) = carry.take() {
            buf.push(first_byte);
        }

        while buf.len() < STREAM_CHUNK_SIZE {
            let start = buf.len();
            buf.resize(STREAM_CHUNK_SIZE, 0);
            match reader.read(&mut buf[start..]) {
                Ok(0) => {
                    buf.truncate(start);
                    break;
                }
                Ok(n) => {
                    buf.truncate(start + n);
                }
                Err(e) if e.kind() == std::io::ErrorKind::Interrupted => {
                    buf.truncate(start);
                }
                Err(e) => {
                    buf.as_mut_slice().zeroize();
                    return Err(VaultError::io(e.to_string()));
                }
            }
        }

        let is_eof = if buf.len() < STREAM_CHUNK_SIZE {
            true
        } else {
            let mut peek = [0u8; 1];
            loop {
                match reader.read(&mut peek) {
                    Ok(0) => break true,
                    Ok(_) => {
                        carry = Some(peek[0]);
                        peek.zeroize();
                        break false;
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                    Err(e) => {
                        buf.as_mut_slice().zeroize();
                        return Err(VaultError::io(e.to_string()));
                    }
                }
            }
        };

        total_size = total_size
            .checked_add(buf.len() as u64)
            .ok_or_else(|| VaultError::crypto("File size exceeds 64-bit limit"))?;
        hasher.update(&*buf);

        if buf.len() < STREAM_CHUNK_SIZE {
            // Final chunk fits within `STREAM_CHUNK_SIZE` after ISO/IEC 7816-4 padding to 64 KiB boundary.
            buf.push(0x80u8);
            let min_ct = buf.len() + GCM_TAG_SIZE;
            let target_ct =
                ((min_ct - 1) / BLOB_PADDING_BLOCK_SIZE + 1) * BLOB_PADDING_BLOCK_SIZE;
            buf.resize(target_ct - GCM_TAG_SIZE, 0x00);

            let nonce_bytes = build_chunk_nonce(&nonce_prefix, chunk_index);
            let aad = build_chunk_aad(file_id, chunk_index, true);
            if cipher
                .encrypt_in_place(Nonce::from_slice(&nonce_bytes), &aad, &mut *buf)
                .is_err()
            {
                buf.as_mut_slice().zeroize();
                return Err(VaultError::crypto("AES-256-GCM final chunk encryption failed"));
            }

            if let Err(e) = writer.write_all(&*buf) {
                buf.as_mut_slice().zeroize();
                return Err(VaultError::io(e.to_string()));
            }
            buf.as_mut_slice().zeroize();
            break;
        }

        // Full 524,272-byte chunk (`is_final = false`) produces exact 8 x 64 KiB = 524,288 bytes ciphertext.
        let nonce_bytes = build_chunk_nonce(&nonce_prefix, chunk_index);
        let aad = build_chunk_aad(file_id, chunk_index, false);
        if cipher
            .encrypt_in_place(Nonce::from_slice(&nonce_bytes), &aad, &mut *buf)
            .is_err()
        {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::crypto("AES-256-GCM chunk encryption failed"));
        }

        if let Err(e) = writer.write_all(&*buf) {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::io(e.to_string()));
        }
        buf.as_mut_slice().zeroize();

        chunk_index = chunk_index
            .checked_add(1)
            .ok_or_else(|| VaultError::crypto("Chunk index overflow"))?;

        if is_eof {
            // Emit one final 64 KiB padding-only authenticated chunk (`is_final = true`).
            buf.clear();
            buf.push(0x80u8);
            buf.resize(BLOB_PADDING_BLOCK_SIZE - GCM_TAG_SIZE, 0x00);

            let final_nonce = build_chunk_nonce(&nonce_prefix, chunk_index);
            let final_aad = build_chunk_aad(file_id, chunk_index, true);
            if cipher
                .encrypt_in_place(Nonce::from_slice(&final_nonce), &final_aad, &mut *buf)
                .is_err()
            {
                buf.as_mut_slice().zeroize();
                return Err(VaultError::crypto("AES-256-GCM final padding encryption failed"));
            }

            if let Err(e) = writer.write_all(&*buf) {
                buf.as_mut_slice().zeroize();
                return Err(VaultError::io(e.to_string()));
            }
            buf.as_mut_slice().zeroize();
            break;
        }
    }

    writer.flush()?;
    let digest = hasher.finalize();
    let sha256_prefix = hex::encode(&digest[..6]);

    Ok(StreamEncryptSummary {
        size_bytes: total_size,
        sha256_prefix,
    })
}

/// Decrypts a 64 KiB block-padded chunked AES-256-GCM blob from `reader` into `writer`.
pub fn decrypt_stream<R: Read, W: Write>(
    reader: &mut R,
    total_blob_len: u64,
    writer: &mut W,
    file_key: &[u8; 32],
    file_id: &[u8; 16],
) -> Result<u64, VaultError> {
    let block_u64 = BLOB_PADDING_BLOCK_SIZE as u64;
    if total_blob_len < block_u64 || total_blob_len % block_u64 != 0 {
        return Err(VaultError::crypto(
            "Sealed blob is corrupt or not aligned to 64 KiB padding boundary.",
        ));
    }

    let cipher = Aes256Gcm::new_from_slice(file_key)
        .map_err(|e| VaultError::crypto(format!("Invalid AES-256-GCM file key: {e}")))?;
    let nonce_prefix = derive_blob_nonce_prefix(file_key, file_id)?;

    let enc_chunk_max = (STREAM_CHUNK_SIZE + GCM_TAG_SIZE) as u64;
    let total_chunks = (total_blob_len - 1) / enc_chunk_max + 1;

    let mut buf: Zeroizing<Vec<u8>> =
        Zeroizing::new(Vec::with_capacity(STREAM_CHUNK_SIZE + GCM_TAG_SIZE));
    let mut total_written: u64 = 0;

    for chunk_index in 0..total_chunks {
        let is_final = chunk_index + 1 == total_chunks;
        let expected_len = if is_final {
            ((total_blob_len - 1) % enc_chunk_max + 1) as usize
        } else {
            enc_chunk_max as usize
        };

        if expected_len < BLOB_PADDING_BLOCK_SIZE || expected_len % BLOB_PADDING_BLOCK_SIZE != 0 {
            return Err(VaultError::crypto(
                "Sealed blob contains malformed padded chunk size.",
            ));
        }

        buf.resize(expected_len, 0);
        reader.read_exact(&mut buf[..expected_len])?;

        let nonce_bytes = build_chunk_nonce(&nonce_prefix, chunk_index);
        let aad = build_chunk_aad(file_id, chunk_index, is_final);
        if cipher
            .decrypt_in_place(Nonce::from_slice(&nonce_bytes), &aad, &mut *buf)
            .is_err()
        {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::crypto(
                "Integrity verification failed: sealed blob is tampered or hardware-mismatched.",
            ));
        }

        if is_final {
            if let Err(e) = unpad_iso7816_4(&mut buf) {
                buf.as_mut_slice().zeroize();
                return Err(e);
            }
        }

        writer.write_all(&*buf)?;
        total_written = total_written
            .checked_add(buf.len() as u64)
            .ok_or_else(|| VaultError::crypto("Decrypted size overflow"))?;

        buf.as_mut_slice().zeroize();
        buf.clear();
    }

    let mut trailing = [0u8; 1];
    if reader.read(&mut trailing)? != 0 {
        return Err(VaultError::crypto(
            "Sealed blob contains unexpected trailing data.",
        ));
    }

    writer.flush()?;
    Ok(total_written)
}

/// Streams a sealed blob from one `(key, id)` directly to another `(key, id)` chunk-by-chunk
/// using constant ~512 KiB RAM without ever touching `%TEMP%` or changing 64 KiB block alignment.
pub fn reencrypt_stream<R: Read, W: Write>(
    reader: &mut R,
    total_blob_len: u64,
    src_key: &[u8; 32],
    src_id: &[u8; 16],
    writer: &mut W,
    dst_key: &[u8; 32],
    dst_id: &[u8; 16],
) -> Result<(), VaultError> {
    let block_u64 = BLOB_PADDING_BLOCK_SIZE as u64;
    if total_blob_len < block_u64 || total_blob_len % block_u64 != 0 {
        return Err(VaultError::crypto(
            "Sealed blob is corrupt or not aligned to 64 KiB padding boundary.",
        ));
    }

    let src_cipher = Aes256Gcm::new_from_slice(src_key)
        .map_err(|e| VaultError::crypto(format!("Invalid source key: {e}")))?;
    let dst_cipher = Aes256Gcm::new_from_slice(dst_key)
        .map_err(|e| VaultError::crypto(format!("Invalid destination key: {e}")))?;

    let src_prefix = derive_blob_nonce_prefix(src_key, src_id)?;
    let dst_prefix = derive_blob_nonce_prefix(dst_key, dst_id)?;

    let enc_chunk_max = (STREAM_CHUNK_SIZE + GCM_TAG_SIZE) as u64;
    let total_chunks = (total_blob_len - 1) / enc_chunk_max + 1;

    let mut buf: Zeroizing<Vec<u8>> =
        Zeroizing::new(Vec::with_capacity(STREAM_CHUNK_SIZE + GCM_TAG_SIZE));

    for chunk_index in 0..total_chunks {
        let is_final = chunk_index + 1 == total_chunks;
        let expected_len = if is_final {
            ((total_blob_len - 1) % enc_chunk_max + 1) as usize
        } else {
            enc_chunk_max as usize
        };

        buf.resize(expected_len, 0);
        reader.read_exact(&mut buf[..expected_len])?;

        let src_nonce = build_chunk_nonce(&src_prefix, chunk_index);
        let src_aad = build_chunk_aad(src_id, chunk_index, is_final);
        if src_cipher
            .decrypt_in_place(Nonce::from_slice(&src_nonce), &src_aad, &mut *buf)
            .is_err()
        {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::crypto(
                "Source blob authentication failed during re-encryption.",
            ));
        }

        let dst_nonce = build_chunk_nonce(&dst_prefix, chunk_index);
        let dst_aad = build_chunk_aad(dst_id, chunk_index, is_final);
        if dst_cipher
            .encrypt_in_place(Nonce::from_slice(&dst_nonce), &dst_aad, &mut *buf)
            .is_err()
        {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::crypto("Destination blob encryption failed."));
        }

        if let Err(e) = writer.write_all(&*buf) {
            buf.as_mut_slice().zeroize();
            return Err(VaultError::io(e.to_string()));
        }
        buf.as_mut_slice().zeroize();
        buf.clear();
    }

    writer.flush()?;
    Ok(())
}

/// Decrypts a sealed blob strictly in memory (never touches disk or %TEMP%).
pub fn decrypt_blob_to_memory(
    blob_path: &Path,
    file_key: &[u8; 32],
    file_id: &[u8; 16],
    max_plaintext_bytes: u64,
) -> Result<Zeroizing<Vec<u8>>, VaultError> {
    let file = File::open(blob_path)?;
    let blob_len = file.metadata()?.len();

    let max_chunks = (max_plaintext_bytes / STREAM_CHUNK_SIZE as u64) + 2;
    let max_unaligned = max_plaintext_bytes + max_chunks.saturating_mul(GCM_TAG_SIZE as u64);
    let max_blob_len =
        ((max_unaligned / BLOB_PADDING_BLOCK_SIZE as u64) + 2) * BLOB_PADDING_BLOCK_SIZE as u64;
    if blob_len > max_blob_len {
        return Err(VaultError::invalid_input(
            "File exceeds the in-memory preview limit. Use Export to decrypt it to disk.",
        ));
    }

    let mut out = Zeroizing::new(Vec::with_capacity(blob_len.min(max_plaintext_bytes) as usize));
    let mut reader = BufReader::new(file);
    decrypt_stream(&mut reader, blob_len, &mut *out, file_key, file_id)?;
    Ok(out)
}
