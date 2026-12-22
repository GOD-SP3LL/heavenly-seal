use serde::{Deserialize, Serialize};
use zeroize::{Zeroize, ZeroizeOnDrop};

/// Structured IPC error returned by all Tauri vault commands.
#[derive(Debug, Clone, Serialize, Deserialize, thiserror::Error)]
#[error("{code}: {message}")]
pub struct VaultError {
    pub code: String,
    pub message: String,
}

impl VaultError {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
        }
    }

    pub fn invalid_input(message: impl Into<String>) -> Self {
        Self::new("INVALID_INPUT", message)
    }

    pub fn not_initialized() -> Self {
        Self::new("NOT_INITIALIZED", "Vault has not been initialized yet.")
    }

    pub fn already_initialized() -> Self {
        Self::new("ALREADY_INITIALIZED", "Vault has already been initialized.")
    }

    pub fn not_authenticated() -> Self {
        Self::new(
            "NOT_AUTHENTICATED",
            "Active vault session is locked or unauthorized.",
        )
    }

    pub fn crypto(message: impl Into<String>) -> Self {
        Self::new("CRYPTO_ERROR", message)
    }

    pub fn hardware(message: impl Into<String>) -> Self {
        Self::new("HARDWARE_ERROR", message)
    }

    pub fn io(message: impl Into<String>) -> Self {
        Self::new("IO_ERROR", message)
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        Self::new("NOT_FOUND", message)
    }
}

impl From<std::io::Error> for VaultError {
    fn from(err: std::io::Error) -> Self {
        Self::io(err.to_string())
    }
}

/// Initial session state and deceptive error screen metadata generated per launch/lock.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionInitInfo {
    pub is_initialized: bool,
    pub error_code: u16,
    pub error_title: String,
    pub error_subtitle: String,
    pub hardware_id_preview: String,
    pub screenshot_blocked: bool,
}

/// Response from the disguised "Support the Developer" BTC gate.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SupportGateResult {
    pub unlocked: bool,
    pub feedback_title: String,
    pub feedback_message: String,
}

/// Logical UI filter categories for sealed files.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum VaultFileCategory {
    Image,
    Document,
    Media,
    Other,
}

impl VaultFileCategory {
    /// Classifies a file from its lowercase extension and MIME type.
    pub fn from_extension_and_mime(ext: &str, mime: &str) -> Self {
        let ext_lower = ext.trim_start_matches('.').to_ascii_lowercase();
        let mime_lower = mime.to_ascii_lowercase();

        if mime_lower.starts_with("image/")
            || matches!(
                ext_lower.as_str(),
                "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "svg" | "ico" | "avif"
            )
        {
            return Self::Image;
        }

        if mime_lower.starts_with("audio/")
            || mime_lower.starts_with("video/")
            || matches!(
                ext_lower.as_str(),
                "mp3" | "wav" | "ogg" | "flac" | "m4a" | "aac" | "mp4" | "webm" | "mov" | "mkv"
            )
        {
            return Self::Media;
        }

        if mime_lower.starts_with("text/")
            || mime_lower == "application/pdf"
            || mime_lower == "application/json"
            || mime_lower == "application/xml"
            || matches!(
                ext_lower.as_str(),
                "pdf"
                    | "txt"
                    | "md"
                    | "markdown"
                    | "json"
                    | "yaml"
                    | "yml"
                    | "toml"
                    | "csv"
                    | "log"
                    | "rs"
                    | "ts"
                    | "tsx"
                    | "js"
                    | "jsx"
                    | "py"
                    | "html"
                    | "css"
                    | "xml"
                    | "doc"
                    | "docx"
                    | "rtf"
            )
        {
            return Self::Document;
        }

        Self::Other
    }
}

/// Metadata entry stored strictly inside the encrypted manifest (never plaintext on disk).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultFileEntry {
    pub id: String,
    pub original_name: String,
    pub relative_path: Option<String>,
    pub extension: String,
    pub mime_type: String,
    pub category: VaultFileCategory,
    pub size_bytes: u64,
    pub sealed_at: String,
    pub sha256_prefix: String,
    #[serde(default)]
    pub trashed_at: Option<String>,
}

/// Result of vault password verification, preserving strict plausible deniability.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "status")]
pub enum AuthResult {
    WrongPassword {
        message: String,
        attempt_hint: Option<String>,
    },
    UnlockedReal {
        files: Vec<VaultFileEntry>,
    },
    UnlockedDecoy {
        files: Vec<VaultFileEntry>,
    },
}

/// Per-item error entry for batch file sealing, export, or shredding.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileOperationFailure {
    pub target: String,
    pub reason: String,
}

/// Summary returned after encrypting files and securely shredding their originals.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddFilesReport {
    pub added: Vec<VaultFileEntry>,
    pub failed: Vec<FileOperationFailure>,
    pub shredded_originals: usize,
}

/// Live progress payload emitted over Tauri event `vault://seal-progress`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SealProgressEvent {
    pub current: usize,
    pub total: usize,
    pub file_name: String,
    pub stage: String,
}

/// Strictly in-memory decrypted payload for previewing inside the app (never written to %TEMP%).
#[derive(Debug, Clone, Serialize, Deserialize, Zeroize, ZeroizeOnDrop)]
pub struct DecryptedPreviewPayload {
    pub id: String,
    pub original_name: String,
    pub mime_type: String,
    pub size_bytes: u64,
    pub is_text: bool,
    pub data_base64: String,
}

/// Summary returned after decrypting and exporting vault items to a chosen folder.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportFilesReport {
    pub exported_paths: Vec<String>,
    pub failed: Vec<FileOperationFailure>,
}

/// Summary returned after multi-pass shredding sealed blobs from the vault.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShredFilesReport {
    pub shredded_ids: Vec<String>,
    pub failed: Vec<FileOperationFailure>,
}

/// Summary returned after moving vault items to or restoring them from Trash.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrashFilesReport {
    pub updated_ids: Vec<String>,
    pub failed: Vec<FileOperationFailure>,
}

/// Non-identifying security posture snapshot for the Security Settings modal.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityStatus {
    pub is_initialized: bool,
    pub is_unlocked: bool,
    pub hardware_id_preview: String,
    pub vault_dir_display: String,
    pub screenshot_blocked: bool,
    pub bitlocker_enabled: bool,
    pub encryption_algorithm: String,
    pub wipe_passes: u8,
    pub auto_lock_seconds: u64,
    pub wrong_attempt_limit: u8,
    pub ntfs_hardened: bool,
}

/// Result returned when updating passwords from inside an active vault session.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PasswordChangeResult {
    pub updated: bool,
    pub message: String,
}

/// Summary returned after exporting a portable hardware-independent `.hseal` recovery backup.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecoveryBackupReport {
    pub path: String,
    pub file_count: usize,
    pub bytes_written: u64,
    pub message: String,
}

/// Summary returned after importing a portable `.hseal` recovery backup into the active vault.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecoveryImportReport {
    pub imported_count: usize,
    pub skipped_count: usize,
    pub all_files: Vec<VaultFileEntry>,
    pub message: String,
}
