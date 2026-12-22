import React from "react";
import conceptDBackdrop from "../assets/concept_d_backdrop.jpg";

export interface VaultEmptyStateProps {
  onSealFiles: () => void;
  isSealing?: boolean;
  isDragActive?: boolean;
}

const SERIF_FONT = '"Georgia", "Palatino Linotype", "Book Antiqua", serif';

/**
 * Calm empty vault state shown identically across fresh, decoy,
 * and freshly auto-destructed sessions with zero state leakage.
 */
export const VaultEmptyState: React.FC<VaultEmptyStateProps> = ({
  onSealFiles,
  isSealing = false,
  isDragActive = false,
}) => {
  return (
    <div
      onClick={(e) => {
        if (e.detail === 2 && !isSealing) {
          onSealFiles();
        }
      }}
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "28px 28px 136px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#ffffff",
        userSelect: "none",
      }}
    >
      <style>{`
        @keyframes hs-sanctuary-in {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0) scale(0.988);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        .hs-sanctuary-copy {
          animation: hs-sanctuary-in 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
          contain: layout style paint;
          backface-visibility: hidden;
        }
        @media (prefers-reduced-motion: reduce) {
          .hs-sanctuary-copy {
            animation: none !important;
          }
        }
      `}</style>

      {/* Ultra-soft atmospheric backdrop wash */}
      <img
        src={conceptDBackdrop}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center 32%",
          opacity: isDragActive ? 0.36 : 0.24,
          transition: "opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: "none",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.44) 58%, rgba(255, 255, 255, 0.65) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Clean open empty state typography */}
      <div
        className="hs-sanctuary-copy"
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 440,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <h1
          style={{
            margin: "0 0 10px",
            fontFamily: SERIF_FONT,
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#18181b",
          }}
        >
          {isSealing
            ? "Encrypting & Locking Files..."
            : isDragActive
              ? "Release to Encrypt & Shred"
              : "Your Vault is Empty"}
        </h1>

        <p
          style={{
            margin: 0,
            maxWidth: 400,
            fontSize: 13.5,
            lineHeight: 1.6,
            color: "#52525b",
          }}
        >
          {isDragActive
            ? "Incoming files will be encrypted locally while originals are overwritten across 4 passes."
            : "Drop files or folders here to encrypt locally with AES-256."}
        </p>
      </div>
    </div>
  );
};
