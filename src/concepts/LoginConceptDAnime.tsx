import React, { useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, KeyRound, Moon, Sun } from "lucide-react";
import conceptDLogo from "../assets/concept_d_logo.png";
import conceptDBackdropLight from "../assets/concept_d_backdrop.jpg";
import conceptDBackdropDark from "../assets/concept_d_backdrop_dark.jpg";

export interface LoginConceptDAnimeProps {
  mode?: "light" | "dark";
  onModeChange?: (mode: "light" | "dark") => void;
  onBackToDisguise?: () => void;
  onUnlockPreview?: (password: string) => void;
}

/**
 * Login Concept D — "Anime Grimoire Theme" (Collector's Edition Light & Midnight Dark):
 * Frieren-inspired Japanese editorial split screen with hairline gold astrolabe framing,
 * vertical diamond-bisected gold divider, ambient medallion backlight, and Sun/Moon toggle.
 */
export const LoginConceptDAnime: React.FC<LoginConceptDAnimeProps> = ({
  mode = "light",
  onModeChange,
  onBackToDisguise,
  onUnlockPreview,
}) => {
  const [activeMode, setActiveMode] = useState<"light" | "dark">(mode);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  const toggleMode = () => {
    const next = activeMode === "dark" ? "light" : "dark";
    setActiveMode(next);
    onModeChange?.(next);
  };

  const isDark = activeMode === "dark";
  const backdropSrc = isDark ? conceptDBackdropDark : conceptDBackdropLight;

  const theme = isDark
    ? {
        outerBg: "#121116",
        outerRingGold: "rgba(212, 175, 95, 0.24)",
        outerRingInk: "rgba(167, 139, 250, 0.14)",
        cardBg: "#121116",
        cardBorder: "1.5px solid rgba(212, 175, 95, 0.24)",
        cardShadow:
          "0 34px 88px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.05)",
        leftBg: "#121116",
        rightBg: "#09080c",
        inkPrimary: "#f4f2f8",
        inkMuted: "#9490a8",
        jpAccent: "#a78bfa",
        gold: "#d4af5f",
        goldSoft: "rgba(212, 175, 95, 0.34)",
        filigree: "rgba(212, 175, 95, 0.46)",
        dividerGrad:
          "linear-gradient(to bottom, transparent 4%, rgba(212, 175, 95, 0.52) 50%, transparent 96%)",
        inputBg: "#15141c",
        inputBorder: "1.5px solid rgba(212, 175, 95, 0.26)",
        inputShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.04)",
        ctaBg: "#f4f2f8",
        ctaText: "#121116",
        ctaBorder: "1.5px solid rgba(212, 175, 95, 0.52)",
        ctaShadow:
          "2px 2px 0 rgba(239, 43, 52, 0.46), 0 12px 26px rgba(0, 0, 0, 0.48)",
        logoBadgeBg: "#15141c",
        logoBadgeBorder: "1.5px solid #d4af5f",
        medallionBg: "#15141c",
        medallionBorder: "2px solid #d4af5f",
        medallionOuterRing: "1px solid rgba(212, 175, 95, 0.42)",
        medallionShadow:
          "0 20px 48px rgba(0, 0, 0, 0.72), 0 0 32px rgba(239, 43, 52, 0.22)",
        medallionBacklight:
          "radial-gradient(circle, rgba(239, 43, 52, 0.28) 0%, rgba(212, 175, 95, 0.14) 44%, transparent 72%)",
        rightVeil:
          "radial-gradient(circle at 50% 48%, rgba(21, 20, 28, 0.1) 0%, rgba(9, 8, 12, 0.34) 72%)",
        astrolabeOuter: "rgba(212, 175, 95, 0.58)",
        astrolabeInnerDash: "rgba(167, 139, 250, 0.3)",
        astrolabeInner: "rgba(212, 175, 95, 0.44)",
        pillBg: "rgba(21, 20, 28, 0.86)",
        pillBorder: "1px solid rgba(212, 175, 95, 0.38)",
        pillShadow: "0 8px 20px rgba(0, 0, 0, 0.42)",
        toggleBg: "rgba(21, 20, 28, 0.82)",
        toggleBorder: "1px solid rgba(212, 175, 95, 0.32)",
        toggleText: "#e5e0f0",
      }
    : {
        outerBg: "#f3f1f6",
        outerRingGold: "rgba(184, 139, 42, 0.26)",
        outerRingInk: "rgba(24, 24, 27, 0.1)",
        cardBg: "#ffffff",
        cardBorder: "1.5px solid rgba(24, 24, 27, 0.15)",
        cardShadow:
          "0 28px 74px rgba(24, 24, 27, 0.12), 0 6px 22px rgba(184, 139, 42, 0.09)",
        leftBg: "#ffffff",
        rightBg: "#f7f5fa",
        inkPrimary: "#18181b",
        inkMuted: "#646470",
        jpAccent: "#8b7ec8",
        gold: "#b88b2a",
        goldSoft: "rgba(184, 139, 42, 0.34)",
        filigree: "rgba(184, 139, 42, 0.48)",
        dividerGrad:
          "linear-gradient(to bottom, transparent 4%, rgba(184, 139, 42, 0.45) 50%, transparent 96%)",
        inputBg: "#f9f8fb",
        inputBorder: "1.5px solid rgba(184, 139, 42, 0.32)",
        inputShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        ctaBg: "#18181b",
        ctaText: "#ffffff",
        ctaBorder: "1.5px solid #18181b",
        ctaShadow:
          "2px 2px 0 rgba(230, 39, 51, 0.3), 0 10px 22px rgba(24, 24, 27, 0.14)",
        logoBadgeBg: "#ffffff",
        logoBadgeBorder: "1.5px solid #b88b2a",
        medallionBg: "#ffffff",
        medallionBorder: "2px solid #18181b",
        medallionOuterRing: "1px solid rgba(184, 139, 42, 0.48)",
        medallionShadow:
          "0 18px 42px rgba(24, 24, 27, 0.14), 0 0 28px rgba(184, 139, 42, 0.16)",
        medallionBacklight:
          "radial-gradient(circle, rgba(255, 255, 255, 0.94) 0%, rgba(200, 155, 60, 0.18) 50%, transparent 74%)",
        rightVeil:
          "radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.42) 0%, rgba(243, 241, 246, 0.14) 68%)",
        astrolabeOuter: "rgba(184, 139, 42, 0.48)",
        astrolabeInnerDash: "rgba(24, 24, 27, 0.18)",
        astrolabeInner: "rgba(184, 139, 42, 0.36)",
        pillBg: "rgba(255, 255, 255, 0.88)",
        pillBorder: "1px solid rgba(184, 139, 42, 0.38)",
        pillShadow: "0 4px 14px rgba(24, 24, 27, 0.06)",
        toggleBg: "rgba(255, 255, 255, 0.86)",
        toggleBorder: "1px solid rgba(24, 24, 27, 0.12)",
        toggleText: "#18181b",
      };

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
        backgroundColor: theme.outerBg,
        color: theme.inkPrimary,
      }}
    >
      {/* Soft dreamy wash of harmonized backdrop behind card */}
      <img
        src={backdropSrc}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          filter: isDark ? "blur(22px) brightness(0.75)" : "blur(22px) saturate(0.92)",
          opacity: isDark ? 0.5 : 0.42,
          transform: "scale(1.06)",
          display: "block",
          pointerEvents: "none",
        }}
      />

      {/* Delicate outer geometric grimoire rings behind card */}
      <svg
        viewBox="0 0 1200 800"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          opacity: 0.45,
        }}
      >
        <circle
          cx="600"
          cy="400"
          r="370"
          fill="none"
          stroke={theme.outerRingGold}
          strokeWidth="1"
        />
        <circle
          cx="600"
          cy="400"
          r="465"
          fill="none"
          stroke={theme.outerRingInk}
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      {/* Centered Collector's-Edition Split Card */}
      <section
        aria-label={`Unlock Grimoire Vault Concept D (${activeMode})`}
        className="hs-card-enter"
        style={{
          position: "relative",
          zIndex: 10,
          width: "min(920px, calc(100vw - 64px))",
          height: "min(560px, calc(100vh - 64px))",
          borderRadius: "22px",
          backgroundColor: theme.cardBg,
          border: theme.cardBorder,
          boxShadow: theme.cardShadow,
          display: "flex",
          overflow: "hidden",
        }}
      >
        {/* Left Panel (~44% width) */}
        <div
          style={{
            position: "relative",
            width: "44%",
            minWidth: "330px",
            height: "100%",
            backgroundColor: theme.leftBg,
            padding: "28px 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <CornerFiligree position="top-left" color={theme.filigree} />
          <CornerFiligree position="bottom-left" color={theme.filigree} />

          {/* Top Brand Row */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "50%",
                backgroundColor: theme.logoBadgeBg,
                border: theme.logoBadgeBorder,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <img
                src={conceptDLogo}
                alt=""
                draggable={false}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center",
                  display: "block",
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontFamily: 'Georgia, "Palatino Linotype", serif',
                  fontSize: "15px",
                  fontWeight: 700,
                  letterSpacing: "-0.015em",
                  color: theme.inkPrimary,
                  lineHeight: 1.15,
                }}
              >
                Heavenly Seal
              </span>
              <span
                style={{
                  fontSize: "10px",
                  letterSpacing: "0.14em",
                  color: theme.jpAccent,
                  fontWeight: 600,
                }}
              >
                封印保管庫
              </span>
            </div>
          </div>

          {/* Center Editorial Auth Form */}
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
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "8px",
                }}
              >
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    letterSpacing: "0.16em",
                    color: theme.gold,
                  }}
                >
                  ◆ GRIMOIRE SEAL ◆
                </span>
                <span
                  aria-hidden="true"
                  style={{
                    flex: 1,
                    height: "1px",
                    background: `linear-gradient(to right, ${theme.goldSoft}, transparent)`,
                  }}
                />
              </div>

              <h1
                style={{
                  margin: "0 0 6px 0",
                  fontFamily: 'Georgia, "Palatino Linotype", serif',
                  fontSize: "24px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: theme.inkPrimary,
                }}
              >
                Unlock Vault
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: "12.5px",
                  lineHeight: 1.5,
                  color: theme.inkMuted,
                }}
              >
                Present your seal passphrase to open the local encrypted archive.
              </p>
            </div>

            {/* Passphrase Field with Antique-Gold Border Shimmer & Key Icon */}
            <div style={{ position: "relative" }}>
              <KeyRound
                size={15}
                color={theme.gold}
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
                placeholder="Enter seal passphrase"
                aria-label="Seal passphrase"
                style={{
                  width: "100%",
                  height: "44px",
                  padding: "0 40px 0 38px",
                  borderRadius: "12px",
                  border: theme.inputBorder,
                  backgroundColor: theme.inputBg,
                  boxShadow: theme.inputShadow,
                  color: theme.inkPrimary,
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
                  color: theme.inkMuted,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {/* Tactile Pill CTA with Crimson Gem Dot */}
            <button
              type="submit"
              className="hs-btn-press"
              style={{
                width: "100%",
                height: "42px",
                marginTop: "2px",
                border: theme.ctaBorder,
                borderRadius: "var(--radius-pill)",
                backgroundColor: theme.ctaBg,
                color: theme.ctaText,
                fontSize: "13.5px",
                fontWeight: 600,
                letterSpacing: "-0.01em",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                cursor: "pointer",
                boxShadow: theme.ctaShadow,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "7px",
                  height: "7px",
                  transform: "rotate(45deg)",
                  borderRadius: "1.5px",
                  backgroundColor: "#ef2b34",
                  boxShadow: "0 0 6px rgba(239, 43, 52, 0.55)",
                }}
              />
              <span>Unlock Grimoire</span>
            </button>
          </form>

          {/* Bottom Back Link */}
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
                color: theme.inkMuted,
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} />
              <span>Back to status</span>
            </button>
          </div>
        </div>

        {/* Hairline Gold Split Divider with Tiny Centered ◆ Diamond */}
        <div
          aria-hidden="true"
          style={{
            position: "relative",
            width: "1px",
            height: "100%",
            background: theme.dividerGrad,
            flexShrink: 0,
            zIndex: 8,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              width: "7px",
              height: "7px",
              transform: "translate(-50%, -50%) rotate(45deg)",
              backgroundColor: theme.gold,
              boxShadow: `0 0 0 3px ${theme.cardBg}`,
            }}
          />
        </div>

        {/* Right Panel (~56% width): Harmonized Backdrop + Double-Ring Astrolabe + Chibi Key Medallion */}
        <div
          style={{
            flex: 1,
            height: "100%",
            position: "relative",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.rightBg,
          }}
        >
          <img
            src={backdropSrc}
            alt=""
            draggable={false}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
              display: "block",
              pointerEvents: "none",
            }}
          />

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              background: theme.rightVeil,
              pointerEvents: "none",
            }}
          />

          {/* Top-Right Sleek Light / Dark Sun-Moon Toggle Pill */}
          <button
            type="button"
            onClick={toggleMode}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            className="hs-btn-press"
            style={{
              position: "absolute",
              top: "18px",
              right: "28px",
              zIndex: 12,
              padding: "5px 11px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: theme.toggleBg,
              backdropFilter: "blur(10px)",
              border: theme.toggleBorder,
              color: theme.toggleText,
              fontSize: "11px",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              cursor: "pointer",
            }}
          >
            {isDark ? (
              <>
                <Sun size={12} color={theme.gold} />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon size={12} color={theme.gold} />
                <span>Dark</span>
              </>
            )}
          </button>

          <CornerFiligree position="top-right" color={theme.filigree} />
          <CornerFiligree position="bottom-right" color={theme.filigree} />

          {/* Fixed Square Concentric Stage (100% centered backlight + astrolabe + medallion) */}
          <div
            style={{
              position: "relative",
              width: "352px",
              height: "352px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {/* Ambient Radial Medallion Backlight Glow */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "340px",
                height: "340px",
                borderRadius: "50%",
                background: theme.medallionBacklight,
                pointerEvents: "none",
              }}
            />

            {/* Rich Double-Ring Antique-Gold Astrolabe Compass + 4 Cardinal ✦ Stars */}
            <svg
              viewBox="0 0 380 380"
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                pointerEvents: "none",
                filter: isDark
                  ? "drop-shadow(0 0 12px rgba(212, 175, 95, 0.25))"
                  : undefined,
              }}
            >
              <circle
                cx="190"
                cy="190"
                r="174"
                fill="none"
                stroke={theme.astrolabeOuter}
                strokeWidth="1.1"
              />
              <circle
                cx="190"
                cy="190"
                r="164"
                fill="none"
                stroke={theme.astrolabeInnerDash}
                strokeWidth="0.9"
                strokeDasharray="2.5 5"
              />
              <circle
                cx="190"
                cy="190"
                r="142"
                fill="none"
                stroke={theme.astrolabeInner}
                strokeWidth="1"
              />
              <circle
                cx="190"
                cy="190"
                r="122"
                fill="none"
                stroke={theme.astrolabeInnerDash}
                strokeWidth="0.8"
              />

              {/* 15-degree compass ticks */}
              {Array.from({ length: 24 }).map((_, idx) => {
                const deg = idx * 15;
                const isMajor = deg % 90 === 0;
                const isMid = deg % 45 === 0 && !isMajor;
                return (
                  <g key={deg} transform={`rotate(${deg} 190 190)`}>
                    <line
                      x1="190"
                      y1={isMajor ? 22 : isMid ? 24 : 26}
                      x2="190"
                      y2="34"
                      stroke={theme.astrolabeOuter}
                      strokeWidth={isMajor ? "1.35" : "0.85"}
                      opacity={isMajor ? 0.95 : isMid ? 0.72 : 0.45}
                    />
                  </g>
                );
              })}

              {/* 4 Cardinal 4-point Diamond Stars (✦) */}
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 190 190)`}>
                  <path
                    d="M 190 4 L 192.8 11.2 L 200 14 L 192.8 16.8 L 190 24 L 187.2 16.8 L 180 14 L 187.2 11.2 Z"
                    fill={theme.gold}
                    opacity="0.9"
                  />
                </g>
              ))}
            </svg>

            {/* Double-Rimmed Circular Chibi Key Medallion (dead-center concentric) */}
            <div
              style={{
                position: "relative",
                zIndex: 4,
                padding: "5px",
                borderRadius: "50%",
                border: theme.medallionOuterRing,
                boxShadow: theme.medallionShadow,
              }}
            >
              <div
                style={{
                  width: "190px",
                  height: "190px",
                  borderRadius: "50%",
                  backgroundColor: theme.medallionBg,
                  border: theme.medallionBorder,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <img
                  src={conceptDLogo}
                  alt="Heavenly Seal Grimoire Emblem"
                  draggable={false}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center",
                    display: "block",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Collector's-Edition Caption Pill cleanly below the outer ring */}
          <div
            style={{
              position: "relative",
              zIndex: 4,
              marginTop: "10px",
              padding: "6px 15px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: theme.pillBg,
              backdropFilter: "blur(8px)",
              border: theme.pillBorder,
              boxShadow: theme.pillShadow,
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "10.5px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: theme.inkPrimary,
            }}
          >
            <span style={{ color: theme.inkMuted }}>封印保管庫</span>
            <span style={{ color: theme.gold }}>◆</span>
            <span>AES-256 ARCHIVE</span>
          </div>
        </div>
      </section>
    </main>
  );
};

const CornerFiligree: React.FC<{
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  color: string;
}> = ({ position, color }) => {
  const posStyle: React.CSSProperties = {
    position: "absolute",
    width: "18px",
    height: "18px",
    pointerEvents: "none",
    zIndex: 5,
    ...(position.includes("top") ? { top: "14px" } : { bottom: "14px" }),
    ...(position.includes("left") ? { left: "14px" } : { right: "14px" }),
    borderColor: color,
    borderStyle: "solid",
    borderWidth: 0,
    ...(position === "top-left" && {
      borderTopWidth: "1.5px",
      borderLeftWidth: "1.5px",
    }),
    ...(position === "top-right" && {
      borderTopWidth: "1.5px",
      borderRightWidth: "1.5px",
    }),
    ...(position === "bottom-left" && {
      borderBottomWidth: "1.5px",
      borderLeftWidth: "1.5px",
    }),
    ...(position === "bottom-right" && {
      borderBottomWidth: "1.5px",
      borderRightWidth: "1.5px",
    }),
  };
  return <span aria-hidden="true" style={posStyle} />;
};
