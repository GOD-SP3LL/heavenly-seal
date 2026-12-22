pub mod core;
pub mod models;

use std::sync::Arc;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

use crate::core::VaultManager;
use crate::models::{
    AddFilesReport, AuthResult, DecryptedPreviewPayload, ExportFilesReport, PasswordChangeResult,
    RecoveryBackupReport, RecoveryImportReport, SecurityStatus, SessionInitInfo, ShredFilesReport,
    SupportGateResult, TrashFilesReport, VaultError, VaultFileEntry,
};

const FORCE_LOCK_EVENT: &str = "vault://force-lock";
const SEAL_PROGRESS_EVENT: &str = "vault://seal-progress";

fn runtime_err(err: impl std::fmt::Display) -> VaultError {
    VaultError::new("RUNTIME_ERROR", format!("Background task error: {err}"))
}

#[tauri::command(rename_all = "snake_case")]
fn get_session_init_info(state: State<'_, Arc<VaultManager>>) -> SessionInitInfo {
    state.get_session_init_info()
}

#[tauri::command(rename_all = "snake_case")]
async fn setup_vault(
    state: State<'_, Arc<VaultManager>>,
    real_password: String,
    decoy_password: String,
    custom_vault_dir: Option<String>,
) -> Result<SessionInitInfo, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.setup_vault(real_password, decoy_password, custom_vault_dir)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
fn verify_support_gate(
    state: State<'_, Arc<VaultManager>>,
    input_text: String,
) -> SupportGateResult {
    state.verify_support_gate(&input_text)
}

#[tauri::command(rename_all = "snake_case")]
async fn authenticate_vault(
    state: State<'_, Arc<VaultManager>>,
    password: String,
) -> Result<AuthResult, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || manager.authenticate_vault(password))
        .await
        .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn add_files_to_vault(
    app: AppHandle,
    state: State<'_, Arc<VaultManager>>,
    paths: Vec<String>,
    is_decoy_session: bool,
) -> Result<AddFilesReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.add_files_to_vault(paths, is_decoy_session, |progress| {
            let _ = app.emit(SEAL_PROGRESS_EVENT, progress);
        })
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
fn list_vault_files(
    state: State<'_, Arc<VaultManager>>,
    is_decoy_session: bool,
) -> Result<Vec<VaultFileEntry>, VaultError> {
    state.list_vault_files(is_decoy_session)
}

#[tauri::command(rename_all = "snake_case")]
async fn preview_vault_file(
    state: State<'_, Arc<VaultManager>>,
    file_id: String,
    is_decoy_session: bool,
) -> Result<DecryptedPreviewPayload, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.preview_vault_file(&file_id, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn export_vault_files(
    state: State<'_, Arc<VaultManager>>,
    file_ids: Vec<String>,
    dest_dir: String,
    is_decoy_session: bool,
) -> Result<ExportFilesReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.export_vault_files(file_ids, &dest_dir, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn shred_vault_files(
    state: State<'_, Arc<VaultManager>>,
    file_ids: Vec<String>,
    is_decoy_session: bool,
) -> Result<ShredFilesReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.shred_vault_files(file_ids, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn move_files_to_trash(
    state: State<'_, Arc<VaultManager>>,
    file_ids: Vec<String>,
    is_decoy_session: bool,
) -> Result<TrashFilesReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.move_files_to_trash(file_ids, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn restore_files_from_trash(
    state: State<'_, Arc<VaultManager>>,
    file_ids: Vec<String>,
    is_decoy_session: bool,
) -> Result<TrashFilesReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.restore_files_from_trash(file_ids, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
fn lock_vault(state: State<'_, Arc<VaultManager>>) -> SessionInitInfo {
    state.lock_vault()
}

#[tauri::command(rename_all = "snake_case")]
fn get_security_status(state: State<'_, Arc<VaultManager>>) -> SecurityStatus {
    state.get_security_status()
}

#[tauri::command(rename_all = "snake_case")]
async fn change_passwords(
    state: State<'_, Arc<VaultManager>>,
    current_password: String,
    new_real_password: Option<String>,
    new_decoy_password: Option<String>,
    is_decoy_session: bool,
) -> Result<PasswordChangeResult, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.change_passwords(
            current_password,
            new_real_password,
            new_decoy_password,
            is_decoy_session,
        )
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
fn update_auto_lock_seconds(
    state: State<'_, Arc<VaultManager>>,
    seconds: u64,
) -> Result<u64, VaultError> {
    state.update_auto_lock_seconds(seconds)
}

#[tauri::command(rename_all = "snake_case")]
async fn export_recovery_backup(
    state: State<'_, Arc<VaultManager>>,
    recovery_password: String,
    dest_path: String,
    is_decoy_session: bool,
) -> Result<RecoveryBackupReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.export_recovery_backup(recovery_password, &dest_path, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
async fn import_recovery_backup(
    state: State<'_, Arc<VaultManager>>,
    backup_path: String,
    recovery_password: String,
    is_decoy_session: bool,
) -> Result<RecoveryImportReport, VaultError> {
    let manager = Arc::clone(state.inner());
    tauri::async_runtime::spawn_blocking(move || {
        manager.import_recovery_backup(&backup_path, recovery_password, is_decoy_session)
    })
    .await
    .map_err(runtime_err)?
}

#[tauri::command(rename_all = "snake_case")]
fn exit_app(app: AppHandle, state: State<'_, Arc<VaultManager>>) {
    let _ = state.lock_vault();
    app.exit(0);
}

/// Opens the developer's hardcoded GitHub profile in the user's default browser.
/// Accepts zero parameters to prevent arbitrary URL launching while keeping CSP air-gapped.
#[tauri::command(rename_all = "snake_case")]
fn open_developer_github() -> Result<(), String> {
    const DEV_GITHUB_URL: &str = "https://github.com/GOD-SP3LL";
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(DEV_GITHUB_URL)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = DEV_GITHUB_URL;
        Err("Opening external URLs is only configured for Windows.".to_string())
    }
}

#[tauri::command(rename_all = "snake_case")]
fn window_minimize(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.minimize();
    }
}

#[tauri::command(rename_all = "snake_case")]
fn window_toggle_fullscreen(app: AppHandle) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window("main") {
        let is_full = window.is_fullscreen().map_err(|e| e.to_string())?;
        let next = !is_full;
        window.set_fullscreen(next).map_err(|e| e.to_string())?;
        if !next {
            let _ = window.unmaximize();
            let _ = window.center();
        }
        Ok(next)
    } else {
        Err("Main window not found.".to_string())
    }
}

fn focus_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn trigger_backend_lock(app: &AppHandle) {
    let manager = app.state::<Arc<VaultManager>>();
    let fresh_info = manager.lock_vault();
    let _ = app.emit(FORCE_LOCK_EVENT, fresh_info);
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Open Heavenly Seal", true, None::<&str>)?;
    let lock_item = MenuItem::with_id(
        app,
        "panic_lock",
        "Panic Seal (Lock Vault)",
        true,
        None::<&str>,
    )?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &lock_item, &quit_item])?;

    let mut tray_builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Heavenly Seal")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => focus_main_window(app),
            "panic_lock" => trigger_backend_lock(app),
            "quit" => {
                trigger_backend_lock(app);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                focus_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }

    tray_builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            focus_main_window(app);
        }));
    }

    builder
        .setup(|app| {
            let manager = Arc::new(
                VaultManager::new()
                    .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?,
            );

            if let Some(window) = app.get_webview_window("main") {
                #[cfg(windows)]
                if let Ok(hwnd) = window.hwnd() {
                    let _ = manager.set_window_hwnd(hwnd.0 as isize);
                }
            }

            app.manage(manager);
            setup_tray(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::Resized(_) => {
                if window.is_minimized().unwrap_or(false) {
                    let app = window.app_handle();
                    let manager = app.state::<Arc<VaultManager>>();
                    if manager.get_security_status().is_unlocked {
                        trigger_backend_lock(app);
                    }
                }
            }
            WindowEvent::CloseRequested { .. } => {
                let app = window.app_handle();
                let manager = app.state::<Arc<VaultManager>>();
                let _ = manager.lock_vault();
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_session_init_info,
            setup_vault,
            verify_support_gate,
            authenticate_vault,
            add_files_to_vault,
            list_vault_files,
            preview_vault_file,
            export_vault_files,
            shred_vault_files,
            move_files_to_trash,
            restore_files_from_trash,
            lock_vault,
            get_security_status,
            change_passwords,
            update_auto_lock_seconds,
            export_recovery_backup,
            import_recovery_backup,
            exit_app,
            open_developer_github,
            window_minimize,
            window_toggle_fullscreen,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Heavenly Seal application");
}
