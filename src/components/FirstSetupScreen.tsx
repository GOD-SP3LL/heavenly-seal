import React, { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  EyeOff,
  Eye,
  FolderOpen,
  RotateCcw,
  KeyRound,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Lock,
} from "lucide-react";
import appLogoClean from "../assets/app_logo_clean.png";
import { MascotPoseStage } from "../assets/MascotPoseStage";
import {
  vaultApi,
  formatVaultError,
  type SessionInitInfo,
} from "../types/vault";

export interface FirstSetupScreenProps {
  hardwareIdPreview: string;
  screenshotBlocked: boolean;
  onSetupComplete: (info: SessionInitInfo) => void;
}

interface StrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
}

function measurePasswordStrength(password: string): StrengthInfo {
  const len = [...password].length;
  if (len === 0) {
    return { score: 0, label: "", color: "#e4e4e7" };
  }

  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;

  if (len < 6 || (len < 8 && classes <= 1)) {
    return { score: 1, label: "Weak", color: "#c83b32" };
  }
  if (len >= 12 && classes >= 3) {
    return { score: 4, label: "Strong", color: "#1f7a5c" };
  }
  if (len >= 10 && classes >= 2) {
    return { score: 3, label: "Good", color: "#2a8686" };
  }
  return { score: 2, label: "Fair", color: "#c89b3c" };
}

/**
 * First-Launch Setup screen styled in a clean, minimal Light split layout:
 * crisp #ffffff 2-step form on the left, full-bleed animated 3-pose mascot
 * portrait with a refined frosted "How to Unlock" card at the bottom on the right.
 */
export const FirstSetupScreen: React.FC<FirstSetupScreenProps> = ({
  hardwareIdPreview: _hardwareIdPreview,
  screenshotBlocked: _screenshotBlocked,
  onSetupComplete,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [realPassword, setRealPassword] = useState("");
  const [realConfirm, setRealConfirm] = useState("");
  const [decoyPassword, setDecoyPassword] = useState("");
  const [decoyConfirm, setDecoyConfirm] = useState("");
  const [showReal, setShowReal] = useState(false);
  const [showDecoy, setShowDecoy] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [showStoragePicker, setShowStoragePicker] = useState(false);
  const [customVaultDir, setCustomVaultDir] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateCapsState = (
    e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent<HTMLInputElement>
  ) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    updateCapsState(e);
    if ((e.nativeEvent.isComposing || e.keyCode === 229) && e.key === "Enter") {
      e.preventDefault();
    }
  };

  const handleChooseFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose Vault Storage Directory (Optional)",
      });
      if (typeof selected === "string" && selected.length > 0) {
        setCustomVaultDir(selected);
      }
    } catch {
      // Keep default hidden system folder if dialog cancelled or unavailable
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    const nativeEvent = e.nativeEvent as unknown as { isComposing?: boolean };
    if (nativeEvent?.isComposing) return;

    if ([...realPassword].length < 6) {
      setErrorMsg("Primary password must be at least 6 characters.");
      return;
    }
    if (realPassword !== realConfirm) {
      setErrorMsg("Primary password confirmation does not match.");
      return;
    }
    setErrorMsg(null);
    setPasswordFocused(false);
    setShowReal(false);
    setStep(2);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nativeEvent = e.nativeEvent as unknown as { isComposing?: boolean };
    if (nativeEvent?.isComposing || submitting) return;

    if ([...decoyPassword].length < 6) {
      setErrorMsg("Decoy password must be at least 6 characters.");
      return;
    }
    if (decoyPassword !== decoyConfirm) {
      setErrorMsg("Decoy password confirmation does not match.");
      return;
    }
    if (realPassword === decoyPassword) {
      setErrorMsg(
        "Decoy password must be different from your primary password."
      );
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    setShowReal(false);
    setShowDecoy(false);

    try {
      const initInfo = await vaultApi.setupVault(
        realPassword,
        decoyPassword,
        customVaultDir
      );
      setRealPassword("");
      setRealConfirm("");
      setDecoyPassword("");
      setDecoyConfirm("");
      onSetupComplete(initInfo);
    } catch (err) {
      setErrorMsg(formatVaultError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const activePassword = step === 1 ? realPassword : decoyPassword;
  const activeConfirm = step === 1 ? realConfirm : decoyConfirm;
  const strength = measurePasswordStrength(activePassword);
  const hasEdgeSpaces =
    activePassword.length > 0 && activePassword !== activePassword.trim();
  const confirmHasEdgeSpaces =
    activeConfirm.length > 0 && activeConfirm !== activeConfirm.trim();

  return (
    <main
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: "var(--bg-shell)",
        color: "var(--ink-primary)",
        userSelect: "none",
      }}
    >
      {/* Subtle warm ambient shell gradient */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 72% 38%, rgba(142, 31, 48, 0.08), transparent 56%), radial-gradient(circle at 24% 72%, rgba(24, 24, 27, 0.04), transparent 52%)",
          pointerEvents: "none",
        }}
      />

      {/* Centered Split Setup Card */}
      <section
        aria-label="First-Time Heavenly Seal Setup"
        className="hs-enter"
        style={{
          position: "relative",
          zIndex: 10,
          width: "min(920px, calc(100vw - 64px))",
          height: "min(560px, calc(100vh - 64px))",
          borderRadius: "var(--radius-card)",
          backgroundColor: "#ffffff",
          border: "1px solid rgba(24, 24, 27, 0.12)",
          boxShadow: "0 26px 68px rgba(24, 24, 27, 0.12)",
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Left Panel (~44% width): Crisp #ffffff 2-Step Onboarding Form */}
        <div
          style={{
            position: "relative",
            width: "44%",
            minWidth: "330px",
            height: "100%",
            backgroundColor: "#ffffff",
            padding: "24px 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Top Brand + Step Indicator */}
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    backgroundColor: "#ffffff",
                    border: "1px solid rgba(24, 24, 27, 0.14)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <img
                    src={appLogoClean}
                    alt=""
                    draggable={false}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontFamily: "var(--font-serif)",
                      fontSize: "15px",
                      fontWeight: 700,
                      letterSpacing: "-0.015em",
                      color: "#18181b",
                      lineHeight: 1.15,
                    }}
                  >
                    Heavenly Seal
                  </span>
                  <span
                    style={{
                      fontSize: "10.5px",
                      color: "#646470",
                      fontWeight: 500,
                    }}
                  >
                    Local Vault Setup
                  </span>
                </div>
              </div>

              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: "var(--radius-pill)",
                  backgroundColor: "#f6f5f8",
                  border: "1px solid rgba(24, 24, 27, 0.10)",
                  color: "#52525b",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.02em",
                }}
              >
                Step {step} of 2
              </span>
            </div>

            {/* Clean GPU-Composited 2-Segment Step Progress */}
            <div style={{ display: "flex", gap: "6px" }}>
              <div
                style={{
                  flex: 1,
                  height: "2.5px",
                  borderRadius: "2px",
                  backgroundColor: "#18181b",
                }}
              />
              <div
                style={{
                  flex: 1,
                  height: "2.5px",
                  borderRadius: "2px",
                  backgroundColor: "rgba(24, 24, 27, 0.12)",
                  overflow: "hidden",
                }}
              >
                <div
                  className="hs-progress-fill"
                  style={{
                    transform: step === 2 ? "scaleX(1)" : "scaleX(0)",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Step 1: Primary Password */}
          {step === 1 ? (
            <form
              onSubmit={handleNextStep}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "11px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    color: "#8e1f30",
                    marginBottom: "4px",
                  }}
                >
                  PRIMARY PASSWORD
                </div>
                <h1
                  style={{
                    margin: "0 0 5px 0",
                    fontFamily: "var(--font-serif)",
                    fontSize: "22px",
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: "#18181b",
                  }}
                >
                  Primary Password
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: "12.5px",
                    lineHeight: 1.45,
                    color: "#646470",
                  }}
                >
                  Unlocks your real encrypted vault. Bound exclusively to this PC.
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <label
                    htmlFor="setup-real-pw"
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: "#3f3f46",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <KeyRound size={12} color="#646470" />
                    Real Vault Password
                  </label>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowReal((s) => !s)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      color: "#646470",
                      fontSize: "11.5px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      cursor: "pointer",
                    }}
                  >
                    {showReal ? <EyeOff size={12} /> : <Eye size={12} />}
                    {showReal ? "Hide" : "Show"}
                  </button>
                </div>

                <input
                  id="setup-real-pw"
                  type={showReal ? "text" : "password"}
                  value={realPassword}
                  maxLength={512}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => {
                    setPasswordFocused(false);
                    setCapsLockOn(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={updateCapsState}
                  onClick={updateCapsState}
                  onChange={(e) => {
                    setRealPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter primary password (min 6 chars)"
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  style={inputStyle}
                />

                {/* Non-blocking subtle password strength meter */}
                {strength.score > 0 && (
                  <PasswordStrengthBar strength={strength} />
                )}

                <input
                  type={showReal ? "text" : "password"}
                  value={realConfirm}
                  maxLength={512}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => {
                    setPasswordFocused(false);
                    setCapsLockOn(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={updateCapsState}
                  onClick={updateCapsState}
                  onChange={(e) => {
                    setRealConfirm(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Confirm primary password"
                  aria-label="Confirm primary password"
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  style={inputStyle}
                />

                <InputHintsRow
                  capsLockOn={capsLockOn}
                  hasEdgeSpaces={hasEdgeSpaces || confirmHasEdgeSpaces}
                />
              </div>

              {/* Collapsible Optional Vault Directory Picker */}
              <div
                style={{
                  borderRadius: "10px",
                  border: "1px solid rgba(24, 24, 27, 0.11)",
                  backgroundColor: "#f9f8fb",
                  overflow: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowStoragePicker((v) => !v)}
                  style={{
                    width: "100%",
                    background: "none",
                    border: "none",
                    padding: "8px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    color: "#52525b",
                    fontSize: "11.5px",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <FolderOpen size={13} color="#646470" />
                    Storage location (optional)
                  </span>
                  {showStoragePicker ? (
                    <ChevronDown size={13} />
                  ) : (
                    <ChevronRight size={13} />
                  )}
                </button>

                {showStoragePicker && (
                  <div
                    style={{
                      padding: "0 12px 10px 12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <span
                      title={customVaultDir ?? "Hidden System Cache (Recommended)"}
                      style={{
                        fontSize: "11px",
                        color: "#3f3f46",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        fontFamily: customVaultDir ? "var(--font-mono)" : "var(--font-sans)",
                      }}
                    >
                      {customVaultDir ?? "Hidden System Cache (Default)"}
                    </span>
                    <div style={{ display: "flex", gap: "5px", flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={handleChooseFolder}
                        className="hs-press"
                        style={{
                          border: "1px solid rgba(24, 24, 27, 0.14)",
                          borderRadius: "7px",
                          backgroundColor: "#ffffff",
                          color: "#18181b",
                          padding: "4px 9px",
                          fontSize: "11px",
                          fontWeight: 500,
                          cursor: "pointer",
                        }}
                      >
                        Browse
                      </button>
                      {customVaultDir && (
                        <button
                          type="button"
                          onClick={() => setCustomVaultDir(null)}
                          className="hs-press"
                          title="Reset to default hidden path"
                          style={{
                            border: "1px solid rgba(24, 24, 27, 0.12)",
                            borderRadius: "7px",
                            backgroundColor: "#ffffff",
                            color: "#646470",
                            padding: "4px 6px",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                        >
                          <RotateCcw size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div role="alert" style={errorBoxStyle}>
                  <AlertCircle size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                className="hs-press"
                style={primaryPillStyle}
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </button>
            </form>
          ) : (
            /* Step 2: Decoy Password */
            <form
              onSubmit={handleFinalSubmit}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "11px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    color: "#8e1f30",
                    marginBottom: "4px",
                  }}
                >
                  DECOY PASSWORD
                </div>
                <h1
                  style={{
                    margin: "0 0 5px 0",
                    fontFamily: "var(--font-serif)",
                    fontSize: "22px",
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: "#18181b",
                  }}
                >
                  Decoy Password
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: "12.5px",
                    lineHeight: 1.45,
                    color: "#646470",
                  }}
                >
                  Opens an isolated, clean empty vault if entered under pressure. Must differ from your primary password.
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <label
                    htmlFor="setup-decoy-pw"
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 600,
                      color: "#3f3f46",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Lock size={12} color="#646470" />
                    Empty-Space Password
                  </label>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowDecoy((s) => !s)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      color: "#646470",
                      fontSize: "11.5px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      cursor: "pointer",
                    }}
                  >
                    {showDecoy ? <EyeOff size={12} /> : <Eye size={12} />}
                    {showDecoy ? "Hide" : "Show"}
                  </button>
                </div>

                <input
                  id="setup-decoy-pw"
                  type={showDecoy ? "text" : "password"}
                  value={decoyPassword}
                  maxLength={512}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => {
                    setPasswordFocused(false);
                    setCapsLockOn(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={updateCapsState}
                  onClick={updateCapsState}
                  onChange={(e) => {
                    setDecoyPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Enter decoy password (min 6 chars)"
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  style={inputStyle}
                />

                {strength.score > 0 && (
                  <PasswordStrengthBar strength={strength} />
                )}

                <input
                  type={showDecoy ? "text" : "password"}
                  value={decoyConfirm}
                  maxLength={512}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => {
                    setPasswordFocused(false);
                    setCapsLockOn(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={updateCapsState}
                  onClick={updateCapsState}
                  onChange={(e) => {
                    setDecoyConfirm(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Confirm decoy password"
                  aria-label="Confirm decoy password"
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  style={inputStyle}
                />

                <InputHintsRow
                  capsLockOn={capsLockOn}
                  hasEdgeSpaces={hasEdgeSpaces || confirmHasEdgeSpaces}
                />
              </div>

              {errorMsg && (
                <div role="alert" style={errorBoxStyle}>
                  <AlertCircle size={14} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", marginTop: "2px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setPasswordFocused(false);
                    setShowDecoy(false);
                    setStep(1);
                  }}
                  className="hs-press"
                  style={{
                    height: "42px",
                    padding: "0 16px",
                    borderRadius: "var(--radius-pill)",
                    border: "1.5px solid rgba(24, 24, 27, 0.14)",
                    backgroundColor: "#ffffff",
                    color: "#3f3f46",
                    fontSize: "13px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    cursor: "pointer",
                  }}
                >
                  <ArrowLeft size={13} />
                  Back
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="hs-press"
                  style={{
                    ...primaryPillStyle,
                    flex: 1,
                    opacity: submitting ? 0.8 : 1,
                    cursor: submitting ? "wait" : "pointer",
                  }}
                >
                  {submitting ? "Creating Vault..." : "Save & Continue"}
                </button>
              </div>
            </form>
          )}

          <div
            style={{
              fontSize: "11px",
              color: "#8e8e9a",
              textAlign: "center",
            }}
          >
            Zero cloud recovery. Store both passwords safely.
          </div>
        </div>

        {/* Clean Hairline Split Divider */}
        <div
          aria-hidden="true"
          style={{
            width: "1px",
            height: "100%",
            backgroundColor: "rgba(24, 24, 27, 0.08)",
            flexShrink: 0,
          }}
        />

        {/* Right Panel (~56% width): Full-Bleed Animated Portrait + Minimal Frosted "How to Unlock" Card */}
        <div
          style={{
            flex: 1,
            height: "100%",
            position: "relative",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: "16px 20px",
            backgroundColor: "#7d1928",
          }}
        >
          <MascotPoseStage
            isFocused={passwordFocused}
            hasValue={
              step === 1
                ? realPassword.length > 0 || realConfirm.length > 0
                : decoyPassword.length > 0 || decoyConfirm.length > 0
            }
            showPassword={step === 1 ? showReal : showDecoy}
          />

          {/* Subtle bottom contrast scrim leaving face & gold key 100% clear */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(to bottom, rgba(0, 0, 0, 0) 62%, rgba(28, 8, 12, 0.42) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* Minimal Frosted Glass "How to Unlock" Card */}
          <div
            style={{
              position: "relative",
              zIndex: 6,
              padding: "12px 15px",
              borderRadius: "14px",
              backgroundColor: "rgba(255, 255, 255, 0.80)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              border: "1px solid rgba(255, 255, 255, 0.56)",
              boxShadow: "0 14px 34px rgba(18, 8, 12, 0.22)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "7px",
              }}
            >
              <span
                style={{
                  fontSize: "12.5px",
                  fontWeight: 700,
                  letterSpacing: "-0.01em",
                  color: "#18181b",
                }}
              >
                How to Unlock
              </span>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: "9999px",
                  backgroundColor: "rgba(24, 24, 27, 0.07)",
                  fontSize: "9.5px",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.06em",
                  color: "#52525b",
                  fontWeight: 600,
                }}
              >
                SHOWN ONCE
              </span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                fontSize: "11.5px",
                lineHeight: 1.4,
                color: "#3f3f46",
              }}
            >
              <div>
                <span
                  style={{
                    color: "#8e1f30",
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                  }}
                >
                  1.{" "}
                </span>
                Dynamic error code in{" "}
                <strong style={{ color: "#18181b" }}>Support &rarr; BTC</strong>
              </div>
              <div>
                <span
                  style={{
                    color: "#8e1f30",
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                  }}
                >
                  2.{" "}
                </span>
                Enter{" "}
                <strong style={{ color: "#18181b" }}>
                  primary password twice consecutively
                </strong>
              </div>
              <div>
                <span
                  style={{
                    color: "#8e1f30",
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                  }}
                >
                  3.{" "}
                </span>
                <strong style={{ color: "#18181b" }}>4 wrong tries</strong>{" "}
                auto-wipe &bull;{" "}
                <strong style={{ color: "#18181b" }}>Decoy</strong> opens empty
                vault
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

const PasswordStrengthBar: React.FC<{ strength: StrengthInfo }> = ({
  strength,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
    }}
  >
    <div style={{ flex: 1, display: "flex", gap: "4px" }}>
      {[1, 2, 3, 4].map((segment) => (
        <div
          key={segment}
          style={{
            flex: 1,
            height: "3px",
            borderRadius: "9999px",
            backgroundColor:
              strength.score >= segment ? strength.color : "#e4e4e7",
          }}
        />
      ))}
    </div>
    <span
      style={{
        fontSize: "10.5px",
        fontWeight: 600,
        color: strength.color,
        minWidth: "42px",
        textAlign: "right",
      }}
    >
      {strength.label}
    </span>
  </div>
);

const InputHintsRow: React.FC<{
  capsLockOn: boolean;
  hasEdgeSpaces: boolean;
}> = ({ capsLockOn, hasEdgeSpaces }) => {
  if (!capsLockOn && !hasEdgeSpaces) return null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
      }}
    >
      {capsLockOn && (
        <div>
          <span
            role="status"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "2px 9px",
              borderRadius: "9999px",
              backgroundColor: "#f4f4f5",
              border: "1px solid #e4e4e7",
              color: "#52525b",
              fontSize: "10.5px",
              fontWeight: 500,
            }}
          >
            Caps Lock is on
          </span>
        </div>
      )}
      {hasEdgeSpaces && (
        <div
          role="status"
          style={{
            fontSize: "11px",
            lineHeight: 1.35,
            color: "#8a6518",
          }}
        >
          Leading or trailing spaces detected — keep them only if intentional.
        </div>
      )}
    </div>
  );
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: "41px",
  padding: "0 13px",
  borderRadius: "var(--radius-input)",
  border: "1.5px solid rgba(24, 24, 27, 0.14)",
  backgroundColor: "var(--bg-input)",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.9)",
  color: "#18181b",
  fontSize: "13px",
  outline: "none",
};

const primaryPillStyle: React.CSSProperties = {
  width: "100%",
  height: "42px",
  border: "1.5px solid #18181b",
  borderRadius: "var(--radius-pill)",
  backgroundColor: "#18181b",
  color: "#ffffff",
  fontSize: "13.5px",
  fontWeight: 600,
  letterSpacing: "-0.01em",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  cursor: "pointer",
  boxShadow: "0 10px 22px rgba(24, 24, 27, 0.12)",
};

const errorBoxStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "7px",
  padding: "8px 11px",
  borderRadius: "10px",
  backgroundColor: "var(--accent-crimson-soft)",
  border: "1px solid rgba(230, 39, 51, 0.30)",
  color: "#b41f2a",
  fontSize: "11.5px",
  lineHeight: 1.38,
};
