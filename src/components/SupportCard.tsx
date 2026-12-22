import React, { useState, useRef, useEffect } from "react";
import {
  Heart,
  ArrowRight,
  X,
  ShieldAlert,
  Activity,
  WifiOff,
  CheckCircle2,
} from "lucide-react";
import type { SupportGateResult } from "../types/vault";
import supportMascot from "../assets/support_mascot.png";

export type SidebarTabId = "status" | "support";

export interface SupportCardProps {
  onVerifyGate: (inputText: string) => Promise<SupportGateResult>;
  onUnlockLogin: () => void;
  variant?: "dark" | "light";
  defaultExpanded?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  errorCode?: number;
  errorTitle?: string;
}

const RFC_ERROR_DETAIL: Record<number, string> = {
  400: "Server rejected malformed request syntax (RFC 9110 §15.5.1).",
  401: "Authentication credentials missing or expired (RFC 9110 §15.5.2).",
  403: "Server refused to authorize the request (RFC 9110 §15.5.4).",
  404: "Requested resource was not found on the origin host (RFC 9110 §15.5.5).",
  408: "Origin closed idle connection before request completed (RFC 9110 §15.5.9).",
  410: "Resource has been permanently removed from origin (RFC 9110 §15.5.11).",
  418: "Origin refused to brew coffee with a teapot (RFC 2324).",
  421: "Request directed to a server unable to produce a response (RFC 9110 §15.5.20).",
  426: "Origin requires switching to a newer transport protocol (RFC 9110 §15.5.22).",
  429: "Client exceeded rate limit threshold; retry later (RFC 6585).",
  451: "Resource unavailable due to legal restrictions (RFC 7725).",
  500: "Origin encountered an unexpected internal condition (RFC 9110 §15.6.1).",
  502: "Gateway received an invalid response from upstream (RFC 9110 §15.6.3).",
  503: "Service is temporarily overloaded or under maintenance (RFC 9110 §15.6.4).",
  504: "Gateway did not receive a timely upstream response (RFC 9110 §15.6.5).",
  507: "Origin could not store the representation needed (WebDAV RFC 4918).",
  508: "Server aborted operation after detecting an infinite loop (RFC 5842).",
  520: "Origin returned an unknown or empty response to the proxy.",
  521: "Origin web server refused incoming TCP connection.",
  522: "TCP connection to origin timed out before handshake.",
  523: "Origin host could not be reached via current route.",
  524: "Connection established, but origin timed out before replying.",
};

const MARQUEE_UNIT =
  "HEAVENLY SEAL\u00A0\u00A0\u00A0\u00A0HEAVENLY SEAL\u00A0\u00A0\u00A0\u00A0";

/**
 * Floating top-left popover widget (UserJot-inspired) replacing the full-height
 * sidebar across all 5 error disguise screens. Opens in `Status` mode by default
 * with crisp icon+label bottom tabs: `Status | Support Me | About`.
 */
export const SupportDrawer: React.FC<SupportCardProps> = ({
  onVerifyGate,
  onUnlockLogin,
  variant = "light",
  isOpen = true,
  onClose,
  errorCode = 504,
  errorTitle = "Gateway Timeout",
}) => {
  const [activeTab, setActiveTab] = useState<SidebarTabId>("status");
  const [btcInput, setBtcInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [decoyFeedback, setDecoyFeedback] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [checkStates, setCheckStates] = useState<
    Array<"pending" | "running" | "done">
  >(["done", "done", "done"]);
  const checkTimersRef = useRef<number[]>([]);

  const runLocalChecks = () => {
    for (const id of checkTimersRef.current) {
      window.clearTimeout(id);
    }
    checkTimersRef.current = [];
    setStatusNote(null);
    setCheckStates(["running", "pending", "pending"]);

    const t1 = window.setTimeout(() => {
      setCheckStates(["done", "running", "pending"]);
    }, 620);
    const t2 = window.setTimeout(() => {
      setCheckStates(["done", "done", "running"]);
    }, 1240);
    const t3 = window.setTimeout(() => {
      setCheckStates(["done", "done", "done"]);
      setStatusNote(`Diagnostic complete — HTTP ${errorCode} active.`);
    }, 1860);
    checkTimersRef.current = [t1, t2, t3];
  };

  useEffect(() => {
    return () => {
      for (const id of checkTimersRef.current) {
        window.clearTimeout(id);
      }
      checkTimersRef.current = [];
    };
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    if (activeTab === "support") {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 90);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen, activeTab]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTab("status");
        setBtcInput("");
        setDecoyFeedback(null);
        setStatusNote(null);
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleClose = () => {
    setActiveTab("status");
    setBtcInput("");
    setDecoyFeedback(null);
    setStatusNote(null);
    onClose?.();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.nativeEvent.isComposing || e.keyCode === 229) && e.key === "Enter") {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nativeEvent = e.nativeEvent as unknown as { isComposing?: boolean };
    if (nativeEvent?.isComposing || submitting) return;

    const trimmed = btcInput.trim();
    if (!trimmed) {
      setDecoyFeedback({
        title: "Invalid BTC Address",
        message: "Please enter a valid Bitcoin SegWit or Taproot address.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onVerifyGate(trimmed);
      if (res.unlocked) {
        setActiveTab("status");
        setBtcInput("");
        setDecoyFeedback(null);
        onUnlockLogin();
      } else {
        setDecoyFeedback({
          title: res.feedback_title || "Network Offline",
          message:
            res.feedback_message ||
            "Unable to verify contribution while offline. Thank you for supporting local software.",
        });
      }
    } catch {
      setDecoyFeedback({
        title: "Connection Unavailable",
        message: "Unable to reach verification relay. Please try again later.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isDark = variant === "dark";

  const palette = isDark
    ? {
        surface: "#121214",
        cardInner: "#0e0f12",
        elevated: "rgba(255, 255, 255, 0.04)",
        border: "1px solid rgba(255, 255, 255, 0.11)",
        hairline: "rgba(255, 255, 255, 0.08)",
        shadow: "0 24px 60px rgba(0, 0, 0, 0.62)",
        title: "#f4f4f5",
        subtitle: "rgba(244, 244, 245, 0.58)",
        muted: "rgba(244, 244, 245, 0.42)",
        eyebrow: "rgba(255, 255, 255, 0.88)",
        label: "rgba(244, 244, 245, 0.86)",
        tabActive: "#f4f4f5",
        tabInactive: "rgba(244, 244, 245, 0.46)",
        closeBg: "rgba(0, 0, 0, 0.34)",
        closeBorder: "1px solid rgba(255, 255, 255, 0.20)",
        closeColor: "#f4f4f5",
        inputBg: "rgba(255, 255, 255, 0.06)",
        inputBorder: "1px solid rgba(255, 255, 255, 0.12)",
        inputText: "#f4f4f5",
        primaryBg: "#f4f4f5",
        primaryBorder: "1.5px solid #f4f4f5",
        primaryText: "#111114",
        secondaryBg: "rgba(255, 255, 255, 0.05)",
        secondaryBorder: "1px solid rgba(255, 255, 255, 0.14)",
        secondaryText: "rgba(244, 244, 245, 0.84)",
        feedbackBg: "rgba(182, 36, 58, 0.14)",
        feedbackBorder: "1px solid rgba(232, 126, 140, 0.26)",
        feedbackText: "rgba(244, 244, 245, 0.86)",
        footerBg: "#0d0d0f",
      }
    : {
        surface: "#ffffff",
        cardInner: "#ffffff",
        elevated: "#f8f8fa",
        border: "1px solid rgba(17, 17, 20, 0.10)",
        hairline: "rgba(17, 17, 20, 0.08)",
        shadow: "0 22px 54px rgba(15, 23, 42, 0.16)",
        title: "#111114",
        subtitle: "#646470",
        muted: "#8a8a96",
        eyebrow: "#18181b",
        label: "#27272a",
        tabActive: "#111114",
        tabInactive: "#8a8a96",
        closeBg: "rgba(0, 0, 0, 0.28)",
        closeBorder: "1px solid rgba(255, 255, 255, 0.26)",
        closeColor: "#ffffff",
        inputBg: "#f4f4f5",
        inputBorder: "1px solid #e4e4e7",
        inputText: "#111114",
        primaryBg: "#111114",
        primaryBorder: "1.5px solid #111114",
        primaryText: "#ffffff",
        secondaryBg: "#f4f4f5",
        secondaryBorder: "1px solid #e4e4e7",
        secondaryText: "#3f3f46",
        feedbackBg: "#fef2f2",
        feedbackBorder: "1px solid rgba(182, 36, 58, 0.22)",
        feedbackText: "#3f3f46",
        footerBg: "#fafafa",
      };

  const tabs: Array<{
    id: SidebarTabId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "status", label: "Status", icon: <Activity size={15} /> },
    { id: "support", label: "Support", icon: <Heart size={15} /> },
  ];

  return (
    <>
      {/* Invisible click-outside catcher (no dark blur, leaves error screen crisp!) */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 49,
          backgroundColor: "transparent",
        }}
      />

      {/* Floating Rounded Popover Widget Anchored Under Top-Left App Icon */}
      <section
        role="dialog"
        aria-modal="false"
        aria-label="Heavenly Seal menu"
        className="hs-popover-enter"
        style={{
          position: "fixed",
          top: "68px",
          left: "20px",
          zIndex: 50,
          width: "344px",
          maxWidth: "calc(100vw - 40px)",
          height: "496px",
          maxHeight: "calc(100vh - 88px)",
          borderRadius: "18px",
          backgroundColor: palette.surface,
          border: palette.border,
          boxShadow: palette.shadow,
          color: palette.title,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          userSelect: "none",
        }}
      >
        {/* Scrollable Popover Content Area */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* TAB 1 (DEFAULT): STATUS — Locked height matching Support tab (zero jump) */}
          {activeTab === "status" && (
            <div
              className="hs-enter"
              style={{
                flex: 1,
                minHeight: 0,
                padding: "16px 18px 14px 18px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: "var(--font-sans)",
                      fontSize: "17px",
                      fontWeight: 700,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {errorTitle}
                  </h2>
                  <div
                    style={{
                      fontSize: "10.5px",
                      color: palette.muted,
                      marginTop: "2px",
                    }}
                  >
                    Offline &middot; {errorCode === 507 ? "WebDAV RFC 4918" : `HTTP ${errorCode}`}
                  </div>
                </div>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 9px",
                    borderRadius: "8px",
                    backgroundColor: "rgba(230, 39, 51, 0.12)",
                    border: "1px solid rgba(230, 39, 51, 0.34)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "10.5px",
                    fontWeight: 700,
                    color: isDark ? "#ff7b83" : "#c81e28",
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      backgroundColor: "#e62733",
                    }}
                  />
                  {errorCode}
                </span>
              </div>

              {/* 3-Step Animated Checklist Feed with Dotted Connecting Lines */}
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  padding: "4px 2px",
                }}
              >
                {[
                  {
                    meta: "DNS RESOLUTION",
                    title: "Host Resolved",
                    desc: "Origin address resolved from local DNS cache.",
                  },
                  {
                    meta: "CONNECTIVITY",
                    title: "Connection Interrupted",
                    desc: "Unable to complete TLS handshake with origin host.",
                  },
                  {
                    meta: `HTTP ${errorCode}`,
                    title: errorTitle,
                    desc:
                      RFC_ERROR_DETAIL[errorCode] ??
                      `Origin responded with status HTTP ${errorCode} (${errorTitle}).`,
                  },
                ].map((item, idx, arr) => {
                  const st = checkStates[idx] ?? "pending";
                  const isDone = st === "done";
                  const isRunning = st === "running";
                  const isLast = idx === arr.length - 1;
                  return (
                    <div
                      key={item.meta}
                      style={{
                        position: "relative",
                        display: "flex",
                        alignItems: "stretch",
                        gap: "11px",
                        paddingBottom: isLast ? 0 : "16px",
                        transition: "opacity 220ms ease",
                        opacity: isDone ? 0.66 : 1,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        style={{
                          width: "16px",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            width: "16px",
                            height: "16px",
                            marginTop: "2px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {isDone ? (
                            <span
                              className="hs-check-pop"
                              style={{
                                width: "15px",
                                height: "15px",
                                borderRadius: "50%",
                                border: `1.3px solid ${isDark ? "rgba(244,244,245,0.52)" : "rgba(24,24,27,0.45)"}`,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <CheckCircle2
                                size={15}
                                strokeWidth={1.6}
                                color={isDark ? "rgba(244,244,245,0.72)" : "#52525b"}
                              />
                            </span>
                          ) : isRunning ? (
                            <span
                              style={{
                                display: "grid",
                                gridTemplateColumns: "4px 4px",
                                gap: "2.5px",
                              }}
                            >
                              {[0, 1, 2, 3].map((dotIdx) => (
                                <span
                                  key={dotIdx}
                                  style={{
                                    width: "4px",
                                    height: "4px",
                                    borderRadius: "50%",
                                    backgroundColor: isDark ? "#f4f4f5" : "#18181b",
                                    animation: "hs-dot-pulse 900ms ease-in-out infinite",
                                    animationDelay: `${dotIdx * 130}ms`,
                                  }}
                                />
                              ))}
                            </span>
                          ) : (
                            <span
                              style={{
                                width: "14px",
                                height: "14px",
                                borderRadius: "50%",
                                border: `1.3px solid ${isDark ? "rgba(244,244,245,0.34)" : "rgba(24,24,27,0.28)"}`,
                              }}
                            />
                          )}
                        </span>

                        {!isLast && (
                          <span
                            style={{
                              flex: 1,
                              width: 0,
                              marginTop: "5px",
                              marginBottom: "-12px",
                              borderLeft: `1.5px dotted ${isDark ? "rgba(244,244,245,0.24)" : "rgba(24,24,27,0.22)"}`,
                            }}
                          />
                        )}
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                        <div
                          style={{
                            fontSize: "9.5px",
                            fontWeight: 600,
                            letterSpacing: "0.06em",
                            color: palette.muted,
                          }}
                        >
                          {item.meta}
                        </div>
                        <div
                          style={{
                            fontSize: "12.5px",
                            fontWeight: isDone ? 500 : 600,
                            color: palette.title,
                          }}
                        >
                          {item.title}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: palette.subtitle,
                            lineHeight: 1.38,
                          }}
                        >
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Offline Notice Card anchored cleanly at bottom */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "auto" }}>
              {statusNote && (
                <div
                  role="status"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    padding: "8px 10px",
                    borderRadius: "10px",
                    backgroundColor: palette.elevated,
                    border: `1px solid ${palette.hairline}`,
                    fontSize: "11px",
                    color: palette.subtitle,
                  }}
                >
                  <CheckCircle2 size={13} color="#2a8686" aria-hidden="true" />
                  <span>{statusNote}</span>
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1.45fr",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  onClick={handleClose}
                  className="hs-press"
                  style={{
                    height: "39px",
                    borderRadius: "9999px",
                    border: palette.secondaryBorder,
                    backgroundColor: palette.secondaryBg,
                    color: palette.secondaryText,
                    padding: "0 12px",
                    fontSize: "12.5px",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={runLocalChecks}
                  className="hs-hover-lift"
                  style={{
                    height: "39px",
                    borderRadius: "9999px",
                    border: palette.primaryBorder,
                    backgroundColor: palette.primaryBg,
                    color: palette.primaryText,
                    padding: "0 12px",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <Activity size={13} aria-hidden="true" />
                  <span>Local Check</span>
                </button>
              </div>

              <div
                style={{
                  padding: "12px 13px",
                  borderRadius: "12px",
                  backgroundColor: palette.elevated,
                  border: `1px solid ${palette.hairline}`,
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <WifiOff size={16} color="#e62733" style={{ flexShrink: 0 }} />
                <div style={{ fontSize: "11.5px", lineHeight: 1.4, color: palette.subtitle }}>
                  Last response was cached before the disconnect. Retry when the service is back online.
                </div>
              </div>
              </div>
              </div>
            </div>
          )}

          {/* TAB 2: SUPPORT — Framed Hero Card Inside Popover */}
          {activeTab === "support" && (
            <div
              className="hs-enter"
              style={{
                display: "flex",
                flexDirection: "column",
                backgroundColor: palette.cardInner,
              }}
            >
              {/* Flush Top Crimson-Burgundy Dotted Banner + Opposite-Direction Marquee + Seamless Mascot */}
              <div style={{ position: "relative", flexShrink: 0 }}>
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "184px",
                    background:
                      "linear-gradient(155deg, #8b1b2d 0%, #a22034 52%, #b6243a 100%)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      backgroundImage:
                        "radial-gradient(rgba(255, 255, 255, 0.16) 1.2px, transparent 1.2px)",
                      backgroundSize: "12px 12px",
                      pointerEvents: "none",
                    }}
                  />

                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: "18px 0 auto 0",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                      pointerEvents: "none",
                    }}
                  >
                    <div
                      className="hs-marquee-row"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontSize: "40px",
                        fontWeight: 900,
                        lineHeight: 0.96,
                        letterSpacing: "-0.03em",
                        color: "rgba(255, 255, 255, 0.60)",
                      }}
                    >
                      <span>{MARQUEE_UNIT}</span>
                      <span>{MARQUEE_UNIT}</span>
                    </div>
                    <div
                      className="hs-marquee-row hs-marquee-reverse"
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontSize: "40px",
                        fontWeight: 900,
                        lineHeight: 0.96,
                        letterSpacing: "-0.03em",
                        color: "rgba(255, 255, 255, 0.44)",
                        animationDelay: "-5.2s",
                      }}
                    >
                      <span>{MARQUEE_UNIT}</span>
                      <span>{MARQUEE_UNIT}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close popover"
                    className="hs-hover-lift"
                    style={{
                      position: "absolute",
                      top: "12px",
                      right: "12px",
                      zIndex: 10,
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      border: palette.closeBorder,
                      backgroundColor: palette.closeBg,
                      color: palette.closeColor,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>

                <img
                  src={supportMascot}
                  alt="Heavenly Seal mascot"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "12px",
                    transform: "translate3d(-50%, 0, 0)",
                    width: "188px",
                    height: "auto",
                    zIndex: 4,
                    pointerEvents: "none",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, #000000 74%, transparent 98%)",
                    maskImage:
                      "linear-gradient(to bottom, #000000 74%, transparent 98%)",
                  }}
                />
              </div>

              <form
                onSubmit={handleSubmit}
                style={{
                  padding: "60px 18px 16px 18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: palette.subtitle,
                      marginBottom: "4px",
                    }}
                  >
                    Enjoying Heavenly Seal?
                  </div>
                  <h2
                    style={{
                      margin: "0 0 4px 0",
                      fontFamily: "var(--font-sans)",
                      fontSize: "21px",
                      fontWeight: 800,
                      letterSpacing: "-0.03em",
                      lineHeight: 1.15,
                      color: palette.title,
                    }}
                  >
                    Support Heavenly Seal!
                  </h2>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "12px",
                      color: palette.subtitle,
                    }}
                  >
                    Free, private, and built to stay yours.
                  </p>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <label
                    htmlFor="hs-btc-input"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: palette.label,
                    }}
                  >
                    BTC Address
                    <input
                      id="hs-btc-input"
                      ref={inputRef}
                      type="text"
                      value={btcInput}
                      maxLength={512}
                      onKeyDown={handleInputKeyDown}
                      onChange={(e) => {
                        setBtcInput(e.target.value);
                        if (decoyFeedback) setDecoyFeedback(null);
                      }}
                      placeholder="bc1qxy2kgdygjrsqtzq2n0yrf249..."
                      autoComplete="off"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      className={isDark ? "hs-dark-input" : undefined}
                      style={{
                        width: "100%",
                        height: "40px",
                        padding: "0 12px",
                        borderRadius: "11px",
                        border: palette.inputBorder,
                        backgroundColor: palette.inputBg,
                        color: palette.inputText,
                        fontFamily: "var(--font-mono)",
                        fontSize: "12px",
                        outline: "none",
                      }}
                    />
                  </label>

                  {decoyFeedback && (
                    <div
                      role="status"
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "7px",
                        padding: "8px 10px",
                        borderRadius: "10px",
                        backgroundColor: palette.feedbackBg,
                        border: palette.feedbackBorder,
                        fontSize: "11px",
                        lineHeight: 1.38,
                        color: palette.feedbackText,
                      }}
                    >
                      <ShieldAlert
                        size={13}
                        color="#e62733"
                        style={{ flexShrink: 0, marginTop: "2px" }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, color: palette.title }}>
                          {decoyFeedback.title}
                        </div>
                        <div style={{ opacity: 0.85 }}>{decoyFeedback.message}</div>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1.45fr",
                      gap: "8px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={handleClose}
                      className="hs-press"
                      style={{
                        height: "39px",
                        borderRadius: "9999px",
                        border: palette.secondaryBorder,
                        backgroundColor: palette.secondaryBg,
                        color: palette.secondaryText,
                        padding: "0 12px",
                        fontSize: "12.5px",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      Close
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="hs-hover-lift"
                      style={{
                        height: "39px",
                        borderRadius: "9999px",
                        border: palette.primaryBorder,
                        backgroundColor: palette.primaryBg,
                        color: palette.primaryText,
                        padding: "0 12px",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        cursor: submitting ? "wait" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                      }}
                    >
                      <Heart
                        size={12}
                        color="#e62733"
                        fill="#e62733"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <span>{submitting ? "Verifying..." : "Support Now"}</span>
                      {!submitting && <ArrowRight size={12} />}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Floating Pill Tab Switcher (`Status | Support`) */}
        <footer
          style={{
            padding: "10px 14px 14px 14px",
            display: "flex",
            justifyContent: "center",
            flexShrink: 0,
            backgroundColor: "transparent",
          }}
        >
          <nav
            aria-label="Menu sections"
            style={{
              display: "inline-grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "4px",
              padding: "4px",
              borderRadius: "9999px",
              backgroundColor: isDark
                ? "rgba(255, 255, 255, 0.08)"
                : "#f2f2f5",
              border: isDark
                ? "1px solid rgba(255, 255, 255, 0.14)"
                : "1px solid rgba(17, 17, 20, 0.09)",
              boxShadow: isDark
                ? "0 10px 26px rgba(0, 0, 0, 0.45)"
                : "0 8px 20px rgba(15, 23, 42, 0.08)",
              minWidth: "212px",
            }}
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="hs-press"
                  style={{
                    border: "none",
                    borderRadius: "9999px",
                    padding: "7px 18px",
                    backgroundColor: isActive
                      ? isDark
                        ? "#f4f4f5"
                        : "#111114"
                      : "transparent",
                    color: isActive
                      ? isDark
                        ? "#111114"
                        : "#ffffff"
                      : palette.tabInactive,
                    fontSize: "12px",
                    fontWeight: isActive ? 600 : 500,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    cursor: "pointer",
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </footer>
      </section>
    </>
  );
};

export const SupportCard: React.FC<SupportCardProps> = SupportDrawer;
