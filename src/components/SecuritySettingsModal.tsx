import React, { useEffect, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Flame,
  HardDrive,
  KeyRound,
  Lock,
  ShieldCheck,
  Upload,
  WifiOff,
  X,
} from "lucide-react";
import {
  formatVaultError,
  vaultApi,
  type SecurityStatus,
  type SessionInitInfo,
  type VaultFileEntry,
} from "../types/vault";
import { AboutCardShowcase } from "./AboutCardShowcase";

export interface SecuritySettingsModalProps {
  isOpen: boolean;
  isDecoySession: boolean;
  initInfo: SessionInitInfo;
  onClose: () => void;
  onAutoLockTimeoutChange?: (seconds: number) => void;
  onVaultImported?: (files: VaultFileEntry[]) => void;
}

const SERIF_FONT = '"Georgia", "Palatino Linotype", "Book Antiqua", serif';

const AUTO_LOCK_PRESETS: Array<{ seconds: number; label: string }> = [
  { seconds: 60, label: "1 minute" },
  { seconds: 180, label: "3 minutes" },
  { seconds: 300, label: "5 minutes (Default)" },
  { seconds: 600, label: "10 minutes" },
  { seconds: 900, label: "15 minutes" },
  { seconds: 1800, label: "30 minutes" },
];

const WIPE_PASS_STEPS = [
  { pass: "Pass 1", detail: "CSPRNG cryptographic random bytes + FlushFileBuffers" },
  { pass: "Pass 2", detail: "Full 0x00 zero-fill overwrite + FlushFileBuffers" },
  { pass: "Pass 3", detail: "Full 0xFF complement overwrite + FlushFileBuffers" },
  { pass: "Pass 4", detail: "Final CSPRNG overwrite -> 0-byte truncate -> UUID rename -> unlink" },
];

/**
 * Security & Settings posture and credential management modal.
 * Adapts password and backup controls silently in decoy sessions without exposing real vault existence.
 */
export const SecuritySettingsModal: React.FC<SecuritySettingsModalProps> = ({
  isOpen,
  isDecoySession,
  initInfo,
  onClose,
  onAutoLockTimeoutChange,
  onVaultImported,
}) => {
  const [activeSection, setActiveSection] = useState<"security" | "about">("security");
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [autoLockSeconds, setAutoLockSeconds] = useState<number>(300);
  const [savingTimeout, setSavingTimeout] = useState(false);
  const [timeoutFeedback, setTimeoutFeedback] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPrimaryPassword, setNewPrimaryPassword] = useState("");
  const [confirmPrimaryPassword, setConfirmPrimaryPassword] = useState("");
  const [newDecoyPassword, setNewDecoyPassword] = useState("");
  const [confirmDecoyPassword, setConfirmDecoyPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordResult, setPasswordResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Portable Recovery Backup (.hseal) state (rendered only in non-decoy sessions)
  const [exportRecoveryPw, setExportRecoveryPw] = useState("");
  const [exportRecoveryConfirm, setExportRecoveryConfirm] = useState("");
  const [importRecoveryPw, setImportRecoveryPw] = useState("");
  const [showRecoveryPw, setShowRecoveryPw] = useState(false);
  const [backupBusy, setBackupBusy] = useState<"export" | "import" | null>(null);
  const [backupResult, setBackupResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setActiveSection("security");
      setCurrentPassword("");
      setNewPrimaryPassword("");
      setConfirmPrimaryPassword("");
      setNewDecoyPassword("");
      setConfirmDecoyPassword("");
      setShowPasswords(false);
      setCapsLockOn(false);
      setPasswordResult(null);
      setTimeoutFeedback(null);
      setExportRecoveryPw("");
      setExportRecoveryConfirm("");
      setImportRecoveryPw("");
      setShowRecoveryPw(false);
      setBackupResult(null);
      return;
    }

    const syncCaps = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === "function") {
        setCapsLockOn(e.getModifierState("CapsLock"));
      }
    };
    window.addEventListener("keydown", syncCaps);
    window.addEventListener("keyup", syncCaps);

    let cancelled = false;
    setStatusLoading(true);
    setStatusError(null);

    vaultApi
      .getSecurityStatus()
      .then((res) => {
        if (cancelled) return;
        setStatus(res);
        setAutoLockSeconds(res.auto_lock_seconds);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStatusError(formatVaultError(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStatusLoading(false);
        }
      });

    return () => {
      cancelled = true;
      window.removeEventListener("keydown", syncCaps);
      window.removeEventListener("keyup", syncCaps);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const hardwarePreview =
    status?.hardware_id_preview || initInfo.hardware_id_preview || "Unavailable";
  const screenshotBlocked =
    status?.screenshot_blocked ?? initInfo.screenshot_blocked;
  const wipePasses = status?.wipe_passes ?? 4;

  const handleAutoLockChange = async (nextSeconds: number) => {
    setAutoLockSeconds(nextSeconds);
    setSavingTimeout(true);
    setTimeoutFeedback(null);
    try {
      const confirmedSeconds = await vaultApi.updateAutoLockSeconds(nextSeconds);
      setAutoLockSeconds(confirmedSeconds);
      onAutoLockTimeoutChange?.(confirmedSeconds);
      setTimeoutFeedback("Idle auto-lock updated");
    } catch (err: unknown) {
      setTimeoutFeedback(formatVaultError(err));
    } finally {
      setSavingTimeout(false);
    }
  };

  const handleCapsKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockOn(e.getModifierState("CapsLock"));
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((e.nativeEvent as KeyboardEvent | undefined)?.isComposing) {
      return;
    }
    setShowPasswords(false);
    setPasswordResult(null);

    if (!currentPassword) {
      setPasswordResult({
        ok: false,
        message: "Please enter your current password to verify ownership.",
      });
      return;
    }

    if (isDecoySession) {
      if ([...newPrimaryPassword].length < 6) {
        setPasswordResult({
          ok: false,
          message: "New vault password must be at least 6 characters.",
        });
        return;
      }
      if (newPrimaryPassword !== confirmPrimaryPassword) {
        setPasswordResult({
          ok: false,
          message: "New password and confirmation do not match.",
        });
        return;
      }

      setPasswordSubmitting(true);
      try {
        const res = await vaultApi.changePasswords({
          currentPassword,
          newRealPassword: null,
          newDecoyPassword: newPrimaryPassword,
          isDecoySession: true,
        });
        setPasswordResult({ ok: res.updated, message: res.message });
        if (res.updated) {
          setCurrentPassword("");
          setNewPrimaryPassword("");
          setConfirmPrimaryPassword("");
        }
      } catch (err: unknown) {
        setPasswordResult({ ok: false, message: formatVaultError(err) });
      } finally {
        setPasswordSubmitting(false);
      }
      return;
    }

    // Real session mode: allow updating primary, decoy, or both
    const wantsPrimary = newPrimaryPassword.length > 0 || confirmPrimaryPassword.length > 0;
    const wantsDecoy = newDecoyPassword.length > 0 || confirmDecoyPassword.length > 0;

    if (!wantsPrimary && !wantsDecoy) {
      setPasswordResult({
        ok: false,
        message: "Enter a new primary password, a new decoy password, or both.",
      });
      return;
    }

    if (wantsPrimary && [...newPrimaryPassword].length < 6) {
      setPasswordResult({
        ok: false,
        message: "New primary password must be at least 6 characters.",
      });
      return;
    }

    if (wantsPrimary && newPrimaryPassword !== confirmPrimaryPassword) {
      setPasswordResult({
        ok: false,
        message: "New primary password and confirmation do not match.",
      });
      return;
    }

    if (wantsDecoy && [...newDecoyPassword].length < 6) {
      setPasswordResult({
        ok: false,
        message: "New decoy password must be at least 6 characters.",
      });
      return;
    }

    if (wantsDecoy && newDecoyPassword !== confirmDecoyPassword) {
      setPasswordResult({
        ok: false,
        message: "New decoy password and confirmation do not match.",
      });
      return;
    }

    setPasswordSubmitting(true);
    try {
      const res = await vaultApi.changePasswords({
        currentPassword,
        newRealPassword: wantsPrimary ? newPrimaryPassword : null,
        newDecoyPassword: wantsDecoy ? newDecoyPassword : null,
        isDecoySession: false,
      });
      setPasswordResult({ ok: res.updated, message: res.message });
      if (res.updated) {
        setCurrentPassword("");
        setNewPrimaryPassword("");
        setConfirmPrimaryPassword("");
        setNewDecoyPassword("");
        setConfirmDecoyPassword("");
      }
    } catch (err: unknown) {
      setPasswordResult({ ok: false, message: formatVaultError(err) });
    } finally {
      setPasswordSubmitting(false);
    }
  };

  const presetMatches = AUTO_LOCK_PRESETS.some(
    (p) => p.seconds === autoLockSeconds
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Security Settings"
      data-hs-modal-open="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(18, 18, 22, 0.48)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        willChange: "opacity",
        animation: "hs-sec-backdrop 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
        userSelect: "none",
      }}
    >
      <style>{`
        @keyframes hs-sec-backdrop {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes hs-sec-sheet {
          from {
            opacity: 0;
            transform: translate3d(0, 10px, 0) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        .hs-sec-sheet {
          animation: hs-sec-sheet 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
          contain: layout style paint;
          backface-visibility: hidden;
        }
        .hs-sec-press {
          transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease;
        }
        .hs-sec-press:active:not(:disabled) {
          transform: scale(0.97);
        }
        .hs-sec-input:focus {
          border-color: #b88b2a !important;
          box-shadow: 0 0 0 2px rgba(184, 139, 42, 0.16);
        }
        @media (prefers-reduced-motion: reduce) {
          .hs-sec-sheet,
          .hs-sec-press {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div
        className="hs-sec-sheet"
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 790,
          maxHeight: "min(88vh, 770px)",
          borderRadius: 16,
          border: "1px solid rgba(184, 139, 42, 0.28)",
          backgroundColor: "#ffffff",
          boxShadow: "0 28px 72px rgba(24, 24, 27, 0.24)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <ModalCornerFiligree />

        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 22px",
            backgroundColor: "#f8f7fb",
            flexShrink: 0,
            position: "relative",
            zIndex: 1,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                position: "relative",
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: "rgba(184, 139, 42, 0.11)",
                border: "1px solid rgba(184, 139, 42, 0.36)",
                color: "#9f761d",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 2,
                  borderRadius: 7,
                  border: "1px solid rgba(184, 139, 42, 0.18)",
                  pointerEvents: "none",
                }}
              />
              <ShieldCheck size={18} strokeWidth={2} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: SERIF_FONT,
                  fontSize: 17,
                  fontWeight: 700,
                  letterSpacing: "-0.015em",
                  color: "#18181b",
                }}
              >
                Security &amp; Settings
              </h2>
              <div style={{ fontSize: 12, color: "#646470", marginTop: 2 }}>
                Hardware isolation, capture protection, idle lock policy, and credentials
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              role="tablist"
              aria-label="Settings sections"
              style={{
                display: "inline-flex",
                padding: 3,
                borderRadius: 10,
                backgroundColor: "#f3f1f6",
                border: "1px solid rgba(24, 24, 27, 0.08)",
                gap: 2,
              }}
            >
              {(["security", "about"] as const).map((tab) => {
                const isActive = activeSection === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className="hs-sec-press"
                    onClick={() => setActiveSection(tab)}
                    style={{
                      border: "none",
                      borderRadius: 7,
                      padding: "5px 12px",
                      fontSize: 12,
                      fontWeight: isActive ? 600 : 500,
                      backgroundColor: isActive ? "#ffffff" : "transparent",
                      color: isActive ? "#18181b" : "#646470",
                      boxShadow: isActive ? "0 1px 3px rgba(24, 24, 27, 0.08)" : "none",
                      cursor: "pointer",
                    }}
                  >
                    {tab === "security" ? "Security" : "About"}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="hs-sec-press"
              onClick={onClose}
              aria-label="Close security settings"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid rgba(24, 24, 27, 0.12)",
                backgroundColor: "#ffffff",
                color: "#52525b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Gold hairline rule */}
        <div
          aria-hidden="true"
          style={{
            height: 1,
            background:
              "linear-gradient(90deg, rgba(184, 139, 42, 0.36) 0%, rgba(184, 139, 42, 0.14) 50%, rgba(184, 139, 42, 0.36) 100%)",
            flexShrink: 0,
          }}
        />

        {/* Scrollable Content */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            backgroundColor: "#ffffff",
          }}
        >
          {activeSection === "about" ? (
            <AboutCardShowcase />
          ) : (
            <>
          {statusError && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 14px",
                borderRadius: 11,
                border: "1px solid rgba(230, 39, 51, 0.3)",
                backgroundColor: "rgba(230, 39, 51, 0.065)",
                color: "#b41822",
                fontSize: 12.5,
              }}
            >
              <AlertCircle size={15} />
              <span>{statusError}</span>
            </div>
          )}

          {/* Top Posture Badges & Hardware Binding */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))",
              gap: 12,
            }}
          >
            <div style={infoCardStyle}>
              <div style={infoHeaderStyle}>
                <Cpu size={14} style={{ color: "#b88b2a" }} />
                <span>Hardware Binding (DPAPI)</span>
              </div>
              <div
                className="selectable"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#18181b",
                  marginBottom: 4,
                }}
              >
                {statusLoading ? "Reading fingerprint..." : hardwarePreview}
              </div>
              <div style={infoCaptionStyle}>
                Locked to this Windows MachineGuid &amp; volume identity
              </div>
            </div>

            <div style={infoCardStyle}>
              <div style={infoHeaderStyle}>
                <EyeOff size={14} style={{ color: "#2a8686" }} />
                <span>Capture Protection</span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 6,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: screenshotBlocked ? "#18181b" : "#52525b",
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    whiteSpace: "nowrap",
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      backgroundColor: screenshotBlocked ? "#2a8686" : "#8c8999",
                      flexShrink: 0,
                    }}
                  />
                  <span>{screenshotBlocked ? "Active" : "Fallback"}</span>
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 10.5,
                    fontWeight: 500,
                    color: "#646470",
                  }}
                >
                  {screenshotBlocked ? "WDA_EXCLUDEFROMCAPTURE" : "WDA_MONITOR"}
                </span>
              </div>
              <div style={infoCaptionStyle}>
                Blocks Windows screenshots, Snipping Tool &amp; screen capture
              </div>
            </div>

            <div style={infoCardStyle}>
              <div style={infoHeaderStyle}>
                <WifiOff size={14} style={{ color: "#8b7ec8" }} />
                <span>Air-Gapped Runtime</span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "2px 9px",
                    borderRadius: 9999,
                    backgroundColor: "rgba(42, 134, 134, 0.09)",
                    border: "1px solid rgba(42, 134, 134, 0.25)",
                    color: "#1e6666",
                    fontSize: 11.5,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      backgroundColor: "#2a8686",
                      flexShrink: 0,
                    }}
                  />
                  100% Offline
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: "#646470",
                    fontFamily: "var(--font-mono)",
                    whiteSpace: "nowrap",
                  }}
                >
                  connect-src &lsquo;none&rsquo;
                </span>
              </div>
              <div style={infoCaptionStyle}>
                {status?.ntfs_hardened
                  ? "NTFS Hidden + System + Non-Indexed ACL enforced"
                  : "Zero telemetry, zero cloud sync, zero temp writes"}
              </div>
            </div>
          </div>

          {/* Storage & Cipher Summary Row */}
          <div
            style={{
              borderRadius: 12,
              border: "1px solid rgba(184, 139, 42, 0.22)",
              backgroundColor: "#f8f7fb",
              padding: "12px 15px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <HardDrive size={15} style={{ color: "#b88b2a", flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, color: "#767384", fontWeight: 600 }}>
                  Opaque Encrypted Storage Directory
                </div>
                <div
                  className="selectable"
                  title={status?.vault_dir_display || ""}
                  style={{
                    fontSize: 12,
                    fontFamily: "var(--font-mono)",
                    color: "#18181b",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: 410,
                  }}
                >
                  {status?.vault_dir_display || "%LOCALAPPDATA%\\Microsoft\\CLR_v4.0_Cache\\..."}
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 10px",
                  borderRadius: 9999,
                  border: "1px solid rgba(24, 24, 27, 0.1)",
                  backgroundColor: "#ffffff",
                  color: statusLoading
                    ? "#646470"
                    : status?.bitlocker_enabled
                      ? "#18181b"
                      : "#646470",
                  fontSize: 11.5,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    backgroundColor: statusLoading
                      ? "#8c8999"
                      : status?.bitlocker_enabled
                        ? "#2a8686"
                        : "#8c8999",
                  }}
                />
                <span>
                  {statusLoading
                    ? "Checking BitLocker..."
                    : status?.bitlocker_enabled
                      ? "BitLocker Active"
                      : "BitLocker Not Detected"}
                </span>
              </span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11.5,
                  color: "#52525b",
                  fontFamily: "var(--font-mono)",
                }}
              >
                <Lock size={13} style={{ color: "#b88b2a" }} />
                <span>{status?.encryption_algorithm || "AES-256-GCM + Argon2id"}</span>
              </div>
            </div>
          </div>

          {/* Auto-Lock Idle Timeout Selector */}
          <div
            style={{
              borderRadius: 14,
              border: "1px solid rgba(24, 24, 27, 0.1)",
              backgroundColor: "#fbfafc",
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  backgroundColor: "rgba(184, 139, 42, 0.1)",
                  border: "1px solid rgba(184, 139, 42, 0.28)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#9f761d",
                }}
              >
                <Clock size={16} />
              </div>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 650, color: "#18181b" }}>
                  Idle Auto-Lock Timeout
                </div>
                <div style={{ fontSize: 12, color: "#646470", marginTop: 2 }}>
                  Automatically scrubs memory keys and restores the disguised screen after inactivity
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {timeoutFeedback && (
                <span style={{ fontSize: 11.5, color: "#237373", fontWeight: 600 }}>
                  {timeoutFeedback}
                </span>
              )}
              <select
                aria-label="Idle auto-lock timeout"
                value={autoLockSeconds}
                disabled={savingTimeout}
                onChange={(e) => void handleAutoLockChange(Number(e.target.value))}
                style={{
                  height: 35,
                  padding: "0 12px",
                  borderRadius: 9,
                  border: "1px solid rgba(24, 24, 27, 0.16)",
                  backgroundColor: "#ffffff",
                  color: "#18181b",
                  fontSize: 12.5,
                  fontWeight: 550,
                  cursor: savingTimeout ? "wait" : "pointer",
                  outline: "none",
                }}
              >
                {!presetMatches && (
                  <option value={autoLockSeconds}>{autoLockSeconds} seconds</option>
                )}
                {AUTO_LOCK_PRESETS.map((preset) => (
                  <option key={preset.seconds} value={preset.seconds}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Multi-Pass Secure Wipe Explanation */}
          <div
            style={{
              borderRadius: 14,
              border: "1px solid rgba(24, 24, 27, 0.1)",
              backgroundColor: "#fbfafc",
              padding: "14px 16px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <Flame size={16} style={{ color: "#e62733" }} />
                <span style={{ fontFamily: SERIF_FONT, fontSize: 14, fontWeight: 700, color: "#18181b" }}>
                  {wipePasses}-Pass Secure File Shredder
                </span>
              </div>
              <span
                style={{
                  fontSize: 11,
                  color: "#646470",
                  padding: "2px 9px",
                  borderRadius: 9999,
                  border: "1px solid rgba(24, 24, 27, 0.1)",
                  backgroundColor: "#ffffff",
                  fontWeight: 550,
                }}
              >
                Runs on Encrypt &amp; Shred Permanently
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 8,
              }}
            >
              {WIPE_PASS_STEPS.map((step) => (
                <div
                  key={step.pass}
                  style={{
                    padding: "8px 11px",
                    borderRadius: 9,
                    border: "1px solid rgba(184, 139, 42, 0.2)",
                    backgroundColor: "#ffffff",
                    fontSize: 12,
                    display: "flex",
                    alignItems: "baseline",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontWeight: 700,
                      color: "#b88b2a",
                      flexShrink: 0,
                    }}
                  >
                    {step.pass}
                  </span>
                  <span style={{ color: "#52525b", lineHeight: 1.4 }}>
                    {step.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Change Password(s) Form */}
          <form
            onSubmit={handlePasswordSubmit}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing && e.key === "Enter") {
                e.preventDefault();
              }
            }}
            style={{
              borderRadius: 14,
              border: "1px solid rgba(24, 24, 27, 0.1)",
              backgroundColor: "#fbfafc",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <KeyRound size={16} style={{ color: "#b88b2a" }} />
                <div>
                  <div style={{ fontFamily: SERIF_FONT, fontSize: 14, fontWeight: 700, color: "#18181b" }}>
                    {isDecoySession ? "Change Vault Password" : "Update Primary & Decoy Passwords"}
                  </div>
                  <div style={{ fontSize: 12, color: "#646470" }}>
                    {isDecoySession
                      ? "Re-wraps your active session master key with Argon2id"
                      : "Requires your current primary password; leave either new field empty to keep it unchanged"}
                  </div>
                </div>
              </div>

              <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                {capsLockOn && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#9f761d",
                      padding: "3px 8px",
                      borderRadius: 6,
                      border: "1px solid rgba(184, 139, 42, 0.34)",
                      backgroundColor: "rgba(184, 139, 42, 0.1)",
                    }}
                  >
                    Caps Lock is on
                  </span>
                )}
                <button
                  type="button"
                  className="hs-sec-press"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPasswords((v) => !v)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    height: 30,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(24, 24, 27, 0.12)",
                    backgroundColor: "#ffffff",
                    color: "#52525b",
                    fontSize: 11.5,
                    fontWeight: 550,
                    cursor: "pointer",
                  }}
                >
                  {showPasswords ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>{showPasswords ? "Hide" : "Show"}</span>
                </button>
              </div>
            </div>

            <SectionGoldDivider />

            <div>
              <label style={labelStyle}>
                {isDecoySession ? "Current Vault Password" : "Current Primary Password"}
              </label>
              <input
                className="hs-sec-input"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                onKeyDown={handleCapsKeyEvent}
                onKeyUp={handleCapsKeyEvent}
                placeholder="Enter current password"
                autoComplete="off"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="none"
                maxLength={512}
                style={inputStyle}
              />
            </div>

            {isDecoySession ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                }}
              >
                <div>
                  <label style={labelStyle}>New Vault Password</label>
                  <input
                    className="hs-sec-input"
                    type={showPasswords ? "text" : "password"}
                    value={newPrimaryPassword}
                    onChange={(e) => setNewPrimaryPassword(e.target.value)}
                    onKeyDown={handleCapsKeyEvent}
                    onKeyUp={handleCapsKeyEvent}
                    placeholder="Enter new password"
                    autoComplete="off"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    maxLength={512}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Confirm New Password</label>
                  <input
                    className="hs-sec-input"
                    type={showPasswords ? "text" : "password"}
                    value={confirmPrimaryPassword}
                    onChange={(e) => setConfirmPrimaryPassword(e.target.value)}
                    onKeyDown={handleCapsKeyEvent}
                    onKeyUp={handleCapsKeyEvent}
                    placeholder="Confirm new password"
                    autoComplete="off"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    maxLength={512}
                    style={inputStyle}
                  />
                </div>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 10,
                  }}
                >
                  <div>
                    <label style={labelStyle}>New Primary Password (optional)</label>
                    <input
                      className="hs-sec-input"
                      type={showPasswords ? "text" : "password"}
                      value={newPrimaryPassword}
                      onChange={(e) => setNewPrimaryPassword(e.target.value)}
                      onKeyDown={handleCapsKeyEvent}
                      onKeyUp={handleCapsKeyEvent}
                      placeholder="Leave blank to keep current"
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      maxLength={512}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Confirm Primary Password</label>
                    <input
                      className="hs-sec-input"
                      type={showPasswords ? "text" : "password"}
                      value={confirmPrimaryPassword}
                      onChange={(e) => setConfirmPrimaryPassword(e.target.value)}
                      onKeyDown={handleCapsKeyEvent}
                      onKeyUp={handleCapsKeyEvent}
                      placeholder="Repeat new primary password"
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      maxLength={512}
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 10,
                  }}
                >
                  <div>
                    <label style={labelStyle}>New Decoy Space Password (optional)</label>
                    <input
                      className="hs-sec-input"
                      type={showPasswords ? "text" : "password"}
                      value={newDecoyPassword}
                      onChange={(e) => setNewDecoyPassword(e.target.value)}
                      onKeyDown={handleCapsKeyEvent}
                      onKeyUp={handleCapsKeyEvent}
                      placeholder="Leave blank to keep current"
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      maxLength={512}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Confirm Decoy Password</label>
                    <input
                      className="hs-sec-input"
                      type={showPasswords ? "text" : "password"}
                      value={confirmDecoyPassword}
                      onChange={(e) => setConfirmDecoyPassword(e.target.value)}
                      onKeyDown={handleCapsKeyEvent}
                      onKeyUp={handleCapsKeyEvent}
                      placeholder="Repeat new decoy password"
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      maxLength={512}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </>
            )}

            {passwordResult && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "9px 12px",
                  borderRadius: 10,
                  border: passwordResult.ok
                    ? "1px solid rgba(42, 134, 134, 0.35)"
                    : "1px solid rgba(230, 39, 51, 0.3)",
                  backgroundColor: passwordResult.ok
                    ? "rgba(42, 134, 134, 0.09)"
                    : "rgba(230, 39, 51, 0.065)",
                  color: passwordResult.ok ? "#1e6666" : "#b41822",
                  fontSize: 12.5,
                  fontWeight: 550,
                }}
              >
                {passwordResult.ok ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertCircle size={15} />
                )}
                <span>{passwordResult.message}</span>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 2 }}>
              <button
                type="submit"
                className="hs-sec-press"
                disabled={passwordSubmitting}
                style={{
                  height: 36,
                  padding: "0 18px",
                  borderRadius: 9999,
                  border: "1.5px solid #b88b2a",
                  backgroundColor: "#18181b",
                  color: "#ffffff",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: passwordSubmitting ? "wait" : "pointer",
                  opacity: passwordSubmitting ? 0.65 : 1,
                  boxShadow: "0 4px 12px rgba(184, 139, 42, 0.2)",
                }}
              >
                {passwordSubmitting ? "Updating..." : "Save Password Changes"}
              </button>
            </div>
          </form>

          {/* Portable Encrypted Recovery Backup (.hseal) — hidden in decoy mode */}
          {!isDecoySession && (
            <div
              style={{
                borderRadius: 14,
                border: "1px solid rgba(24, 24, 27, 0.1)",
                backgroundColor: "#fbfafc",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontFamily: SERIF_FONT, fontSize: 14, fontWeight: 700, color: "#18181b" }}>
                    Portable Recovery Backup (.hseal)
                  </div>
                  <div style={{ fontSize: 12, color: "#646470", marginTop: 2 }}>
                    Hardware-independent AES-256-GCM archive protected by a recovery passphrase for migrating to another PC
                  </div>
                </div>
                <button
                  type="button"
                  className="hs-sec-press"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowRecoveryPw((v) => !v)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    height: 30,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(24, 24, 27, 0.12)",
                    backgroundColor: "#ffffff",
                    color: "#52525b",
                    fontSize: 11.5,
                    fontWeight: 550,
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {showRecoveryPw ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>{showRecoveryPw ? "Hide" : "Show"}</span>
                </button>
              </div>

              <SectionGoldDivider />

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: 12,
                }}
              >
                {/* Export .hseal Backup */}
                <div
                  style={{
                    padding: "13px",
                    borderRadius: 11,
                    border: "1px solid rgba(184, 139, 42, 0.22)",
                    backgroundColor: "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    gap: 9,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 650, color: "#18181b" }}>
                    Export Encrypted Backup
                  </div>
                  <input
                    className="hs-sec-input"
                    type={showRecoveryPw ? "text" : "password"}
                    value={exportRecoveryPw}
                    onChange={(e) => setExportRecoveryPw(e.target.value)}
                    onKeyDown={(e) => {
                      handleCapsKeyEvent(e);
                      if (e.nativeEvent.isComposing && e.key === "Enter") e.preventDefault();
                    }}
                    onKeyUp={handleCapsKeyEvent}
                    placeholder="Recovery passphrase"
                    autoComplete="off"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    maxLength={512}
                    style={inputStyle}
                  />
                  <input
                    className="hs-sec-input"
                    type={showRecoveryPw ? "text" : "password"}
                    value={exportRecoveryConfirm}
                    onChange={(e) => setExportRecoveryConfirm(e.target.value)}
                    onKeyDown={(e) => {
                      handleCapsKeyEvent(e);
                      if (e.nativeEvent.isComposing && e.key === "Enter") e.preventDefault();
                    }}
                    onKeyUp={handleCapsKeyEvent}
                    placeholder="Confirm recovery passphrase"
                    autoComplete="off"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    maxLength={512}
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    className="hs-sec-press"
                    disabled={backupBusy !== null}
                    onClick={async () => {
                      setShowRecoveryPw(false);
                      setBackupResult(null);
                      if ([...exportRecoveryPw].length < 6) {
                        setBackupResult({ ok: false, message: "Recovery passphrase must be at least 6 characters." });
                        return;
                      }
                      if (exportRecoveryPw !== exportRecoveryConfirm) {
                        setBackupResult({ ok: false, message: "Recovery passphrases do not match." });
                        return;
                      }
                      setBackupBusy("export");
                      try {
                        const destPath = await save({
                          title: "Save Encrypted Recovery Backup",
                          defaultPath: "heavenly-seal-backup.hseal",
                          filters: [{ name: "Heavenly Seal Backup", extensions: ["hseal"] }],
                        });
                        if (!destPath) return;
                        const report = await vaultApi.exportRecoveryBackup(
                          exportRecoveryPw,
                          destPath,
                          isDecoySession
                        );
                        setExportRecoveryPw("");
                        setExportRecoveryConfirm("");
                        setBackupResult({
                          ok: true,
                          message: report.message || `Exported ${report.file_count} item(s) to ${report.path}.`,
                        });
                      } catch (err: unknown) {
                        setBackupResult({ ok: false, message: formatVaultError(err) });
                      } finally {
                        setBackupBusy(null);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      height: 34,
                      padding: "0 14px",
                      borderRadius: 9999,
                      border: "1.5px solid #b88b2a",
                      backgroundColor: "#18181b",
                      color: "#ffffff",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: backupBusy !== null ? "wait" : "pointer",
                      opacity: backupBusy !== null ? 0.65 : 1,
                    }}
                  >
                    <Download size={13.5} style={{ color: "#f0cc75" }} />
                    <span>{backupBusy === "export" ? "Exporting..." : "Export .hseal Backup"}</span>
                  </button>
                </div>

                {/* Import .hseal Backup */}
                <div
                  style={{
                    padding: "13px",
                    borderRadius: 11,
                    border: "1px solid rgba(184, 139, 42, 0.22)",
                    backgroundColor: "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 9,
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 650, color: "#18181b" }}>
                      Restore From Backup
                    </div>
                    <input
                      className="hs-sec-input"
                      type={showRecoveryPw ? "text" : "password"}
                      value={importRecoveryPw}
                      onChange={(e) => setImportRecoveryPw(e.target.value)}
                      onKeyDown={(e) => {
                        handleCapsKeyEvent(e);
                        if (e.nativeEvent.isComposing && e.key === "Enter") e.preventDefault();
                      }}
                      onKeyUp={handleCapsKeyEvent}
                      placeholder="Backup recovery passphrase"
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      maxLength={512}
                      style={inputStyle}
                    />
                    <div style={{ fontSize: 11.5, color: "#646470", lineHeight: 1.4 }}>
                      Re-seals imported items under this machine&apos;s hardware-bound DPAPI master key.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hs-sec-press"
                    disabled={backupBusy !== null}
                    onClick={async () => {
                      setShowRecoveryPw(false);
                      setBackupResult(null);
                      if (!importRecoveryPw) {
                        setBackupResult({ ok: false, message: "Enter the backup recovery passphrase first." });
                        return;
                      }
                      setBackupBusy("import");
                      try {
                        const selected = await open({
                          multiple: false,
                          directory: false,
                          title: "Select Encrypted Recovery Backup (.hseal)",
                          filters: [{ name: "Heavenly Seal Backup", extensions: ["hseal"] }],
                        });
                        const backupPath = Array.isArray(selected)
                          ? selected[0] ?? null
                          : typeof selected === "string"
                            ? selected
                            : null;
                        if (!backupPath) return;
                        const report = await vaultApi.importRecoveryBackup(
                          backupPath,
                          importRecoveryPw,
                          isDecoySession
                        );
                        setImportRecoveryPw("");
                        onVaultImported?.(report.all_files);
                        setBackupResult({
                          ok: true,
                          message: report.message || `Imported ${report.imported_count} item(s).`,
                        });
                      } catch (err: unknown) {
                        setBackupResult({ ok: false, message: formatVaultError(err) });
                      } finally {
                        setBackupBusy(null);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      height: 34,
                      padding: "0 14px",
                      borderRadius: 9999,
                      border: "1.5px solid #18181b",
                      backgroundColor: "#ffffff",
                      color: "#18181b",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: backupBusy !== null ? "wait" : "pointer",
                      opacity: backupBusy !== null ? 0.65 : 1,
                    }}
                  >
                    <Upload size={13.5} style={{ color: "#b88b2a" }} />
                    <span>{backupBusy === "import" ? "Importing..." : "Import .hseal Backup"}</span>
                  </button>
                </div>
              </div>

              {backupResult && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: 10,
                    border: backupResult.ok
                      ? "1px solid rgba(42, 134, 134, 0.35)"
                      : "1px solid rgba(230, 39, 51, 0.3)",
                    backgroundColor: backupResult.ok
                      ? "rgba(42, 134, 134, 0.09)"
                      : "rgba(230, 39, 51, 0.065)",
                    color: backupResult.ok ? "#1e6666" : "#b41822",
                    fontSize: 12.5,
                    fontWeight: 550,
                  }}
                >
                  {backupResult.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                  <span>{backupResult.message}</span>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const ModalCornerFiligree: React.FC = () => {
  const base: React.CSSProperties = {
    position: "absolute",
    width: 16,
    height: 16,
    pointerEvents: "none",
    zIndex: 4,
  };
  const stroke = "1.5px solid rgba(184, 139, 42, 0.54)";
  return (
    <>
      <span aria-hidden="true" style={{ ...base, top: 8, left: 8, borderTop: stroke, borderLeft: stroke, borderTopLeftRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, top: 8, right: 8, borderTop: stroke, borderRight: stroke, borderTopRightRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, bottom: 8, left: 8, borderBottom: stroke, borderLeft: stroke, borderBottomLeftRadius: 5 }} />
      <span aria-hidden="true" style={{ ...base, bottom: 8, right: 8, borderBottom: stroke, borderRight: stroke, borderBottomRightRadius: 5 }} />
    </>
  );
};

const SectionGoldDivider: React.FC = () => (
  <div
    aria-hidden="true"
    style={{
      height: 1,
      width: "100%",
      background:
        "linear-gradient(90deg, rgba(184, 139, 42, 0.32) 0%, rgba(184, 139, 42, 0.12) 50%, rgba(184, 139, 42, 0.32) 100%)",
    }}
  />
);

const infoCardStyle: React.CSSProperties = {
  borderRadius: 12,
  border: "1px solid rgba(184, 139, 42, 0.22)",
  backgroundColor: "#fbfafc",
  padding: "13px 15px",
};

const infoHeaderStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  fontSize: 11.5,
  fontWeight: 650,
  color: "#52525b",
  marginBottom: 7,
};

const infoCaptionStyle: React.CSSProperties = {
  fontSize: 11.5,
  lineHeight: 1.4,
  color: "#767384",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11.5,
  fontWeight: 600,
  color: "#52525b",
  marginBottom: 5,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 36,
  padding: "0 12px",
  borderRadius: 9,
  border: "1px solid rgba(24, 24, 27, 0.15)",
  backgroundColor: "#ffffff",
  color: "#18181b",
  fontSize: 13,
  outline: "none",
};
