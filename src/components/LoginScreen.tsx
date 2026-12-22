import React, { useState, useRef } from "react";
import { Eye, EyeOff, ArrowLeft, KeyRound, Lock, AlertCircle } from "lucide-react";
import appLogoClean from "../assets/app_logo_clean.png";
import { MascotPoseStage } from "../assets/MascotPoseStage";
import { vaultApi, formatVaultError, type AuthResult } from "../types/vault";

export interface LoginScreenProps {
  onAuthenticated: (result: AuthResult) => void;
  onBackToDisguise: () => void;
}

/**
 * Screen 3: Clean Light Split Login Screen (mirrored to match FirstSetupScreen).
 * Matte #ffffff unlock form on the left paired with the full-bleed animated
 * 3-pose mascot portrait (idle -> cover -> peek) on the right.
 */
export const LoginScreen: React.FC<LoginScreenProps> = ({
  onAuthenticated,
  onBackToDisguise,
}) => {
  const [password, setPassword] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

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

  const triggerFailure = (msg: string) => {
    setErrorMessage(msg);
    setPassword("");
    setShowPassword(false);
    setShakeCount((c) => c + 1);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nativeEvent = e.nativeEvent as unknown as { isComposing?: boolean };
    if (nativeEvent?.isComposing || submitting) return;

    if (!password) {
      triggerFailure("Please enter your password.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setShowPassword(false);

    try {
      const result = await vaultApi.authenticateVault(password);
      if (result.status === "WrongPassword") {
        // Displays the exact backend error naturally without revealing attempt limits or hints.
        triggerFailure(result.message || "Incorrect password. Please try again.");
        return;
      }

      setPassword("");
      setShowPassword(false);
      onAuthenticated(result);
    } catch (err) {
      triggerFailure(formatVaultError(err));
    } finally {
      setSubmitting(false);
    }
  };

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
      {/* Subtle ambient shell wash */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 72% 42%, rgba(142, 31, 48, 0.08), transparent 56%), radial-gradient(circle at 24% 68%, rgba(24, 24, 27, 0.04), transparent 52%)",
          pointerEvents: "none",
        }}
      />

      {/* Centered Split Login Card (Form Left, Portrait Right) */}
      <section
        aria-label="Unlock Heavenly Seal Vault"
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
        {/* Left Panel (~44% width, crisp #ffffff unlock panel) */}
        <div
          style={{
            position: "relative",
            width: "44%",
            minWidth: "330px",
            height: "100%",
            backgroundColor: "#ffffff",
            padding: "28px 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Top Brand Header */}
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
                Local Vault
              </span>
            </div>
          </div>

          {/* Center Clean Unlock Form */}
          <form
            key={shakeCount > 0 ? `shake-${shakeCount}` : "idle"}
            onSubmit={handleSubmit}
            className={shakeCount > 0 ? "hs-shake" : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              width: "100%",
              maxWidth: "312px",
              margin: "0 auto",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: "#8e1f30",
                  marginBottom: "6px",
                }}
              >
                UNLOCK VAULT
              </div>

              <h1
                style={{
                  margin: "0 0 6px 0",
                  fontFamily: "var(--font-serif)",
                  fontSize: "24px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: "#18181b",
                }}
              >
                Unlock Vault
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: "12.5px",
                  lineHeight: 1.5,
                  color: "#646470",
                }}
              >
                Enter your password to open the local encrypted archive.
              </p>
            </div>

            {/* Password Input + Caps Lock Status */}
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              <div style={{ position: "relative" }}>
                <KeyRound
                  size={15}
                  color="#646470"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "13px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    pointerEvents: "none",
                  }}
                />
                <input
                  ref={inputRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  maxLength={512}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => {
                    setIsFocused(false);
                    setCapsLockOn(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={updateCapsState}
                  onClick={updateCapsState}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter vault password"
                  aria-label="Vault password"
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  style={{
                    width: "100%",
                    height: "44px",
                    padding: "0 40px 0 38px",
                    borderRadius: "var(--radius-input)",
                    border: errorMessage
                      ? "1.5px solid rgba(230, 39, 51, 0.55)"
                      : "1.5px solid rgba(24, 24, 27, 0.14)",
                    backgroundColor: "var(--bg-input)",
                    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.9)",
                    color: "#18181b",
                    fontSize: "13.5px",
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                  style={{
                    position: "absolute",
                    right: "8px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: "28px",
                    height: "28px",
                    border: "none",
                    borderRadius: "7px",
                    background: "transparent",
                    color: "#646470",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {capsLockOn && (
                <div style={{ display: "flex", alignItems: "center" }}>
                  <span
                    role="status"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "2px 9px",
                      borderRadius: "9999px",
                      backgroundColor: "#f4f4f5",
                      border: "1px solid #e4e4e7",
                      color: "#52525b",
                      fontSize: "11px",
                      fontWeight: 500,
                    }}
                  >
                    Caps Lock is on
                  </span>
                </div>
              )}
            </div>

            {/* Subtle Error Banner (natural, zero attempt limits or hints) */}
            {errorMessage && (
              <div
                role="alert"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "9px 11px",
                  borderRadius: "10px",
                  backgroundColor: "var(--accent-crimson-soft)",
                  border: "1px solid rgba(230, 39, 51, 0.30)",
                  color: "#b41f2a",
                  fontSize: "12px",
                  lineHeight: 1.38,
                }}
              >
                <AlertCircle size={14} style={{ flexShrink: 0 }} />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Primary Pill CTA */}
            <button
              type="submit"
              disabled={submitting}
              className="hs-press"
              style={{
                width: "100%",
                height: "42px",
                marginTop: "2px",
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
                gap: "8px",
                cursor: submitting ? "wait" : "pointer",
                opacity: submitting ? 0.8 : 1,
                boxShadow: "0 10px 22px rgba(24, 24, 27, 0.12)",
              }}
            >
              <Lock size={14} aria-hidden="true" />
              <span>{submitting ? "Unlocking..." : "Unlock Vault"}</span>
            </button>
          </form>

          {/* Bottom Back to Status Link */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => {
                setShowPassword(false);
                onBackToDisguise();
              }}
              className="hs-press"
              style={{
                background: "none",
                border: "none",
                padding: "4px 8px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#646470",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} />
              <span>Back to status</span>
            </button>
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

        {/* Right Panel (~56% width): Full-Bleed Animated Mascot Portrait + AES-256 Archive Pill */}
        <div
          style={{
            flex: 1,
            height: "100%",
            position: "relative",
            overflow: "hidden",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "flex-end",
            padding: "20px",
            backgroundColor: "#7d1928",
          }}
        >
          <MascotPoseStage
            isFocused={isFocused}
            hasValue={password.length > 0}
            showPassword={showPassword}
          />

          <div
            style={{
              position: "relative",
              zIndex: 4,
              padding: "6px 14px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: "rgba(255, 255, 255, 0.84)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid rgba(255, 255, 255, 0.56)",
              boxShadow: "0 6px 18px rgba(18, 8, 12, 0.16)",
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "0.02em",
              color: "#18181b",
            }}
          >
            AES-256 Archive
          </div>
        </div>
      </section>
    </main>
  );
};
