import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import type { LoginConceptProps } from "./LoginConceptB";

/**
 * Login Concept C — "Pure Stealth Obsidian Architectural Split":
 * Monochrome stealth aesthetic with matte #0d0d0f unlock panel paired against
 * a precision #121215 architectural hairline grid and oversized Prison Realm
 * wireframe watermark (zero bright colors).
 */
export const LoginConceptC: React.FC<LoginConceptProps> = ({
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
        backgroundColor: "#09090b",
      }}
    >
      {/* Subtle monochrome ambient vignette */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 68% 50%, rgba(255, 255, 255, 0.03) 0%, rgba(9, 9, 11, 0) 68%)",
          pointerEvents: "none",
        }}
      />

      <section
        aria-label="Unlock Vault Concept C"
        className="hs-card-enter"
        style={{
          position: "relative",
          zIndex: 10,
          width: "min(920px, calc(100vw - 64px))",
          height: "min(560px, calc(100vh - 64px))",
          borderRadius: "20px",
          border: "1px solid rgba(255, 255, 255, 0.095)",
          boxShadow: "0 34px 88px rgba(0, 0, 0, 0.8)",
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Left Panel (~44% width, pure matte #0d0d0f) */}
        <div
          style={{
            width: "44%",
            minWidth: "330px",
            height: "100%",
            backgroundColor: "#0d0d0f",
            padding: "30px 36px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Monochrome Brand Header */}
          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="14,2.5 24.5,8.5 24.5,19.5 14,25.5 3.5,19.5 3.5,8.5"
                stroke="#e5e7eb"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M3.5 8.5L14 14.5L24.5 8.5M14 14.5V25.5"
                stroke="#e5e7eb"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8.8 8.7Q14 5.6 19.2 8.7Q14 11.8 8.8 8.7Z"
                stroke="#e5e7eb"
                strokeWidth="1.2"
              />
              <circle cx="14" cy="8.7" r="1.3" fill="#e5e7eb" />
            </svg>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 600,
                letterSpacing: "-0.015em",
                color: "#f2f3f6",
              }}
            >
              Heavenly Seal
            </span>
          </div>

          {/* Unlock Form */}
          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              width: "100%",
              maxWidth: "312px",
              margin: "0 auto",
            }}
          >
            <div>
              <h1
                style={{
                  margin: "0 0 6px 0",
                  fontSize: "22px",
                  fontWeight: 600,
                  letterSpacing: "-0.025em",
                  color: "#f5f6f8",
                }}
              >
                Unlock Vault
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: "12.5px",
                  lineHeight: 1.48,
                  color: "#737782",
                }}
              >
                Enter your seal passphrase to initialize the local encrypted
                session.
              </p>
            </div>

            <div style={{ position: "relative" }}>
              <Lock
                size={14}
                color="#737782"
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: "15px",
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
                  padding: "0 42px 0 38px",
                  borderRadius: "var(--radius-pill)",
                  border: "1px solid rgba(255, 255, 255, 0.095)",
                  backgroundColor: "rgba(255, 255, 255, 0.04)",
                  color: "#f5f6f8",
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
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "28px",
                  height: "28px",
                  border: "none",
                  borderRadius: "50%",
                  background: "transparent",
                  color: "#7e828d",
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
                color: "#0d0d0f",
                fontSize: "13.5px",
                fontWeight: 600,
                letterSpacing: "-0.01em",
                cursor: "pointer",
              }}
            >
              Continue
            </button>
          </form>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={onBackToDisguise}
              className="hs-btn-press"
              style={{
                background: "none",
                border: "none",
                padding: "4px 8px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#6e727c",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} />
              <span>Back to status</span>
            </button>
          </div>
        </div>

        {/* Right Panel (~56% width, refined #121215 architectural hairline grid + wireframe seal) */}
        <div
          aria-hidden="true"
          style={{
            flex: 1,
            height: "100%",
            backgroundColor: "#121215",
            borderLeft: "1px solid rgba(255, 255, 255, 0.075)",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {/* Radial architectural grid & oversized Prison Realm wireframe seal watermark */}
          <svg
            viewBox="0 0 500 500"
            style={{
              width: "100%",
              height: "100%",
              display: "block",
            }}
          >
            <defs>
              <radialGradient id="archFade" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.045" />
                <stop offset="65%" stopColor="#ffffff" stopOpacity="0.012" />
                <stop offset="100%" stopColor="#121215" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="250" cy="250" r="230" fill="url(#archFade)" />

            {/* Subtle concentric architectural rings */}
            <circle
              cx="250"
              cy="250"
              r="110"
              fill="none"
              stroke="rgba(255, 255, 255, 0.045)"
              strokeWidth="1"
            />
            <circle
              cx="250"
              cy="250"
              r="168"
              fill="none"
              stroke="rgba(255, 255, 255, 0.038)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <circle
              cx="250"
              cy="250"
              r="224"
              fill="none"
              stroke="rgba(255, 255, 255, 0.025)"
              strokeWidth="1"
            />

            {/* Precision axis hairlines */}
            <line
              x1="250"
              y1="16"
              x2="250"
              y2="484"
              stroke="rgba(255, 255, 255, 0.032)"
              strokeWidth="1"
            />
            <line
              x1="16"
              y1="250"
              x2="484"
              y2="250"
              stroke="rgba(255, 255, 255, 0.032)"
              strokeWidth="1"
            />
            <line
              x1="70"
              y1="146"
              x2="430"
              y2="354"
              stroke="rgba(255, 255, 255, 0.024)"
              strokeWidth="1"
            />
            <line
              x1="430"
              y1="146"
              x2="70"
              y2="354"
              stroke="rgba(255, 255, 255, 0.024)"
              strokeWidth="1"
            />

            {/* Crisp oversized monochrome Prison Realm wireframe seal */}
            <g transform="translate(250, 250)">
              <polygon
                points="0,-96 83,-48 83,48 0,96 -83,48 -83,-48"
                fill="rgba(255, 255, 255, 0.015)"
                stroke="rgba(255, 255, 255, 0.16)"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M -83,-48 L 0,0 L 83,-48 M 0,0 L 0,96"
                fill="none"
                stroke="rgba(255, 255, 255, 0.15)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Top face watchful eye */}
              <path
                d="M -42,-48 Q 0,-75 42,-48 Q 0,-21 -42,-48 Z"
                fill="none"
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <circle
                cx="0"
                cy="-48"
                r="14"
                fill="none"
                stroke="rgba(255, 255, 255, 0.18)"
                strokeWidth="1.2"
              />
              <circle cx="0" cy="-48" r="4.5" fill="rgba(255, 255, 255, 0.34)" />
            </g>
          </svg>
        </div>
      </section>
    </main>
  );
};
