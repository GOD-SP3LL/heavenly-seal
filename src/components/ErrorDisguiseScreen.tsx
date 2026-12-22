import React, { useState, useRef, useEffect } from "react";
import { Loader2, WifiOff, ArrowLeft } from "lucide-react";
import errorSceneBg from "../assets/error_scene_bg.jpg";
import errorVacuumArt from "../assets/error_vacuum_art.jpg";
import errorSharksBg from "../assets/error_sharks_bg.jpg";
import errCrtTv from "../assets/err_crt_tv.jpg";
import errorOctopusBg from "../assets/error_octopus_bg.jpg";
import appLogoClean from "../assets/app_logo_clean.png";
import { ErrorDigitsOverlay } from "../assets/ErrorSceneArtwork";
import { SupportDrawer } from "./SupportCard";
import { vaultApi, type SessionInitInfo } from "../types/vault";

export type DisguiseThemeId =
  | "retro-hill"
  | "vacuum"
  | "sharks"
  | "isometric-tv"
  | "octopus-lab";

const DISGUISE_THEMES: DisguiseThemeId[] = [
  "retro-hill",
  "vacuum",
  "sharks",
  "isometric-tv",
  "octopus-lab",
];

const THEME_STORAGE_KEY = "hs_disguise_theme_idx";

function readInitialThemeIndex(): number {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    const parsed = raw !== null ? Number.parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed % DISGUISE_THEMES.length;
    }
  } catch {
    // Ignore storage restriction and fall back to theme 0
  }
  return 0;
}

export interface ErrorDisguiseScreenProps {
  initInfo: SessionInitInfo;
  onUnlockLogin: () => void;
  onExitApp?: () => void;
  /** Optional override for visual verification; defaults to automatic launch/lock cycling. */
  forcedTheme?: DisguiseThemeId;
  /** Optional initial open state for the sidebar drawer (used in visual verification previews). */
  defaultSupportExpanded?: boolean;
}

type DiagnosticPhase = "idle" | "checking" | "failed";

/**
 * Screen 1: Multi-theme deceptive error disguise cycler.
 * Cycles cleanly across 5 distinct unobstructed error screens (`retro-hill`, `vacuum`,
 * `sharks`, `isometric-tv`, `octopus-lab`) on every launch or panic-lock, with a single
 * circular top-left app icon button that opens the background-matched Support Me sidebar.
 */
export const ErrorDisguiseScreen: React.FC<ErrorDisguiseScreenProps> = ({
  initInfo,
  onUnlockLogin,
  onExitApp,
  forcedTheme,
  defaultSupportExpanded = false,
}) => {
  const [themeIndex] = useState<number>(() => readInitialThemeIndex());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(defaultSupportExpanded);
  const [diagPhase, setDiagPhase] = useState<DiagnosticPhase>("idle");
  const [diagMessage, setDiagMessage] = useState<string>("");
  const timersRef = useRef<number[]>([]);

  const activeTheme: DisguiseThemeId =
    forcedTheme ?? DISGUISE_THEMES[themeIndex % DISGUISE_THEMES.length];

  // Advance persisted cycle index idempotently so next launch / panic-lock picks the next theme
  useEffect(() => {
    if (forcedTheme) return;
    try {
      const nextIdx = (themeIndex + 1) % DISGUISE_THEMES.length;
      window.localStorage.setItem(THEME_STORAGE_KEY, String(nextIdx));
    } catch {
      // Ignore storage write error
    }
  }, [themeIndex, forcedTheme]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const handleExitClick = () => {
    if (onExitApp) {
      onExitApp();
      return;
    }
    try {
      window.close();
    } catch {
      // Ignore outside desktop webview
    }
  };

  const handleRetryClick = () => {
    if (diagPhase === "checking") return;
    clearTimers();

    setDiagPhase("checking");
    setDiagMessage("Checking local interface & DNS route...");

    const t1 = window.setTimeout(() => {
      setDiagMessage("Probing upstream gateway...");
    }, 520);

    const t2 = window.setTimeout(() => {
      setDiagMessage("Waiting for remote handshake...");
    }, 1050);

    const t3 = window.setTimeout(() => {
      setDiagPhase("failed");
      setDiagMessage(
        `Offline (${initInfo.error_code} ${initInfo.error_title}) — outbound network unreachable.`
      );
    }, 1520);

    const t4 = window.setTimeout(() => {
      setDiagPhase("idle");
      setDiagMessage("");
    }, 4500);

    timersRef.current = [t1, t2, t3, t4];
  };

  const isLightTheme =
    activeTheme === "vacuum" ||
    activeTheme === "sharks" ||
    activeTheme === "isometric-tv";

  const topLeftMenuTrigger = (
    <button
      type="button"
      onClick={() => setSidebarOpen(true)}
      aria-label="Open menu"
      title="Menu"
      className="hs-hover-lift"
      style={{
        position: "absolute",
        top: "20px",
        left: "20px",
        zIndex: 25,
        width: "40px",
        height: "40px",
        padding: 0,
        borderRadius: "50%",
        border: isLightTheme
          ? "1.5px solid rgba(24, 24, 27, 0.14)"
          : "1.5px solid rgba(255, 255, 255, 0.22)",
        backgroundColor: isLightTheme ? "#ffffff" : "#1e1f24",
        boxShadow: isLightTheme
          ? "0 6px 18px rgba(15, 23, 42, 0.14)"
          : "0 8px 22px rgba(0, 0, 0, 0.44)",
        overflow: "hidden",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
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
    </button>
  );

  const diagPill = diagPhase !== "idle" && (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "absolute",
        top: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 25,
        padding: "8px 15px",
        borderRadius: "var(--radius-pill)",
        backgroundColor: isLightTheme
          ? diagPhase === "failed"
            ? "rgba(255, 245, 244, 0.94)"
            : "rgba(255, 255, 255, 0.92)"
          : diagPhase === "failed"
            ? "rgba(24, 16, 16, 0.9)"
            : "rgba(15, 16, 20, 0.86)",
        border: isLightTheme
          ? diagPhase === "failed"
            ? "1px solid rgba(200, 59, 50, 0.35)"
            : "1px solid rgba(15, 23, 42, 0.14)"
          : diagPhase === "failed"
            ? "1px solid rgba(224, 82, 56, 0.36)"
            : "1px solid rgba(255, 255, 255, 0.14)",
        color: isLightTheme
          ? diagPhase === "failed"
            ? "#b2342c"
            : "#1e293b"
          : diagPhase === "failed"
            ? "#f0b4a6"
            : "#dee1e7",
        fontFamily: "var(--font-mono)",
        fontSize: "11.5px",
        backdropFilter: "blur(10px)",
        boxShadow: isLightTheme
          ? "0 8px 24px rgba(15, 23, 42, 0.12)"
          : "0 10px 28px rgba(0, 0, 0, 0.45)",
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        whiteSpace: "nowrap",
      }}
    >
      {diagPhase === "checking" ? (
        <Loader2 size={13} className="hs-spin" aria-hidden="true" />
      ) : (
        <WifiOff
          size={13}
          color={isLightTheme ? "#c83b32" : "#e05238"}
          aria-hidden="true"
        />
      )}
      <span>{diagMessage}</span>
    </div>
  );

  const renderThemeScene = () => {
    // =======================================================================
    // THEME 1: Original Retro-Hill Landscape (`retro-hill`)
    // =======================================================================
    if (activeTheme === "retro-hill") {
      return (
        <main
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: "14px",
            background:
              "radial-gradient(circle at 50% 42%, #16171a 0%, #0b0b0c 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <section
            aria-label={`Network error ${initInfo.error_code}`}
            className="hs-card-enter"
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: "var(--radius-frame)",
              overflow: "hidden",
              backgroundColor: "var(--bg-disguise-frame)",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              boxShadow: "var(--shadow-frame)",
            }}
          >
            <img
              src={errorSceneBg}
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

            {topLeftMenuTrigger}

            <div
              style={{
                position: "absolute",
                top: "4.5%",
                right: "4.5%",
                width: "clamp(250px, 31%, 410px)",
                zIndex: 3,
                pointerEvents: "none",
              }}
            >
              <ErrorDigitsOverlay errorCode={initInfo.error_code} />
            </div>

            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(to bottom, rgba(10,11,13,0) 56%, rgba(10,11,13,0.72) 79%, rgba(10,11,13,0.96) 100%)",
                pointerEvents: "none",
                zIndex: 4,
              }}
            />

            <div
              style={{
                position: "absolute",
                left: "48px",
                right: "48px",
                bottom: "62px",
                zIndex: 5,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                pointerEvents: "none",
              }}
            >
              <p
                style={{
                  margin: 0,
                  textAlign: "center",
                  fontFamily: "var(--font-mono)",
                  fontSize: "12.5px",
                  lineHeight: 1.5,
                  letterSpacing: "0.015em",
                  color: "#d0ccc4",
                  textShadow: "0 2px 10px rgba(0, 0, 0, 0.85)",
                  maxWidth: "660px",
                }}
              >
                {initInfo.error_subtitle ||
                  "We're sorry. We can't connect to the outer reaches of the web right now."}
              </p>
            </div>

            {diagPill}

            <footer
              style={{
                position: "absolute",
                left: "28px",
                right: "28px",
                bottom: "18px",
                zIndex: 8,
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                fontSize: "11.5px",
                letterSpacing: "0.02em",
                color: "#888b92",
              }}
            >
              <span style={{ fontFamily: "var(--font-mono)", justifySelf: "start" }}>
                heavenly.seal
              </span>

              <button
                type="button"
                onClick={handleRetryClick}
                disabled={diagPhase === "checking"}
                style={{
                  justifySelf: "center",
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: diagPhase === "checking" ? "#d5d8df" : "#999ca4",
                  fontSize: "11.5px",
                  fontFamily: "var(--font-sans)",
                  cursor: diagPhase === "checking" ? "wait" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {diagPhase === "checking" && (
                  <Loader2 size={11} className="hs-spin" aria-hidden="true" />
                )}
                <span>
                  {diagPhase === "checking"
                    ? "Running network check..."
                    : "Head home or enjoy the view?"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExitClick}
                className="hs-btn-press"
                style={{
                  justifySelf: "end",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "5px 11px",
                  borderRadius: "var(--radius-pill)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  backgroundColor: "rgba(255, 255, 255, 0.055)",
                  color: "#c7cad1",
                  fontSize: "11px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                <ArrowLeft size={11} aria-hidden="true" />
                <span>Go back</span>
              </button>
            </footer>
          </section>
        </main>
      );
    }

    // =======================================================================
    // THEME 2: Vintage Cleaning / Vacuum (`vacuum`)
    // =======================================================================
    if (activeTheme === "vacuum") {
      return (
        <main
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: "20px",
            backgroundColor: "#f3f4f6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <section
            aria-label={`Error ${initInfo.error_code}`}
            className="hs-card-enter"
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: "16px",
              overflow: "hidden",
              backgroundColor: "#ffffff",
              border: "1px solid rgba(15, 23, 42, 0.06)",
              boxShadow: "0 24px 64px rgba(15, 23, 42, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "48px 7%",
            }}
          >
            {topLeftMenuTrigger}
            {diagPill}

            {/* Left Editorial Typography Block */}
            <div
              style={{
                position: "relative",
                zIndex: 6,
                maxWidth: "430px",
                marginBottom: "24px",
              }}
            >
              <h1
                style={{
                  margin: 0,
                  fontSize: "clamp(62px, 7.6vw, 88px)",
                  fontWeight: 900,
                  letterSpacing: "-0.04em",
                  lineHeight: 0.94,
                  color: "#161719",
                }}
              >
                F*ck!
              </h1>

              <p
                style={{
                  margin: "20px 0 0 0",
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontSize: "15.5px",
                  lineHeight: 1.56,
                  color: "#6b6e75",
                }}
              >
                <strong style={{ color: "#2b2d32", fontWeight: 600 }}>
                  Error {initInfo.error_code}
                </strong>{" "}
                &mdash; It looks like mom has been cleaning our website again so
                we can&apos;t find this page at the moment.
              </p>

              <p
                style={{
                  margin: "28px 0 10px 0",
                  fontSize: "11.5px",
                  color: "#8b8f96",
                }}
              >
                If you would be so kind as to go back until we find it. Thanks!
              </p>

              <button
                type="button"
                onClick={handleExitClick}
                className="hs-btn-press"
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "#c83b32",
                  fontSize: "14.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span aria-hidden="true" style={{ fontSize: "16px" }}>
                  &#9756;
                </span>
                <span>Go back</span>
              </button>
            </div>

            {/* Right Vintage Halftone Vacuum Illustration */}
            <div
              style={{
                position: "relative",
                height: "84%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <img
                src={errorVacuumArt}
                alt=""
                draggable={false}
                style={{
                  height: "100%",
                  width: "auto",
                  maxWidth: "480px",
                  objectFit: "contain",
                  mixBlendMode: "multiply",
                  display: "block",
                }}
              />
            </div>
          </section>
        </main>
      );
    }

    // =======================================================================
    // THEME 3: Shark Boat (`sharks`)
    // =======================================================================
    if (activeTheme === "sharks") {
      return (
        <main
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            backgroundColor: "#ffffff",
            overflow: "hidden",
          }}
        >
          <section
            aria-label={`Error ${initInfo.error_code}`}
            className="hs-card-enter"
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              overflow: "hidden",
              backgroundColor: "#ffffff",
            }}
          >
            {/* Full-Bleed White-to-Aqua Ocean & Shark Fins Illustration */}
            <img
              src={errorSharksBg}
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center bottom",
                display: "block",
                pointerEvents: "none",
              }}
            />

            {topLeftMenuTrigger}
            {diagPill}

            {/* Centered Top Copy */}
            <div
              style={{
                position: "relative",
                zIndex: 6,
                paddingTop: "clamp(48px, 8.5vh, 88px)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                paddingLeft: "24px",
                paddingRight: "24px",
              }}
            >
              <h1
                style={{
                  margin: 0,
                  fontSize: "clamp(50px, 6vw, 72px)",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.05,
                  color: "#3f4246",
                }}
              >
                Oops!
              </h1>

              <div
                style={{
                  marginTop: "8px",
                  fontSize: "17px",
                  fontWeight: 500,
                  color: "#c14c49",
                }}
              >
                Error {initInfo.error_code} - {initInfo.error_title}
              </div>

              <p
                style={{
                  margin: "10px 0 0 0",
                  fontSize: "15.5px",
                  lineHeight: 1.48,
                  color: "#3a3d42",
                  maxWidth: "460px",
                }}
              >
                The resource you requested could not be found.
                <br />
                We&apos;re working on it :)
              </p>

              <button
                type="button"
                onClick={handleExitClick}
                className="hs-btn-press"
                style={{
                  marginTop: "12px",
                  border: "1px solid rgba(15, 23, 42, 0.12)",
                  borderRadius: "var(--radius-pill)",
                  backgroundColor: "rgba(255, 255, 255, 0.78)",
                  color: "#2b3442",
                  padding: "6px 15px",
                  fontSize: "12px",
                  fontWeight: 500,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                }}
              >
                <ArrowLeft size={12} aria-hidden="true" />
                <span>Go back</span>
              </button>
            </div>
          </section>
        </main>
      );
    }

    // =======================================================================
    // THEME 4: Isometric Color-Bar CRT (`isometric-tv`)
    // =======================================================================
    if (activeTheme === "isometric-tv") {
      const spacedDigits = String(initInfo.error_code).split("").join(" ");
      return (
        <main
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: "28px",
            backgroundColor: "#efeeea",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <section
            aria-label={`Error ${initInfo.error_code}`}
            className="hs-card-enter"
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: "18px",
              overflow: "hidden",
              backgroundColor: "#ffffff",
              border: "1px solid rgba(25, 24, 20, 0.06)",
              boxShadow: "0 24px 64px rgba(25, 24, 20, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {topLeftMenuTrigger}
            {diagPill}

            {/* Center 2-Column Isometric TV + Oops Copy */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "clamp(24px, 4vw, 56px)",
                padding: "0 48px",
                width: "100%",
                maxWidth: "940px",
              }}
            >
              {/* Left Isometric CRT with Dynamic Tilted Digits on Black Strip */}
              <div
                style={{
                  position: "relative",
                  width: "clamp(320px, 40vw, 430px)",
                  aspectRatio: "1 / 1",
                  flexShrink: 0,
                }}
              >
                <img
                  src={errCrtTv}
                  alt=""
                  draggable={false}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    mixBlendMode: "multiply",
                    display: "block",
                    pointerEvents: "none",
                  }}
                />
                <span
                  style={{
                    position: "absolute",
                    left: "55.5%",
                    top: "55.8%",
                    transform:
                      "translate(-50%, -50%) rotate(-26.5deg) skewX(12deg)",
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                    fontSize: "clamp(19px, 2.3vw, 27px)",
                    letterSpacing: "0.08em",
                    color: "#ffffff",
                    whiteSpace: "nowrap",
                    pointerEvents: "none",
                    textShadow: "0 1px 4px rgba(0, 0, 0, 0.6)",
                  }}
                >
                  {spacedDigits}
                </span>
              </div>

              {/* Right Clean Copy + Go Home Pill */}
              <div style={{ maxWidth: "330px" }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: "clamp(36px, 4.2vw, 48px)",
                    fontWeight: 700,
                    letterSpacing: "-0.03em",
                    lineHeight: 1.08,
                    color: "#151618",
                  }}
                >
                  Oops!
                </h1>

                <p
                  style={{
                    margin: "10px 0 0 0",
                    fontSize: "15.5px",
                    lineHeight: 1.48,
                    color: "#8c8f96",
                  }}
                >
                  We couldn&apos;t find the page ({initInfo.error_code}{" "}
                  {initInfo.error_title}) you were looking for
                </p>

                <button
                  type="button"
                  onClick={handleExitClick}
                  className="hs-btn-press"
                  style={{
                    marginTop: "22px",
                    border: "none",
                    borderRadius: "var(--radius-pill)",
                    backgroundColor: "#222428",
                    color: "#ffffff",
                    padding: "10px 20px",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    cursor: "pointer",
                    boxShadow: "0 6px 18px rgba(15, 23, 42, 0.14)",
                  }}
                >
                  <ArrowLeft size={13} aria-hidden="true" />
                  <span>Go home</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      );
    }

    // =======================================================================
    // THEME 5: Octopus Lab (`octopus-lab`)
    // =======================================================================
    return (
      <main
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          padding: "16px",
          backgroundColor: "#1b1c1f",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <section
          aria-label={`Fatal Error ${initInfo.error_code}`}
          className="hs-card-enter"
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            borderRadius: "14px",
            overflow: "hidden",
            backgroundColor: "#2b2c2e",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            boxShadow: "0 28px 72px rgba(0, 0, 0, 0.45)",
          }}
        >
          {/* Right-Aligned Octopus & Scientist Lab Illustration */}
          <img
            src={errorOctopusBg}
            alt=""
            draggable={false}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "right center",
              display: "block",
              pointerEvents: "none",
            }}
          />

          {topLeftMenuTrigger}
          {diagPill}

          {/* Left Hero: Giant Translucent Error Code Watermark + Bold Serif Title */}
          <div
            style={{
              position: "relative",
              zIndex: 8,
              marginLeft: "9%",
              marginTop: "clamp(104px, 16vh, 148px)",
              maxWidth: "290px",
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "-68px",
                left: "-42px",
                fontSize: "clamp(146px, 17vw, 210px)",
                fontWeight: 900,
                lineHeight: 0.9,
                letterSpacing: "-0.04em",
                color: "rgba(255, 255, 255, 0.055)",
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {initInfo.error_code}
            </div>

            <h1
              style={{
                position: "relative",
                margin: 0,
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: "clamp(46px, 5.4vw, 66px)",
                fontWeight: 700,
                lineHeight: 0.98,
                letterSpacing: "-0.02em",
                color: "#ffffff",
              }}
            >
              Fatal
              <br />
              Error
            </h1>

            <p
              style={{
                position: "relative",
                margin: "14px 0 0 0",
                fontSize: "14px",
                lineHeight: 1.5,
                color: "#dcdee3",
              }}
            >
              An unexpected experiment
              <br />
              went totally wrong
            </p>

            <button
              type="button"
              onClick={handleExitClick}
              className="hs-btn-press"
              style={{
                position: "relative",
                marginTop: "22px",
                background: "none",
                border: "none",
                padding: 0,
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                color: "#e2e4ea",
                fontSize: "12px",
                fontWeight: 600,
                letterSpacing: "0.08em",
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>RUN BACK</span>
            </button>
          </div>
        </section>
      </main>
    );
  };

  return (
    <>
      {renderThemeScene()}
      <SupportDrawer
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        variant={isLightTheme ? "light" : "dark"}
        errorCode={initInfo.error_code}
        errorTitle={initInfo.error_title}
        onVerifyGate={(inputText) => vaultApi.verifySupportGate(inputText)}
        onUnlockLogin={onUnlockLogin}
      />
    </>
  );
};
