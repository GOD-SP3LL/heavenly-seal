import React from "react";

interface PrisonRealmEmblemProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/**
 * Clean minimalist Prison Realm (Gokumonkyo) emblem matching the obsidian/platinum
 * cube-eye icon aesthetic with a subtle crimson iris focal dot.
 */
export const PrisonRealmEmblem: React.FC<PrisonRealmEmblemProps> = ({
  size = 24,
  className,
  glow = false,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
      style={
        glow
          ? { filter: "drop-shadow(0 0 8px rgba(217, 69, 43, 0.28))" }
          : undefined
      }
    >
      {/* Subtle obsidian squircle container */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="14"
        fill="#16171a"
        stroke="rgba(255, 255, 255, 0.14)"
        strokeWidth="1.5"
      />

      {/* Crisp platinum isometric cube */}
      <polygon
        points="32,12 50,22 50,42 32,52 14,42 14,22"
        stroke="#eef0f4"
        strokeWidth="2.1"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M14 22L32 32L50 22M32 32V52"
        stroke="#eef0f4"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Watchful eye + subtle crimson iris dot on top face */}
      <path
        d="M22.5 22Q32 16 41.5 22Q32 28 22.5 22Z"
        stroke="#eef0f4"
        strokeWidth="1.65"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="32" cy="22" r="3.4" stroke="#eef0f4" strokeWidth="1.35" />
      <circle cx="32" cy="22" r="1.55" fill="#d9452b" />
    </svg>
  );
};

/**
 * Minimalist cube-eye brand badge matching Image 3's top-left mark in obsidian/platinum
 * with a subtle crimson iris focal point.
 */
export const SunsetBrandMark: React.FC<{ size?: number }> = ({ size = 20 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 0 6px rgba(217, 69, 43, 0.25))" }}
    >
      <polygon
        points="14,2.5 24.5,8.5 24.5,19.5 14,25.5 3.5,19.5 3.5,8.5"
        stroke="#eef0f4"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill="rgba(255, 255, 255, 0.04)"
      />
      <path
        d="M3.5 8.5L14 14.5L24.5 8.5M14 14.5V25.5"
        stroke="#eef0f4"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 8.7Q14 5.6 19.2 8.7Q14 11.8 8.8 8.7Z"
        stroke="#eef0f4"
        strokeWidth="1.25"
        fill="none"
      />
      <circle cx="14" cy="8.7" r="1.35" fill="#d9452b" />
    </svg>
  );
};
