use sha2::{Digest, Sha256};
use zeroize::{Zeroize, ZeroizeOnDrop, Zeroizing};

use crate::models::VaultError;

#[derive(Clone, Zeroize, ZeroizeOnDrop)]
pub struct HardwareFingerprint {
    pub digest: [u8; 32],
    #[zeroize(skip)]
    pub preview: String,
}

fn feed_component(hasher: &mut Sha256, tag: &[u8], data: &[u8]) {
    hasher.update(&(tag.len() as u32).to_le_bytes());
    hasher.update(tag);
    hasher.update(&(data.len() as u32).to_le_bytes());
    hasher.update(data);
}

#[cfg(windows)]
mod win_impl {
    use core::ffi::c_void;

    use windows::core::{w, PCWSTR};
    use windows::Win32::Foundation::{CloseHandle, ERROR_SUCCESS, HANDLE, HLOCAL, LocalFree};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };
    use windows::Win32::Security::{GetLengthSid, GetTokenInformation, TokenUser, TOKEN_QUERY, TOKEN_USER};
    use windows::Win32::Storage::FileSystem::GetVolumeInformationW;
    use windows::Win32::System::Registry::{
        RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RRF_SUBKEY_WOW6464KEY,
    };
    use windows::Win32::System::SystemInformation::{
        GetSystemInfo, GlobalMemoryStatusEx, MEMORYSTATUSEX, SYSTEM_INFO,
    };
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    use zeroize::{Zeroize, Zeroizing};

    use crate::models::VaultError;

    struct HandleGuard(HANDLE);
    impl Drop for HandleGuard {
        fn drop(&mut self) {
            if !self.0.is_invalid() {
                unsafe {
                    let _ = CloseHandle(self.0);
                }
            }
        }
    }

    pub fn read_machine_guid() -> Option<Zeroizing<String>> {
        let mut cb_data: u32 = 0;
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                w!(r"SOFTWARE\Microsoft\Cryptography"),
                w!("MachineGuid"),
                RRF_RT_REG_SZ | RRF_SUBKEY_WOW6464KEY,
                None,
                None,
                Some(&mut cb_data as *mut u32),
            )
        };
        if status != ERROR_SUCCESS || cb_data == 0 {
            return None;
        }

        let u16_len = (cb_data as usize + 1) / 2;
        let mut buf: Zeroizing<Vec<u16>> = Zeroizing::new(vec![0u16; u16_len]);
        let status2 = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                w!(r"SOFTWARE\Microsoft\Cryptography"),
                w!("MachineGuid"),
                RRF_RT_REG_SZ | RRF_SUBKEY_WOW6464KEY,
                None,
                Some(buf.as_mut_ptr().cast()),
                Some(&mut cb_data as *mut u32),
            )
        };
        if status2 != ERROR_SUCCESS {
            return None;
        }

        let char_len = (cb_data as usize) / 2;
        let slice = &buf[..char_len.min(buf.len())];
        let trimmed_len = slice.iter().position(|&c| c == 0).unwrap_or(slice.len());
        let guid = String::from_utf16_lossy(&slice[..trimmed_len])
            .trim()
            .to_string();
        if guid.is_empty() {
            None
        } else {
            Some(Zeroizing::new(guid))
        }
    }

    pub fn read_system_volume_serial() -> Option<u32> {
        let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".to_string());
        let root = if drive.ends_with('\\') {
            drive
        } else {
            format!("{drive}\\")
        };
        let wide: Vec<u16> = root.encode_utf16().chain(std::iter::once(0)).collect();
        let mut serial: u32 = 0;
        unsafe {
            GetVolumeInformationW(
                PCWSTR(wide.as_ptr()),
                None,
                Some(&mut serial as *mut u32),
                None,
                None,
                None,
            )
            .ok()?;
        }
        Some(serial)
    }

    pub fn read_cpu_and_memory_metadata() -> Vec<u8> {
        let mut sys_info = SYSTEM_INFO::default();
        unsafe {
            GetSystemInfo(&mut sys_info);
        }

        let mut mem_info = MEMORYSTATUSEX::default();
        mem_info.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        let mem_ok = unsafe { GlobalMemoryStatusEx(&mut mem_info).is_ok() };

        let mut out = Vec::with_capacity(32);
        out.extend_from_slice(&sys_info.dwProcessorType.to_le_bytes());
        out.extend_from_slice(&sys_info.wProcessorLevel.to_le_bytes());
        out.extend_from_slice(&sys_info.wProcessorRevision.to_le_bytes());
        out.extend_from_slice(&sys_info.dwNumberOfProcessors.to_le_bytes());
        out.extend_from_slice(&sys_info.dwPageSize.to_le_bytes());
        if mem_ok {
            out.extend_from_slice(&mem_info.ullTotalPhys.to_le_bytes());
        }
        out
    }

    pub fn read_current_user_sid() -> Option<Zeroizing<Vec<u8>>> {
        let mut token = HANDLE::default();
        unsafe {
            OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token).ok()?;
        }
        let _guard = HandleGuard(token);

        let mut needed: u32 = 0;
        unsafe {
            let _ = GetTokenInformation(token, TokenUser, None, 0, &mut needed);
        }
        if needed == 0 {
            return None;
        }

        let mut buf: Zeroizing<Vec<u8>> = Zeroizing::new(vec![0u8; needed as usize]);
        unsafe {
            GetTokenInformation(
                token,
                TokenUser,
                Some(buf.as_mut_ptr().cast::<c_void>()),
                needed,
                &mut needed,
            )
            .ok()?;
            let token_user = &*(buf.as_ptr() as *const TOKEN_USER);
            if token_user.User.Sid.0.is_null() {
                return None;
            }
            let sid_len = GetLengthSid(token_user.User.Sid) as usize;
            if sid_len == 0 {
                return None;
            }
            let sid_slice = std::slice::from_raw_parts(token_user.User.Sid.0 as *const u8, sid_len);
            Some(Zeroizing::new(sid_slice.to_vec()))
        }
    }

    pub fn dpapi_seal(plaintext: &[u8], entropy: &[u8]) -> Result<Vec<u8>, VaultError> {
        let cb_in = u32::try_from(plaintext.len())
            .map_err(|_| VaultError::hardware("DPAPI plaintext exceeds 32-bit length"))?;
        let cb_ent = u32::try_from(entropy.len())
            .map_err(|_| VaultError::hardware("DPAPI entropy exceeds 32-bit length"))?;

        let data_in = CRYPT_INTEGER_BLOB {
            cbData: cb_in,
            pbData: plaintext.as_ptr() as *mut u8,
        };
        let entropy_blob = CRYPT_INTEGER_BLOB {
            cbData: cb_ent,
            pbData: entropy.as_ptr() as *mut u8,
        };
        let mut data_out = CRYPT_INTEGER_BLOB::default();

        unsafe {
            CryptProtectData(
                &data_in,
                PCWSTR::null(),
                Some(&entropy_blob as *const CRYPT_INTEGER_BLOB),
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut data_out,
            )
            .map_err(|e| VaultError::hardware(format!("Windows DPAPI seal failed: {e}")))?;

            if data_out.pbData.is_null() {
                return Err(VaultError::hardware(
                    "Windows DPAPI returned an empty output buffer.",
                ));
            }
            let out_slice =
                std::slice::from_raw_parts(data_out.pbData, data_out.cbData as usize);
            let sealed = out_slice.to_vec();
            let _ = LocalFree(HLOCAL(data_out.pbData.cast()));
            Ok(sealed)
        }
    }

    pub fn dpapi_unseal(
        ciphertext: &[u8],
        entropy: &[u8],
    ) -> Result<Zeroizing<Vec<u8>>, VaultError> {
        let cb_in = u32::try_from(ciphertext.len())
            .map_err(|_| VaultError::hardware("DPAPI ciphertext exceeds 32-bit length"))?;
        let cb_ent = u32::try_from(entropy.len())
            .map_err(|_| VaultError::hardware("DPAPI entropy exceeds 32-bit length"))?;

        let data_in = CRYPT_INTEGER_BLOB {
            cbData: cb_in,
            pbData: ciphertext.as_ptr() as *mut u8,
        };
        let entropy_blob = CRYPT_INTEGER_BLOB {
            cbData: cb_ent,
            pbData: entropy.as_ptr() as *mut u8,
        };
        let mut data_out = CRYPT_INTEGER_BLOB::default();

        unsafe {
            CryptUnprotectData(
                &data_in,
                None,
                Some(&entropy_blob as *const CRYPT_INTEGER_BLOB),
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut data_out,
            )
            .map_err(|_| {
                VaultError::hardware(
                    "Hardware/DPAPI verification failed: vault cannot be decrypted on this machine or user.",
                )
            })?;

            if data_out.pbData.is_null() {
                return Err(VaultError::hardware(
                    "Windows DPAPI returned a null plaintext buffer.",
                ));
            }
            let out_mut =
                std::slice::from_raw_parts_mut(data_out.pbData, data_out.cbData as usize);
            let plain = Zeroizing::new(out_mut.to_vec());
            out_mut.zeroize();
            let _ = LocalFree(HLOCAL(data_out.pbData.cast()));
            Ok(plain)
        }
    }
}

#[cfg(windows)]
pub fn collect_hardware_fingerprint() -> Result<HardwareFingerprint, VaultError> {
    let machine_guid = win_impl::read_machine_guid();
    let volume_serial = win_impl::read_system_volume_serial();
    let user_sid = win_impl::read_current_user_sid();
    let cpu_mem = win_impl::read_cpu_and_memory_metadata();

    if machine_guid.is_none() && user_sid.is_none() && volume_serial.is_none() {
        return Err(VaultError::hardware(
            "Unable to query Windows hardware binding identifiers.",
        ));
    }

    let mut hasher = Sha256::new();
    hasher.update(b"heavenly-seal-hw-bind-v1");

    if let Some(ref guid) = machine_guid {
        feed_component(&mut hasher, b"machine_guid", guid.as_bytes());
    }
    if let Some(serial) = volume_serial {
        feed_component(&mut hasher, b"volume_serial", &serial.to_le_bytes());
    }
    if let Some(ref sid) = user_sid {
        feed_component(&mut hasher, b"user_sid", sid.as_slice());
    }
    feed_component(&mut hasher, b"cpu_mem", &cpu_mem);

    if let Ok(computer_name) = std::env::var("COMPUTERNAME") {
        feed_component(&mut hasher, b"computer_name", computer_name.as_bytes());
    }
    if let Ok(proc_id) = std::env::var("PROCESSOR_IDENTIFIER") {
        feed_component(&mut hasher, b"processor_id", proc_id.as_bytes());
    }

    let digest_out = hasher.finalize();
    let mut digest = [0u8; 32];
    digest.copy_from_slice(&digest_out);

    let mut preview_hasher = Sha256::new();
    preview_hasher.update(b"heavenly-seal-hw-preview-v1");
    preview_hasher.update(digest);
    let p = preview_hasher.finalize();
    let preview = format!(
        "HW-{:02X}{:02X}-{:02X}{:02X}-{:02X}{:02X}",
        p[0], p[1], p[2], p[3], p[4], p[5]
    );

    Ok(HardwareFingerprint { digest, preview })
}

#[cfg(not(windows))]
pub fn collect_hardware_fingerprint() -> Result<HardwareFingerprint, VaultError> {
    let mut hasher = Sha256::new();
    hasher.update(b"heavenly-seal-nonwin-fallback-v1");
    let host = std::env::var("HOSTNAME").unwrap_or_else(|_| "unknown-host".to_string());
    let user = std::env::var("USER").unwrap_or_else(|_| "unknown-user".to_string());
    feed_component(&mut hasher, b"host", host.as_bytes());
    feed_component(&mut hasher, b"user", user.as_bytes());

    let digest_out = hasher.finalize();
    let mut digest = [0u8; 32];
    digest.copy_from_slice(&digest_out);

    let mut preview_hasher = Sha256::new();
    preview_hasher.update(b"heavenly-seal-hw-preview-v1");
    preview_hasher.update(digest);
    let p = preview_hasher.finalize();
    let preview = format!(
        "HW-{:02X}{:02X}-{:02X}{:02X}-{:02X}{:02X}",
        p[0], p[1], p[2], p[3], p[4], p[5]
    );

    Ok(HardwareFingerprint { digest, preview })
}

#[cfg(windows)]
pub fn dpapi_seal(plaintext: &[u8], entropy: &[u8]) -> Result<Vec<u8>, VaultError> {
    win_impl::dpapi_seal(plaintext, entropy)
}

#[cfg(windows)]
pub fn dpapi_unseal(ciphertext: &[u8], entropy: &[u8]) -> Result<Zeroizing<Vec<u8>>, VaultError> {
    win_impl::dpapi_unseal(ciphertext, entropy)
}

#[cfg(not(windows))]
pub fn dpapi_seal(plaintext: &[u8], entropy: &[u8]) -> Result<Vec<u8>, VaultError> {
    let mut key_hasher = Sha256::new();
    key_hasher.update(b"heavenly-seal-nonwin-dpapi-v1");
    key_hasher.update(entropy);
    let mut key = Zeroizing::new([0u8; 32]);
    key.copy_from_slice(&key_hasher.finalize());
    crate::core::crypto::encrypt_bytes(&key, b"nonwin-seal", plaintext)
}

#[cfg(not(windows))]
pub fn dpapi_unseal(ciphertext: &[u8], entropy: &[u8]) -> Result<Zeroizing<Vec<u8>>, VaultError> {
    let mut key_hasher = Sha256::new();
    key_hasher.update(b"heavenly-seal-nonwin-dpapi-v1");
    key_hasher.update(entropy);
    let mut key = Zeroizing::new([0u8; 32]);
    key.copy_from_slice(&key_hasher.finalize());
    crate::core::crypto::decrypt_bytes(&key, b"nonwin-seal", ciphertext)
}
