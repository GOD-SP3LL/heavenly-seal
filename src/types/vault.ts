import { invoke } from "@tauri-apps/api/core";

export const SEAL_PROGRESS_EVENT = "vault://seal-progress";
export const FORCE_LOCK_EVENT = "vault://force-lock";

export interface VaultError {
  code: string;
  message: string;
}

export interface SessionInitInfo {
  is_initialized: boolean;
  error_code: number;
  error_title: string;
  error_subtitle: string;
  hardware_id_preview: string;
  screenshot_blocked: boolean;
}

export interface SupportGateResult {
  unlocked: boolean;
  feedback_title: string;
  feedback_message: string;
}

export type VaultFileCategory = "image" | "document" | "media" | "other";

export interface VaultFileEntry {
  id: string;
  original_name: string;
  relative_path: string | null;
  extension: string;
  mime_type: string;
  category: VaultFileCategory;
  size_bytes: number;
  sealed_at: string;
  sha256_prefix: string;
  trashed_at?: string | null;
}

export type AuthResult =
  | {
      status: "WrongPassword";
      message: string;
      attempt_hint: string | null;
    }
  | {
      status: "UnlockedReal";
      files: VaultFileEntry[];
    }
  | {
      status: "UnlockedDecoy";
      files: VaultFileEntry[];
    };

export interface FileOperationFailure {
  target: string;
  reason: string;
}

export interface AddFilesReport {
  added: VaultFileEntry[];
  failed: FileOperationFailure[];
  shredded_originals: number;
}

export interface SealProgressEvent {
  current: number;
  total: number;
  file_name: string;
  stage: string;
}

export interface DecryptedPreviewPayload {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  is_text: boolean;
  data_base64: string;
}

export interface ExportFilesReport {
  exported_paths: string[];
  failed: FileOperationFailure[];
}

export interface ShredFilesReport {
  shredded_ids: string[];
  failed: FileOperationFailure[];
}

export interface TrashFilesReport {
  updated_ids: string[];
  failed: FileOperationFailure[];
}

export interface SecurityStatus {
  is_initialized: boolean;
  is_unlocked: boolean;
  hardware_id_preview: string;
  vault_dir_display: string;
  screenshot_blocked: boolean;
  bitlocker_enabled: boolean;
  encryption_algorithm: string;
  wipe_passes: number;
  auto_lock_seconds: number;
  wrong_attempt_limit: number;
  ntfs_hardened: boolean;
}

export interface PasswordChangeResult {
  updated: boolean;
  message: string;
}

export interface RecoveryBackupReport {
  path: string;
  file_count: number;
  bytes_written: number;
  message: string;
}

export interface RecoveryImportReport {
  imported_count: number;
  skipped_count: number;
  all_files: VaultFileEntry[];
  message: string;
}

export function formatVaultError(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }
  if (error && typeof error === "object" && "message" in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === "string" && msg.length > 0) {
      return msg;
    }
  }
  return "An unexpected vault error occurred.";
}

/**
 * Decodes base64 preview data into an in-memory Uint8Array without touching disk.
 */
export function decodePreviewBytes(payload: DecryptedPreviewPayload): Uint8Array {
  const binary = atob(payload.data_base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Creates a temporary in-memory Blob URL for previewing and returns a cleanup callback
 * that immediately revokes the object URL and zeroes the intermediate byte array.
 */
export function createPreviewObjectUrl(payload: DecryptedPreviewPayload): {
  url: string;
  revoke: () => void;
} {
  const bytes = decodePreviewBytes(payload);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: payload.mime_type || "application/octet-stream",
  });
  const url = URL.createObjectURL(blob);
  bytes.fill(0);

  return {
    url,
    revoke: () => {
      URL.revokeObjectURL(url);
    },
  };
}

/**
 * Frozen typed Tauri IPC client matching src-tauri/src/lib.rs commands 1-to-1.
 */
export const vaultApi = {
  getSessionInitInfo(): Promise<SessionInitInfo> {
    return invoke<SessionInitInfo>("get_session_init_info");
  },

  setupVault(
    realPassword: string,
    decoyPassword: string,
    customVaultDir?: string | null
  ): Promise<SessionInitInfo> {
    return invoke<SessionInitInfo>("setup_vault", {
      real_password: realPassword,
      decoy_password: decoyPassword,
      custom_vault_dir: customVaultDir ?? null,
    });
  },

  verifySupportGate(inputText: string): Promise<SupportGateResult> {
    return invoke<SupportGateResult>("verify_support_gate", {
      input_text: inputText,
    });
  },

  authenticateVault(password: string): Promise<AuthResult> {
    return invoke<AuthResult>("authenticate_vault", { password });
  },

  addFilesToVault(
    paths: string[],
    isDecoySession: boolean
  ): Promise<AddFilesReport> {
    return invoke<AddFilesReport>("add_files_to_vault", {
      paths,
      is_decoy_session: isDecoySession,
    });
  },

  listVaultFiles(isDecoySession: boolean): Promise<VaultFileEntry[]> {
    return invoke<VaultFileEntry[]>("list_vault_files", {
      is_decoy_session: isDecoySession,
    });
  },

  previewVaultFile(
    fileId: string,
    isDecoySession: boolean
  ): Promise<DecryptedPreviewPayload> {
    return invoke<DecryptedPreviewPayload>("preview_vault_file", {
      file_id: fileId,
      is_decoy_session: isDecoySession,
    });
  },

  exportVaultFiles(
    fileIds: string[],
    destDir: string,
    isDecoySession: boolean
  ): Promise<ExportFilesReport> {
    return invoke<ExportFilesReport>("export_vault_files", {
      file_ids: fileIds,
      dest_dir: destDir,
      is_decoy_session: isDecoySession,
    });
  },

  shredVaultFiles(
    fileIds: string[],
    isDecoySession: boolean
  ): Promise<ShredFilesReport> {
    return invoke<ShredFilesReport>("shred_vault_files", {
      file_ids: fileIds,
      is_decoy_session: isDecoySession,
    });
  },

  moveFilesToTrash(
    fileIds: string[],
    isDecoySession: boolean
  ): Promise<TrashFilesReport> {
    return invoke<TrashFilesReport>("move_files_to_trash", {
      file_ids: fileIds,
      is_decoy_session: isDecoySession,
    });
  },

  restoreFilesFromTrash(
    fileIds: string[],
    isDecoySession: boolean
  ): Promise<TrashFilesReport> {
    return invoke<TrashFilesReport>("restore_files_from_trash", {
      file_ids: fileIds,
      is_decoy_session: isDecoySession,
    });
  },

  lockVault(): Promise<SessionInitInfo> {
    return invoke<SessionInitInfo>("lock_vault");
  },

  getSecurityStatus(): Promise<SecurityStatus> {
    return invoke<SecurityStatus>("get_security_status");
  },

  changePasswords(params: {
    currentPassword: string;
    newRealPassword?: string | null;
    newDecoyPassword?: string | null;
    isDecoySession: boolean;
  }): Promise<PasswordChangeResult> {
    return invoke<PasswordChangeResult>("change_passwords", {
      current_password: params.currentPassword,
      new_real_password: params.newRealPassword ?? null,
      new_decoy_password: params.newDecoyPassword ?? null,
      is_decoy_session: params.isDecoySession,
    });
  },

  updateAutoLockSeconds(seconds: number): Promise<number> {
    return invoke<number>("update_auto_lock_seconds", { seconds });
  },

  exportRecoveryBackup(
    recoveryPassword: string,
    destPath: string,
    isDecoySession: boolean
  ): Promise<RecoveryBackupReport> {
    return invoke<RecoveryBackupReport>("export_recovery_backup", {
      recovery_password: recoveryPassword,
      dest_path: destPath,
      is_decoy_session: isDecoySession,
    });
  },

  importRecoveryBackup(
    backupPath: string,
    recoveryPassword: string,
    isDecoySession: boolean
  ): Promise<RecoveryImportReport> {
    return invoke<RecoveryImportReport>("import_recovery_backup", {
      backup_path: backupPath,
      recovery_password: recoveryPassword,
      is_decoy_session: isDecoySession,
    });
  },

  async exitApp(): Promise<void> {
    if (typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)) {
      window.close();
      return;
    }
    try {
      await invoke<void>("exit_app");
    } catch {
      if (typeof window !== "undefined") {
        window.close();
      }
    }
  },

  async openDeveloperGithub(): Promise<void> {
    const url = "https://github.com/GOD-SP3LL";
    if (typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    await invoke<void>("open_developer_github");
  },

  async windowMinimize(): Promise<void> {
    if (typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)) {
      return;
    }
    await invoke<void>("window_minimize");
  },

  async windowToggleFullscreen(): Promise<boolean> {
    if (typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)) {
      return true;
    }
    return invoke<boolean>("window_toggle_fullscreen");
  },
};
