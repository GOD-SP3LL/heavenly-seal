import React, { useEffect, useState } from "react";
import supportMascot from "../assets/support_mascot.png";
import appLogoClean from "../assets/app_logo_clean.png";

export interface SplashScreenProps {
  /** True once backend initialization has completed. */
  isReady: boolean;
  /** Called after the exit fade finishes so App can unmount the overlay. */
  onFinished: () => void;
  /** Minimum display duration in ms for a calm, polished launch feel. */
  minDurationMs?: number;
}

const SPLASH_MARQUEE_UNIT =
  "HEAVENLY SEAL\u00A0\u00A0\u00A0\u00A0HEAVENLY SEAL\u00A0\u00A0\u00A0\u00A0";

/**
 * Full-screen branded launch splash screen matching the Support Me drawer
 * and Login/Setup portrait identity: crimson-burgundy dotted backdrop,
 * giant opposite-direction HEAVENLY SEAL marquee rows, hero mascot fading
 * cleanly into a dark wine lower vignette, and a hairline GPU scaleX bar.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  isReady,
  onFinished,
  minDurationMs = 1400,
}) => {
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinElapsed(true);
    }, minDurationMs);
    return () => window.clearTimeout(timer);
  }, [minDurationMs]);

  useEffect(() => {
    if (!isReady || !minElapsed || exiting) return;
    setExiting(true);
  }, [isReady, minElapsed, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const exitTimer = window.setTimeout(() => {
      onFinished();
    }, 320);
    return () => window.clearTimeout(exitTimer);
  }, [exiting, onFinished]);

  return (
    <div
      role="status"
      aria-label="Launching Heavenly Seal"
      className={exiting ? "hs-splash-exit" : undefined}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background:
          "linear-gradient(155deg, #741524 0%, #961e31 48%, #b5243a 100%)",
        color: "#ffffff",
        overflow: "hidden",
        userSelect: "none",
        contain: "layout style paint",
        backfaceVisibility: "hidden",
        pointerEvents: exiting ? "none" : "auto",
      }}
    >
      {/* Crisp subtle white polka-dot pattern matching the Support banner */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(rgba(255, 255, 255, 0.14) 1.3px, transparent 1.3px)",
          backgroundSize: "16px 16px",
          pointerEvents: "none",
        }}
      />

      {/* Soft radial depth spotlight behind the mascot */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 42%, rgba(255, 224, 210, 0.14) 0%, transparent 48%)",
          pointerEvents: "none",
        }}
      />

      {/* Giant 2-Line Opposite-Direction HEAVENLY SEAL Background Marquee */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: "0",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "18px",
          paddingBottom: "56px",
          pointerEvents: "none",
          zIndex: 1,
        }}
      >
        <div
          className="hs-marquee-row"
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(96px, 14vw, 172px)",
            fontWeight: 900,
            lineHeight: 0.88,
            letterSpacing: "-0.04em",
            color: "rgba(255, 255, 255, 0.34)",
            animationDuration: "24s",
          }}
        >
          <span>{SPLASH_MARQUEE_UNIT}</span>
          <span>{SPLASH_MARQUEE_UNIT}</span>
        </div>
        <div
          className="hs-marquee-row hs-marquee-reverse"
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(96px, 14vw, 172px)",
            fontWeight: 900,
            lineHeight: 0.88,
            letterSpacing: "-0.04em",
            color: "rgba(255, 255, 255, 0.22)",
            animationDuration: "24s",
            animationDelay: "-6s",
          }}
        >
          <span>{SPLASH_MARQUEE_UNIT}</span>
          <span>{SPLASH_MARQUEE_UNIT}</span>
        </div>
      </div>

      {/* Hero Mascot Cutout Centered with Seamless Bottom Fade */}
      <div
        className="hs-splash-art"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 2,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          paddingBottom: "58px",
          pointerEvents: "none",
        }}
      >
        <img
          src={supportMascot}
          alt="Heavenly Seal"
          draggable={false}
          style={{
            height: "min(76vh, 560px)",
            width: "auto",
            objectFit: "contain",
            display: "block",
            WebkitMaskImage:
              "linear-gradient(to bottom, #000000 78%, transparent 99%)",
            maskImage:
              "linear-gradient(to bottom, #000000 78%, transparent 99%)",
          }}
        />
      </div>

      {/* Smooth Wine Vignette along bottom edge for crisp HUD contrast */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 3,
          background:
            "linear-gradient(180deg, rgba(42, 6, 13, 0.08) 0%, rgba(42, 6, 13, 0.00) 52%, rgba(28, 4, 9, 0.62) 82%, rgba(18, 2, 6, 0.90) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Bottom Game-Style HUD: Wordmark Left + Status/Version Right + Full-Width Bar */}
      <div
        className="hs-splash-content"
        style={{
          position: "absolute",
          left: "44px",
          right: "44px",
          bottom: "32px",
          zIndex: 4,
          display: "flex",
          flexDirection: "column",
          gap: "13px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "13px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                border: "1.5px solid rgba(255, 232, 186, 0.45)",
                boxShadow: "0 8px 22px rgba(0, 0, 0, 0.32)",
                overflow: "hidden",
                backgroundColor: "#2c0911",
                flexShrink: 0,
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

            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: "var(--font-serif)",
                  fontSize: "28px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: "#fff8f1",
                  lineHeight: 1.05,
                  textShadow: "0 3px 14px rgba(0, 0, 0, 0.42)",
                }}
              >
                Heavenly Seal
              </h1>
              <span
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: "10.5px",
                  fontWeight: 600,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "rgba(255, 232, 198, 0.78)",
                }}
              >
                Local Archive
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "3px",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "11px",
                fontWeight: 500,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "rgba(255, 244, 232, 0.80)",
              }}
            >
              Starting up...
            </span>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "10.5px",
                letterSpacing: "0.06em",
                color: "rgba(255, 232, 198, 0.54)",
              }}
            >
              v1.0.0
            </span>
          </div>
        </div>

        {/* Material Design 3 Linear Progress Indicator (rounded capsule, gap, stop dot) */}
        <div
          aria-hidden="true"
          style={{
            position: "relative",
            width: "100%",
            height: "6px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          {/* Active rounded indicator bar */}
          <div
            className="hs-md3-active"
            style={{
              height: "6px",
              borderRadius: "9999px",
              background:
                "linear-gradient(90deg, #ffdadf 0%, #e6b868 62%, #fff3d6 100%)",
              boxShadow: "0 0 12px rgba(230, 184, 104, 0.36)",
              animationDuration: `${minDurationMs}ms`,
              flexShrink: 0,
            }}
          />

          {/* Inactive remaining track capsule with signature MD3 trailing stop dot */}
          <div
            style={{
              position: "relative",
              flex: 1,
              minWidth: "6px",
              height: "6px",
              borderRadius: "9999px",
              backgroundColor: "rgba(255, 248, 240, 0.24)",
              overflow: "hidden",
            }}
          >
            <span
              style={{
                position: "absolute",
                right: "1px",
                top: "50%",
                transform: "translateY(-50%)",
                width: "4px",
                height: "4px",
                borderRadius: "50%",
                backgroundColor: "#fff3d6",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
