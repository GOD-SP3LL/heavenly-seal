import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import loginSceneBg from "../assets/login_scene_bg.jpg";
import { PrisonRealmEmblem } from "../assets/PrisonRealmEmblem";

export interface LoginConceptProps {
  onBackToDisguise?: () => void;
  onUnlockPreview?: (password: string) => void;
}

/**
 * Login Concept B — "Centered Raycast / macOS Floating Glass Card":
 * Full-bleed darkened & subtly blurred sunset background with a sleek centered
 * vertical obsidian frosted-glass card, top Prison Realm emblem, and clean pill CTA.
 */
export const LoginConceptB: React.FC<LoginConceptProps> = ({
  onBackToDisguise,
  onUnlockPreview,
}) => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUnlockPreview?.(password);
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
        backgroundColor: "#0a0a0c",
      }}
    >
      {/* Full-bleed darkened & subtly blurred sunset scene */}
      <img
        src={loginSceneBg}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
          filter: "brightness(0.42) saturate(0.84) blur(14px)",
          transform: "scale(1.06)",
          display: "block",
          pointerEvents: "none",
        }}
      />

      {/* Deep ambient vignette */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 48%, rgba(12, 12, 16, 0.22) 0%, rgba(6, 7, 10, 0.72) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Centered Vertical Floating Glass Card */}
      <section
        aria-label="Unlock Vault Concept B"
        className="hs-card-enter"
        style={{
          position: "relative",
          zIndex: 10,
          width: "400px",
          maxWidth: "calc(100vw - 48px)",
          borderRadius: "22px",
          backgroundColor: "rgba(15, 16, 20, 0.74)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: "1px solid rgba(255, 255, 255, 0.13)",
          boxShadow:
            "0 34px 86px rgba(0, 0, 0, 0.74), inset 0 1px 0 rgba(255, 255, 255, 0.11)",
          padding: "34px 32px 26px 32px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <PrisonRealmEmblem size={46} glow />

        <h1
          style={{
            margin: "18px 0 6px 0",
            fontSize: "21px",
            fontWeight: 600,
            letterSpacing: "-0.025em",
            color: "#f6f7f9",
            textAlign: "center",
          }}
        >
          Unlock Vault
        </h1>

        <p
          style={{
            margin: "0 0 22px 0",
            fontSize: "12.5px",
            lineHeight: 1.48,
            color: "#9aa0ac",
            textAlign: "center",
            maxWidth: "280px",
          }}
        >
          Enter your seal passphrase to unlock local encrypted storage.
        </p>

        <form
          onSubmit={handleSubmit}
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ position: "relative" }}>
            <Lock
              size={14}
              color="#7f8592"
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
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Passphrase"
              aria-label="Seal passphrase"
              style={{
                width: "100%",
                height: "43px",
                padding: "0 40px 0 36px",
                borderRadius: "11px",
                border: "1px solid rgba(255, 255, 255, 0.11)",
                backgroundColor: "rgba(255, 255, 255, 0.055)",
                color: "#f6f7f9",
                fontSize: "13.5px",
                outline: "none",
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide passphrase" : "Show passphrase"}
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
                color: "#888e9b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <button
            type="submit"
            className="hs-btn-press"
            style={{
              width: "100%",
              height: "41px",
              marginTop: "2px",
              border: "none",
              borderRadius: "var(--radius-pill)",
              backgroundColor: "#ffffff",
              color: "#111113",
              fontSize: "13.5px",
              fontWeight: 600,
              letterSpacing: "-0.01em",
              cursor: "pointer",
              boxShadow: "0 10px 24px rgba(0, 0, 0, 0.36)",
            }}
          >
            Continue
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToDisguise}
          className="hs-btn-press"
          style={{
            marginTop: "20px",
            background: "none",
            border: "none",
            padding: "4px 8px",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            color: "#8b909b",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          <ArrowLeft size={13} />
          <span>Back to status</span>
        </button>
      </section>
    </main>
  );
};
