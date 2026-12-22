import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound } from "lucide-react";

export interface LoginConceptEProps {
  onBackToDisguise?: () => void;
  onUnlockPreview?: (password: string) => void;
}

/**
 * Login Concept E — "Swiss Industrial / Nothing OS × Prison Realm":
 * Matte carbon (#0a0a0b), technical dot-matrix & blueprint grid, bone-white
 * primary ink (#f5f5f4), and one surgical Signal Vermilion (#ff2d20) focal accent.
 */
export const LoginConceptE: React.FC<LoginConceptEProps> = ({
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
        backgroundColor: "#0a0a0b",
        backgroundImage:
          "radial-gradient(circle, rgba(255, 255, 255, 0.055) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
        color: "#f5f5f4",
      }}
    >
      {/* Outer Architectural Registration Crosshairs */}
      <RegistrationTick pos="top-left" />
      <RegistrationTick pos="top-right" />
      <RegistrationTick pos="bottom-left" />
      <RegistrationTick pos="bottom-right" />

      {/* Centered Swiss Industrial Split Card */}
      <section
        aria-label="Unlock Vault Concept E"
        className="hs-card-enter"
        style={{
          position: "relative",
          zIndex: 10,
          width: "min(920px, calc(100vw - 64px))",
          height: "min(560px, calc(100vh - 64px))",
          borderRadius: "10px",
          backgroundColor: "#0e0e10",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 32px 84px rgba(0, 0, 0, 0.82)",
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Left Panel (~44% width, matte #0e0e10) */}
        <div
          style={{
            width: "44%",
            minWidth: "330px",
            height: "100%",
            backgroundColor: "#0e0e10",
            padding: "28px 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Top Telemetry Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
              <span
                aria-hidden="true"
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "1.5px",
                  backgroundColor: "#ff2d20",
                  boxShadow: "0 0 8px rgba(255, 45, 32, 0.55)",
                }}
              />
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  color: "#f5f5f4",
                }}
              >
                SYS // SEAL-01
              </span>
            </div>

            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "10px",
                letterSpacing: "0.08em",
                color: "#73737c",
              }}
            >
              OFFLINE
            </span>
          </div>

          {/* Center Unlock Block */}
          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              width: "100%",
              maxWidth: "312px",
              margin: "0 auto",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "10px",
                  letterSpacing: "0.14em",
                  color: "#73737c",
                  marginBottom: "6px",
                }}
              >
                LOCAL AUTHENTICATION
              </div>

              <h1
                style={{
                  margin: "0 0 6px 0",
                  fontSize: "24px",
                  fontWeight: 600,
                  letterSpacing: "-0.03em",
                  color: "#f5f5f4",
                }}
              >
                Unlock Vault
              </h1>

              <p
                style={{
                  margin: 0,
                  fontSize: "12.5px",
                  lineHeight: 1.5,
                  color: "#73737c",
                }}
              >
                Enter passphrase to decrypt the hardware-bound local archive.
              </p>
            </div>

            {/* Clean Hairline Monospace Passphrase Input */}
            <div style={{ position: "relative" }}>
              <KeyRound
                size={14}
                color="#73737c"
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
                placeholder="PASSPHRASE"
                aria-label="Seal passphrase"
                style={{
                  width: "100%",
                  height: "44px",
                  padding: "0 40px 0 36px",
                  borderRadius: "6px",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                  backgroundColor: "#0a0a0b",
                  color: "#f5f5f4",
                  fontFamily: "var(--font-mono)",
                  fontSize: "12.5px",
                  letterSpacing: "0.04em",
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
                  borderRadius: "5px",
                  background: "transparent",
                  color: "#73737c",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            {/* Tactile Bone-White Industrial CTA */}
            <button
              type="submit"
              className="hs-btn-press"
              style={{
                width: "100%",
                height: "42px",
                marginTop: "2px",
                border: "1px solid #f5f5f4",
                borderRadius: "8px",
                backgroundColor: "#f5f5f4",
                color: "#0a0a0b",
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.09em",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                cursor: "pointer",
              }}
            >
              <span>AUTHENTICATE</span>
              <ArrowRight size={14} />
            </button>
          </form>

          {/* Bottom Return Link */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              type="button"
              onClick={onBackToDisguise}
              className="hs-btn-press"
              style={{
                background: "none",
                border: "none",
                padding: "4px 2px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#73737c",
                fontFamily: "var(--font-mono)",
                fontSize: "10.5px",
                letterSpacing: "0.08em",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={12} />
              <span>RETURN TO STATUS</span>
            </button>

            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "10px",
                letterSpacing: "0.08em",
                color: "#4d4d54",
              }}
            >
              v1.0.0
            </span>
          </div>
        </div>

        {/* Right Panel (~56% width, #111113 Swiss Blueprint Grid + Prison Realm Wireframe Diagram) */}
        <div
          aria-hidden="true"
          style={{
            flex: 1,
            height: "100%",
            backgroundColor: "#111113",
            borderLeft: "1px solid rgba(255, 255, 255, 0.09)",
            position: "relative",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Architectural Blueprint Grid + Wireframe Diagram */}
          <svg
            viewBox="0 0 520 560"
            style={{ width: "100%", height: "100%", display: "block" }}
          >
            <defs>
              <pattern
                id="swissGrid"
                width="26"
                height="26"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 26 0 L 0 0 0 26"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.032)"
                  strokeWidth="1"
                />
              </pattern>
              <radialGradient id="blueprintVignette" cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.03" />
                <stop offset="100%" stopColor="#111113" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="520" height="560" fill="url(#swissGrid)" />
            <rect width="520" height="560" fill="url(#blueprintVignette)" />

            {/* Subtle technical crosshairs & outer precision circles */}
            <circle
              cx="260"
              cy="280"
              r="182"
              fill="none"
              stroke="rgba(255, 255, 255, 0.055)"
              strokeWidth="1"
              strokeDasharray="2 6"
            />
            <circle
              cx="260"
              cy="280"
              r="140"
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
            />
            <line
              x1="40"
              y1="280"
              x2="480"
              y2="280"
              stroke="rgba(255, 255, 255, 0.045)"
              strokeWidth="1"
            />
            <line
              x1="260"
              y1="52"
              x2="260"
              y2="508"
              stroke="rgba(255, 255, 255, 0.045)"
              strokeWidth="1"
            />

            {/* Top-right & Bottom-right technical headers */}
            <text
              x="488"
              y="34"
              textAnchor="end"
              fill="#56565e"
              fontFamily="var(--font-mono)"
              fontSize="9.5"
              letterSpacing="0.14em"
            >
              UNIT // GOKUMONKYO-A1
            </text>
            <text
              x="488"
              y="532"
              textAnchor="end"
              fill="#56565e"
              fontFamily="var(--font-mono)"
              fontSize="9.5"
              letterSpacing="0.14em"
            >
              WIN-X64 // ZERO TELEMETRY
            </text>

            {/* Oversized Minimalist Prison Realm Isometric Wireframe Diagram */}
            <g transform="translate(260, 280)">
              <polygon
                points="0,-92 80,-46 80,46 0,92 -80,46 -80,-46"
                fill="rgba(17, 17, 19, 0.72)"
                stroke="#e7e7e5"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M -80,-46 L 0,0 L 80,-46 M 0,0 L 0,92"
                fill="none"
                stroke="#e7e7e5"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Subtle recessed wireframe inner facets */}
              <polygon
                points="0,-78 66,-40 0,-2 -66,-40"
                fill="none"
                stroke="rgba(255, 255, 255, 0.14)"
                strokeWidth="0.9"
              />

              {/* Watchful Eye + Surgical Signal Vermilion Focal Dot */}
              <path
                d="M -38,-44 Q 0,-68 38,-44 Q 0,-20 -38,-44 Z"
                fill="none"
                stroke="#e7e7e5"
                strokeWidth="1.45"
                strokeLinejoin="round"
              />
              <circle
                cx="0"
                cy="-44"
                r="13"
                fill="none"
                stroke="#e7e7e5"
                strokeWidth="1.2"
              />
              <circle cx="0" cy="-44" r="4.8" fill="#ff2d20" />
            </g>

            {/* Technical Leader Callouts */}
            <g fontFamily="var(--font-mono)" fontSize="9.5" letterSpacing="0.12em">
              {/* Callout 1: GOKUMONKYO */}
              <polyline
                points="196,214 156,174 84,174"
                fill="none"
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="1"
              />
              <circle cx="196" cy="214" r="2.2" fill="#ff2d20" />
              <text x="84" y="166" fill="#a1a1aa">
                GOKUMONKYO
              </text>

              {/* Callout 2: AES-256-GCM */}
              <polyline
                points="340,248 378,210 456,210"
                fill="none"
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="1"
              />
              <circle cx="340" cy="248" r="2.2" fill="#f5f5f4" />
              <text x="456" y="202" textAnchor="end" fill="#a1a1aa">
                AES-256-GCM
              </text>

              {/* Callout 3: OFFLINE */}
              <polyline
                points="318,348 358,388 456,388"
                fill="none"
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="1"
              />
              <circle cx="318" cy="348" r="2.2" fill="#f5f5f4" />
              <text x="456" y="380" textAnchor="end" fill="#a1a1aa">
                OFFLINE
              </text>
            </g>
          </svg>
        </div>
      </section>
    </main>
  );
};

const RegistrationTick: React.FC<{
  pos: "top-left" | "top-right" | "bottom-left" | "bottom-right";
}> = ({ pos }) => {
  const style: React.CSSProperties = {
    position: "absolute",
    width: "14px",
    height: "14px",
    pointerEvents: "none",
    ...(pos.includes("top") ? { top: "18px" } : { bottom: "18px" }),
    ...(pos.includes("left") ? { left: "18px" } : { right: "18px" }),
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "rgba(255, 255, 255, 0.2)",
    fontFamily: "var(--font-mono)",
    fontSize: "14px",
    lineHeight: 1,
  };
  return (
    <span aria-hidden="true" style={style}>
      +
    </span>
  );
};
