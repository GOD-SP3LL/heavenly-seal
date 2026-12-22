use core::ffi::c_void;
use std::fs;
use std::path::{Path, PathBuf};

use crate::core::wipe;
use crate::models::VaultError;

pub fn resolve_local_app_data() -> Result<PathBuf, VaultError> {
    if let Some(dir) = std::env::var_os("LOCALAPPDATA") {
        if !dir.is_empty() {
            return Ok(PathBuf::from(dir));
        }
    }
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        if !profile.is_empty() {
            return Ok(PathBuf::from(profile).join("AppData").join("Local"));
        }
    }
    Err(VaultError::io(
        "Unable to resolve Windows LOCALAPPDATA directory.",
    ))
}

pub fn default_cache_parent() -> Result<PathBuf, VaultError> {
    Ok(resolve_local_app_data()?
        .join("Microsoft")
        .join("CLR_v4.0_Cache"))
}

pub fn default_vault_root() -> Result<PathBuf, VaultError> {
    Ok(default_cache_parent()?.join("NativeCache_v4.0"))
}

pub fn custom_vault_pointer_path() -> Result<PathBuf, VaultError> {
    Ok(default_cache_parent()?.join("clr_cache_idx.bin"))
}

#[cfg(windows)]
mod win_impl {
    use core::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;
    use std::path::Path;

    use windows::core::{w, PCWSTR, PWSTR};
    use windows::Win32::Foundation::{
        CloseHandle, ERROR_SUCCESS, GENERIC_ALL, HANDLE, HLOCAL, HWND, LocalFree,
    };
    use windows::Win32::Security::Authorization::{
        SetEntriesInAclW, SetNamedSecurityInfoW, EXPLICIT_ACCESS_W, NO_MULTIPLE_TRUSTEE,
        SET_ACCESS, SE_FILE_OBJECT, TRUSTEE_IS_SID, TRUSTEE_IS_USER, TRUSTEE_W,
    };
    use windows::Win32::Security::{
        ACL, CONTAINER_INHERIT_ACE, DACL_SECURITY_INFORMATION, GetTokenInformation,
        OBJECT_INHERIT_ACE, PROTECTED_DACL_SECURITY_INFORMATION, TOKEN_QUERY, TOKEN_USER,
        TokenUser,
    };
    use windows::Win32::Storage::FileSystem::{
        SetFileAttributesW, FILE_ATTRIBUTE_HIDDEN, FILE_ATTRIBUTE_NORMAL,
        FILE_ATTRIBUTE_NOT_CONTENT_INDEXED, FILE_ATTRIBUTE_SYSTEM,
    };
    use windows::Win32::System::Memory::{VirtualLock, VirtualUnlock};
    use windows::Win32::System::Registry::{
        RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD, RRF_SUBKEY_WOW6464KEY,
    };
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    use windows::Win32::UI::Shell::SHAddToRecentDocs;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_MONITOR,
    };
    use zeroize::Zeroizing;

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

    fn to_wide_null(path: &Path) -> Vec<u16> {
        path.as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    pub fn apply_capture_protection(hwnd_raw: isize) -> bool {
        if hwnd_raw == 0 {
            return false;
        }
        let hwnd = HWND(hwnd_raw as *mut c_void);
        unsafe {
            if SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE).is_ok() {
                return true;
            }
            SetWindowDisplayAffinity(hwnd, WDA_MONITOR).is_ok()
        }
    }

    pub fn lock_memory_page(ptr: *const c_void, len: usize) -> bool {
        if ptr.is_null() || len == 0 {
            return false;
        }
        unsafe { VirtualLock(ptr, len).is_ok() }
    }

    pub fn unlock_memory_page(ptr: *const c_void, len: usize) {
        if ptr.is_null() || len == 0 {
            return;
        }
        unsafe {
            let _ = VirtualUnlock(ptr, len);
        }
    }

    pub fn is_bitlocker_enabled() -> bool {
        let mut status_val: u32 = 0;
        let mut cb_data: u32 = std::mem::size_of::<u32>() as u32;
        let flags = RRF_RT_REG_DWORD | RRF_SUBKEY_WOW6464KEY;

        let res1 = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                w!(r"SYSTEM\CurrentControlSet\Control\BitLockerStatus"),
                w!("BootStatus"),
                flags,
                None,
                Some(&mut status_val as *mut u32 as *mut c_void),
                Some(&mut cb_data as *mut u32),
            )
        };
        if res1 == ERROR_SUCCESS && status_val != 0 {
            return true;
        }

        let mut curr_val: u32 = 0;
        let mut cb_curr: u32 = std::mem::size_of::<u32>() as u32;
        let res2 = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                w!(r"SYSTEM\CurrentControlSet\Control\BitLockerStatus"),
                w!("CurrentStatus"),
                flags,
                None,
                Some(&mut curr_val as *mut u32 as *mut c_void),
                Some(&mut cb_curr as *mut u32),
            )
        };
        res2 == ERROR_SUCCESS && curr_val != 0
    }

    pub fn clear_shell_recent_docs() {
        unsafe {
            SHAddToRecentDocs(0, None);
        }
    }

    pub fn set_stealth_attributes(path: &Path) -> Result<(), VaultError> {
        let wide = to_wide_null(path);
        let attrs =
            FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM | FILE_ATTRIBUTE_NOT_CONTENT_INDEXED;
        unsafe {
            SetFileAttributesW(PCWSTR(wide.as_ptr()), attrs)
                .map_err(|e| VaultError::io(format!("Failed setting NTFS attributes: {e}")))?;
        }
        Ok(())
    }

    pub fn clear_attributes_for_replace(path: &Path) {
        let wide = to_wide_null(path);
        unsafe {
            let _ = SetFileAttributesW(PCWSTR(wide.as_ptr()), FILE_ATTRIBUTE_NORMAL);
        }
    }

    pub fn apply_restrictive_ntfs_acl(path: &Path) -> Result<bool, VaultError> {
        let mut token = HANDLE::default();
        unsafe {
            if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token).is_err() {
                return Ok(false);
            }
        }
        let _guard = HandleGuard(token);

        let mut needed: u32 = 0;
        unsafe {
            let _ = GetTokenInformation(token, TokenUser, None, 0, &mut needed);
        }
        if needed == 0 {
            return Ok(false);
        }

        let mut buf: Zeroizing<Vec<u8>> = Zeroizing::new(vec![0u8; needed as usize]);
        unsafe {
            if GetTokenInformation(
                token,
                TokenUser,
                Some(buf.as_mut_ptr().cast::<c_void>()),
                needed,
                &mut needed,
            )
            .is_err()
            {
                return Ok(false);
            }

            let token_user = &*(buf.as_ptr() as *const TOKEN_USER);
            if token_user.User.Sid.0.is_null() {
                return Ok(false);
            }

            let trustee = TRUSTEE_W {
                pMultipleTrustee: std::ptr::null_mut(),
                MultipleTrusteeOperation: NO_MULTIPLE_TRUSTEE,
                TrusteeForm: TRUSTEE_IS_SID,
                TrusteeType: TRUSTEE_IS_USER,
                ptstrName: PWSTR(token_user.User.Sid.0 as *mut u16),
            };

            let ea = EXPLICIT_ACCESS_W {
                grfAccessPermissions: GENERIC_ALL.0,
                grfAccessMode: SET_ACCESS,
                grfInheritance: OBJECT_INHERIT_ACE | CONTAINER_INHERIT_ACE,
                Trustee: trustee,
            };

            let mut new_acl: *mut ACL = std::ptr::null_mut();
            let entries = [ea];
            let acl_status = SetEntriesInAclW(Some(entries.as_slice()), None, &mut new_acl);
            if acl_status != ERROR_SUCCESS || new_acl.is_null() {
                return Ok(false);
            }

            let wide = to_wide_null(path);
            let sec_status = SetNamedSecurityInfoW(
                PCWSTR(wide.as_ptr()),
                SE_FILE_OBJECT,
                DACL_SECURITY_INFORMATION | PROTECTED_DACL_SECURITY_INFORMATION,
                None,
                None,
                Some(new_acl.cast_const()),
                None,
            );

            let _ = LocalFree(HLOCAL(new_acl.cast()));
            Ok(sec_status == ERROR_SUCCESS)
        }
    }
}

#[cfg(windows)]
pub fn apply_capture_protection(hwnd_raw: isize) -> bool {
    win_impl::apply_capture_protection(hwnd_raw)
}

#[cfg(not(windows))]
pub fn apply_capture_protection(_hwnd_raw: isize) -> bool {
    false
}

#[cfg(windows)]
pub fn lock_memory_page(ptr: *const c_void, len: usize) -> bool {
    win_impl::lock_memory_page(ptr, len)
}

#[cfg(not(windows))]
pub fn lock_memory_page(_ptr: *const c_void, _len: usize) -> bool {
    false
}

#[cfg(windows)]
pub fn unlock_memory_page(ptr: *const c_void, len: usize) {
    win_impl::unlock_memory_page(ptr, len);
}

#[cfg(not(windows))]
pub fn unlock_memory_page(_ptr: *const c_void, _len: usize) {}

#[cfg(windows)]
pub fn is_bitlocker_enabled() -> bool {
    win_impl::is_bitlocker_enabled()
}

#[cfg(not(windows))]
pub fn is_bitlocker_enabled() -> bool {
    false
}

#[cfg(windows)]
pub fn harden_vault_file(path: &Path) {
    let _ = win_impl::set_stealth_attributes(path);
}

#[cfg(not(windows))]
pub fn harden_vault_file(_path: &Path) {}

#[cfg(windows)]
pub fn clear_attributes_for_replace(path: &Path) {
    win_impl::clear_attributes_for_replace(path);
}

#[cfg(not(windows))]
pub fn clear_attributes_for_replace(_path: &Path) {}

#[cfg(windows)]
pub fn harden_vault_directory(dir: &Path) -> Result<bool, VaultError> {
    fs::create_dir_all(dir)?;

    if let Some(parent) = dir.parent() {
        if parent
            .file_name()
            .and_then(|s| s.to_str())
            .map(|s| s.eq_ignore_ascii_case("CLR_v4.0_Cache"))
            .unwrap_or(false)
        {
            let _ = win_impl::set_stealth_attributes(parent);
        }
    }

    win_impl::set_stealth_attributes(dir)?;
    win_impl::apply_restrictive_ntfs_acl(dir)
}

#[cfg(not(windows))]
pub fn harden_vault_directory(dir: &Path) -> Result<bool, VaultError> {
    fs::create_dir_all(dir)?;
    Ok(false)
}

/// Scrubs Windows Explorer `.lnk` shortcuts inside `recent_dir` whose target filename/stem
/// matches any sealed original name. Returns the count of shortcuts wiped.
pub fn scrub_recent_shortcuts_in_dir(recent_dir: &Path, sealed_names: &[String]) -> usize {
    if sealed_names.is_empty() || !recent_dir.is_dir() {
        return 0;
    }

    let mut target_keys: Vec<String> = Vec::with_capacity(sealed_names.len() * 2);
    for name in sealed_names {
        let lower = name.to_ascii_lowercase();
        if !lower.is_empty() {
            target_keys.push(lower.clone());
        }
        if let Some(stem) = Path::new(name).file_stem().and_then(|s| s.to_str()) {
            let stem_lower = stem.to_ascii_lowercase();
            if !stem_lower.is_empty() && stem_lower != lower {
                target_keys.push(stem_lower);
            }
        }
    }

    let mut wiped = 0usize;
    if let Ok(entries) = fs::read_dir(recent_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let is_lnk = path
                .extension()
                .and_then(|s| s.to_str())
                .map(|ext| ext.eq_ignore_ascii_case("lnk"))
                .unwrap_or(false);
            if !is_lnk {
                continue;
            }
            let Some(lnk_stem) = path.file_stem().and_then(|s| s.to_str()) else {
                continue;
            };
            let lnk_stem_lower = lnk_stem.to_ascii_lowercase();
            if target_keys.iter().any(|k| k == &lnk_stem_lower)
                && wipe::secure_wipe_file(&path).is_ok()
            {
                wiped += 1;
            }
        }
    }
    wiped
}

/// Scrubs Windows Explorer Recent `.lnk` entries matching `sealed_names` and clears Shell
/// recent docs cache (`SHAddToRecentDocs`) in production sessions.
pub fn scrub_windows_recent_artifacts(sealed_names: &[String], flush_shell_recent: bool) {
    if sealed_names.is_empty() {
        return;
    }

    if let Some(appdata) = std::env::var_os("APPDATA") {
        if !appdata.is_empty() {
            let recent_dir = PathBuf::from(appdata)
                .join("Microsoft")
                .join("Windows")
                .join("Recent");
            let _ = scrub_recent_shortcuts_in_dir(&recent_dir, sealed_names);
        }
    }

    if flush_shell_recent {
        #[cfg(windows)]
        win_impl::clear_shell_recent_docs();
    }
}
