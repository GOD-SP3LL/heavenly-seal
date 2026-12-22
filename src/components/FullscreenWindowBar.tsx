import React, { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { vaultApi } from "../types/vault";

/**
 * Browser-style auto-hiding fullscreen window controls (Minimize / Restore / Close).
 * Stays completely invisible until the cursor approaches the top edge of the screen,
 * then glides down smoothly on the GPU (`transform` + `opacity` only).
 */
export const FullscreenWindowBar: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [hoverClose, setHoverClose] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const barHoveredRef = useRef(false);

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const scheduleHide = () => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      if (!barHoveredRef.current) {
        setVisible(false);
      }
    }, 260);
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (e.clientY <= 10) {
        clearHideTimer();
        setVisible(true);
      } else if (e.clientY > 64 && !barHoveredRef.current) {
        scheduleHide();
      }
    };

    const onMouseLeave = () => {
      if (!barHoveredRef.current) {
        scheduleHide();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F11") {
        e.preventDefault();
        void vaultApi
          .windowToggleFullscreen()
          .then((next) => setIsFullscreen(next))
          .catch(() => {});
      }
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearHideTimer();
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleToggleFullscreen = () => {
    void vaultApi
      .windowToggleFullscreen()
      .then((next) => setIsFullscreen(next))
      .catch(() => {});
  };

  return (
    <div
      aria-label="Window controls"
      onMouseEnter={() => {
        barHoveredRef.current = true;
        clearHideTimer();
        setVisible(true);
      }}
      onMouseLeave={() => {
        barHoveredRef.current = false;
        scheduleHide();
      }}
      style={{
        position: "fixed",
        top: 0,
        right: "16px",
        zIndex: 9999,
        paddingTop: "10px",
        transform: visible
          ? "translate3d(0, 0, 0)"
          : "translate3d(0, -110%, 0)",
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
        transition:
          "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 170ms ease",
        willChange: "transform, opacity",
        userSelect: "none",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "2px",
          padding: "4px",
          borderRadius: "9999px",
          backgroundColor: "rgba(20, 20, 24, 0.88)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.38)",
        }}
      >
        <button
          type="button"
          onClick={() => void vaultApi.windowMinimize()}
          title="Minimize"
          aria-label="Minimize window"
          className="hs-press"
          style={winBtnStyle}
        >
          <Minus size={14} strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen (F11)" : "Enter Fullscreen (F11)"}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="hs-press"
          style={winBtnStyle}
        >
          {isFullscreen ? (
            <Minimize2 size={13} strokeWidth={2.2} />
          ) : (
            <Maximize2 size={13} strokeWidth={2.2} />
          )}
        </button>

        <button
          type="button"
          onClick={() => void vaultApi.exitApp()}
          onMouseEnter={() => setHoverClose(true)}
          onMouseLeave={() => setHoverClose(false)}
          title="Close"
          aria-label="Close application"
          className="hs-press"
          style={{
            ...winBtnStyle,
            backgroundColor: hoverClose ? "#dc2626" : "transparent",
            color: "#ffffff",
          }}
        >
          <X size={14} strokeWidth={2.3} />
        </button>
      </div>
    </div>
  );
};

const winBtnStyle: React.CSSProperties = {
  width: "32px",
  height: "28px",
  borderRadius: "9999px",
  border: "none",
  backgroundColor: "transparent",
  color: "rgba(255, 255, 255, 0.90)",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};
