use std::fs::{self, File, OpenOptions};
use std::io::{Seek, SeekFrom, Write};
use std::path::Path;

use rand::rngs::OsRng;
use rand::RngCore;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::models::VaultError;

pub const WIPE_PASSES: u8 = 4;
const WIPE_BUFFER_SIZE: usize = 64 * 1024;

#[cfg(windows)]
fn clear_restrictive_attributes(path: &Path) {
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::{SetFileAttributesW, FILE_ATTRIBUTE_NORMAL};

    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    unsafe {
        let _ = SetFileAttributesW(PCWSTR(wide.as_ptr()), FILE_ATTRIBUTE_NORMAL);
    }
}

#[cfg(not(windows))]
fn clear_restrictive_attributes(_path: &Path) {}

#[cfg(windows)]
fn flush_buffers_native(file: &File) -> Result<(), VaultError> {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::Storage::FileSystem::FlushFileBuffers;

    let handle = HANDLE(file.as_raw_handle());
    unsafe {
        FlushFileBuffers(handle)
            .map_err(|e| VaultError::io(format!("FlushFileBuffers failed: {e}")))?;
    }
    file.sync_all()?;
    Ok(())
}

#[cfg(not(windows))]
fn flush_buffers_native(file: &File) -> Result<(), VaultError> {
    file.sync_all()?;
    Ok(())
}

/// Performs a 4-pass forensic overwrite (CSPRNG -> 0x00 -> 0xFF -> CSPRNG) with
/// native buffer flush after each pass, truncates to 0 bytes, renames to a random UUID,
/// and unlinks the file.
pub fn secure_wipe_file(path: &Path) -> Result<(), VaultError> {
    let meta = match fs::symlink_metadata(path) {
        Ok(m) => m,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(VaultError::io(e.to_string())),
    };

    if meta.file_type().is_symlink() {
        fs::remove_file(path)?;
        return Ok(());
    }
    if !meta.is_file() {
        return Err(VaultError::invalid_input(format!(
            "Target is not a regular file: {}",
            path.display()
        )));
    }

    clear_restrictive_attributes(path);
    if let Ok(mut perms) = fs::metadata(path).map(|m| m.permissions()) {
        if perms.readonly() {
            perms.set_readonly(false);
            let _ = fs::set_permissions(path, perms);
        }
    }

    let file_len = meta.len();
    {
        let mut file = OpenOptions::new().read(true).write(true).open(path)?;
        let mut buf: Zeroizing<Vec<u8>> = Zeroizing::new(vec![0u8; WIPE_BUFFER_SIZE]);

        if file_len > 0 {
            for pass in 0..WIPE_PASSES {
                file.seek(SeekFrom::Start(0))?;
                let mut remaining = file_len;

                while remaining > 0 {
                    let chunk = (remaining as usize).min(WIPE_BUFFER_SIZE);
                    match pass {
                        0 | 3 => OsRng.fill_bytes(&mut buf[..chunk]),
                        1 => buf[..chunk].fill(0x00),
                        2 => buf[..chunk].fill(0xFF),
                        _ => unreachable!(),
                    }
                    file.write_all(&buf[..chunk])?;
                    remaining -= chunk as u64;
                }

                file.flush()?;
                flush_buffers_native(&file)?;
            }
        }

        file.set_len(0)?;
        file.flush()?;
        flush_buffers_native(&file)?;
    }

    let obfuscated_name = Uuid::new_v4().to_string();
    if let Some(parent) = path.parent() {
        let renamed = parent.join(obfuscated_name);
        if fs::rename(path, &renamed).is_ok() {
            fs::remove_file(&renamed)?;
            return Ok(());
        }
    }

    fs::remove_file(path)?;
    Ok(())
}
