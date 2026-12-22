import React, { useState } from "react";
import { Check, ExternalLink, Github } from "lucide-react";
import { vaultApi } from "../types/vault";
import { SelfSolvingRubiksCube } from "./SelfSolvingRubiksCube";

/** Developer GitHub profile verified via gh auth status. */
const DEV_GITHUB_HANDLE = "GOD-SP3LL";
const DEV_GITHUB_URL = `https://github.com/${DEV_GITHUB_HANDLE}`;

/**
 * Stacked luminous dark-glass About showcase card with a downward warm
 * amber/ivory light cast, glowing white side arcs, bespoke wireframe
 * Heavenly Seal cube/keyhole blueprint emblem, `v1.0.0` version tag, and a
 * real clickable GitHub developer link opening in the default OS browser.
 */
export const AboutCardShowcase: React.FC = () => {
  const [openedFeedback, setOpenedFeedback] = useState(false);

  const handleOpenGithub = async () => {
    try {
      await vaultApi.openDeveloperGithub();
      setOpenedFeedback(true);
      window.setTimeout(() => setOpenedFeedback(false), 1800);
    } catch {
      try {
        await navigator.clipboard?.writeText(DEV_GITHUB_URL);
      } catch {
        // Ignore clipboard unavailability.
      }
      setOpenedFeedback(true);
      window.setTimeout(() => setOpenedFeedback(false), 1800);
    }
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        minHeight: "460px",
        borderRadius: "20px",
        backgroundColor: "#1d1d1f",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: "46px 24px 44px 24px",
        userSelect: "none",
      }}
    >
      {/* Soft Downward Amber/Ivory Ambient Light Cast spilled onto the card stack */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "12px",
          left: "50%",
          transform: "translateX(-50%)",
          width: "360px",
          height: "240px",
          background:
            "radial-gradient(ellipse at 50% 6%, rgba(255, 224, 175, 0.34) 0%, rgba(255, 198, 128, 0.14) 38%, rgba(255, 180, 100, 0.00) 74%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />

      {/* Luminous Warm Horizontal Light Bar */}
      <div
        aria-hidden="true"
        style={{
          position: "relative",
          zIndex: 3,
          width: "256px",
          height: "3px",
          marginBottom: "22px",
          borderRadius: "999px",
          background:
            "linear-gradient(90deg, rgba(255,214,158,0.35) 0%, #fffaf0 50%, rgba(255,214,158,0.35) 100%)",
          boxShadow:
            "0 0 16px rgba(255, 220, 160, 0.92), 0 6px 36px rgba(255, 200, 126, 0.62)",
        }}
      />

      {/* Stacked Card Container */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "292px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Luminous Curved White Arc — Left Edge */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "-28px",
            top: "54%",
            width: "96px",
            height: "136px",
            borderRadius: "50%",
            border: "2px solid transparent",
            borderLeftColor: "#ffffff",
            transform: "translateY(-50%) rotate(-12deg)",
            boxShadow: "-8px 0 24px rgba(255, 255, 255, 0.45)",
          }}
        />

        {/* Luminous Curved White Arc — Right Edge */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            right: "-28px",
            top: "40%",
            width: "88px",
            height: "126px",
            borderRadius: "50%",
            border: "2px solid transparent",
            borderRightColor: "#ffffff",
            transform: "translateY(-50%) rotate(14deg)",
            boxShadow: "8px 0 22px rgba(255, 255, 255, 0.38)",
          }}
        />

        {/* Back Angled Stacked Glass Card 1 */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "22px",
            backgroundColor: "rgba(255, 255, 255, 0.045)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            transform: "translate3d(-14px, -7px, 0) rotate(-4.5deg)",
          }}
        />

        {/* Back Angled Stacked Glass Card 2 */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "22px",
            backgroundColor: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(255, 255, 255, 0.09)",
            transform: "translate3d(14px, 5px, 0) rotate(4deg)",
          }}
        />

        {/* Front Main Dark Glass Card with Top Rim Glow Spill */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            width: "100%",
            borderRadius: "22px",
            background:
              "radial-gradient(ellipse at 50% -8%, rgba(255, 220, 165, 0.28) 0%, rgba(255, 198, 128, 0.09) 34%, rgba(22, 22, 25, 0.96) 66%), linear-gradient(170deg, #242428 0%, #111114 100%)",
            border: "1px solid rgba(255, 232, 196, 0.18)",
            boxShadow:
              "0 26px 60px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 238, 205, 0.40)",
            padding: "18px 20px 22px 20px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            color: "#f4f4f5",
          }}
        >
          {/* Floating Micro Toast */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "flex-start",
            }}
          >
            <div
              style={{
                padding: "8px 10px",
                borderRadius: "10px",
                backgroundColor: "rgba(255, 248, 236, 0.08)",
                border: "1px solid rgba(255, 235, 204, 0.15)",
                fontSize: "10px",
                lineHeight: 1.38,
                color: "rgba(255, 250, 242, 0.90)",
                maxWidth: "180px",
              }}
            >
              Local-first desktop app with zero cloud telemetry.
            </div>
          </div>

          {/* Self-Solving 3D Rubik's Cube + Version Tag */}
          <div
            style={{
              position: "relative",
              height: "126px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <SelfSolvingRubiksCube />

            <span
              style={{
                position: "absolute",
                right: "10px",
                bottom: "6px",
                padding: "2px 7px",
                borderRadius: "4px",
                backgroundColor: "#facc15",
                color: "#18181b",
                fontSize: "9.5px",
                fontWeight: 800,
              }}
            >
              v1.0.0
            </span>
          </div>

          {/* Title + Copy + Clickable Developer GitHub Link */}
          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            <h3
              style={{
                margin: 0,
                fontFamily: "var(--font-sans)",
                fontSize: "17px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: "#ffffff",
              }}
            >
              Private by Design
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: "11.5px",
                lineHeight: 1.48,
                color: "rgba(244, 244, 245, 0.60)",
              }}
            >
              Heavenly Seal keeps every encrypted file, key, and check strictly
              offline on your own PC.
            </p>

            <div
              style={{
                marginTop: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <button
                type="button"
                onClick={() => void handleOpenGithub()}
                title={`Open ${DEV_GITHUB_URL}`}
                className="hs-hover-lift"
                style={{
                  height: "32px",
                  padding: "0 13px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(255, 255, 255, 0.22)",
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.06) 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 6px 14px rgba(0, 0, 0, 0.34)",
                  color: "#ffffff",
                  fontSize: "11px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                }}
              >
                <Github size={12.5} aria-hidden="true" />
                <span>
                  {openedFeedback ? "Opening GitHub..." : `@${DEV_GITHUB_HANDLE}`}
                </span>
                {openedFeedback ? (
                  <Check size={11.5} color="#86efac" aria-hidden="true" />
                ) : (
                  <ExternalLink
                    size={10.5}
                    style={{ opacity: 0.7 }}
                    aria-hidden="true"
                  />
                )}
              </button>

              <span
                style={{
                  fontSize: "10px",
                  color: "rgba(244, 244, 245, 0.44)",
                }}
              >
                Developer
              </span>
            </div>
          </div>
        </div>
      </div>

      <span
        style={{
          position: "relative",
          zIndex: 2,
          marginTop: "24px",
          fontSize: "11px",
          color: "rgba(244, 244, 245, 0.46)",
        }}
      >
        All files, keys, and previews stay 100% offline.
      </span>
    </div>
  );
};
