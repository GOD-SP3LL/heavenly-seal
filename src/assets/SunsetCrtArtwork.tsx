import React from "react";

interface SunsetCrtArtworkProps {
  /** Whether to include the glowing CRT monitor on the right glass side (true for Login/Setup) */
  showCrt?: boolean;
  /** Label shown on the glowing retro CRT phosphor display */
  crtLabel?: string;
}

/**
 * 100% offline SVG artwork replicating Image 3's moody burnt-crimson sunset,
 * coastal silhouette foliage, sunlit golden-olive grass ridge, and glowing retro CRT monitor.
 */
export const SunsetCrtArtwork: React.FC<SunsetCrtArtworkProps> = ({
  showCrt = true,
  crtLabel = "HEAVENLY SEAL",
}) => {
  return (
    <svg
      viewBox="0 0 1400 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
      }}
    >
      <defs>
        {/* Diagonal moody teal-to-crimson sunset atmosphere (Image 3 exact gradient) */}
        <linearGradient id="sunsetSkyBase" x1="8%" y1="6%" x2="96%" y2="62%">
          <stop offset="0%" stopColor="#172226" />
          <stop offset="32%" stopColor="#261b18" />
          <stop offset="62%" stopColor="#6f2213" />
          <stop offset="86%" stopColor="#be3c19" />
          <stop offset="100%" stopColor="#df5022" />
        </linearGradient>

        {/* Warm glowing radial sunset bloom on the right horizon */}
        <radialGradient id="sunsetHorizonGlow" cx="84%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#f26b30" stopOpacity="0.68" />
          <stop offset="42%" stopColor="#be3918" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#1b1412" stopOpacity="0" />
        </radialGradient>

        {/* Rolling distant sunset hills */}
        <linearGradient id="distantHillGrad" x1="20%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#3b1d14" />
          <stop offset="55%" stopColor="#5e2414" />
          <stop offset="100%" stopColor="#261710" />
        </linearGradient>

        {/* Foreground grassy hill catching warm amber sunlight */}
        <linearGradient id="sunsetGrassGrad" x1="58%" y1="0%" x2="35%" y2="100%">
          <stop offset="0%" stopColor="#7b5c28" />
          <stop offset="28%" stopColor="#4f4821" />
          <stop offset="65%" stopColor="#252414" />
          <stop offset="100%" stopColor="#0e0f0c" />
        </linearGradient>

        {/* CRT housing & glow gradients */}
        <linearGradient id="sunsetCrtSide" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#353b42" />
          <stop offset="100%" stopColor="#1b1f24" />
        </linearGradient>

        <linearGradient id="sunsetCrtFront" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#504944" />
          <stop offset="45%" stopColor="#2d2b2b" />
          <stop offset="100%" stopColor="#1a1818" />
        </linearGradient>

        <radialGradient id="crtPhosphorGlow" cx="50%" cy="46%" r="62%">
          <stop offset="0%" stopColor="#fff1c9" />
          <stop offset="58%" stopColor="#f4cb87" />
          <stop offset="92%" stopColor="#d9904c" />
          <stop offset="100%" stopColor="#ab572c" />
        </radialGradient>

        <radialGradient id="crtAmbientLight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f5ae68" stopOpacity="0.34" />
          <stop offset="60%" stopColor="#d95224" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <filter id="sunsetSoftBlur" x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="8" />
        </filter>

        <filter id="sunsetFoliage" x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.042" numOctaves="4" seed="11" result="leafNoise" />
          <feDisplacementMap in="SourceGraphic" in2="leafNoise" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>

        <filter id="sunsetGrain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.72"
            numOctaves="3"
            seed="7"
            stitchTiles="stitch"
            result="noise"
          />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feComponentTransfer in="mono">
            <feFuncA type="linear" slope="0.09" />
          </feComponentTransfer>
        </filter>
      </defs>

      {/* 1. Sky Atmosphere */}
      <rect width="1400" height="900" fill="url(#sunsetSkyBase)" />
      <rect width="1400" height="900" fill="url(#sunsetHorizonGlow)" />

      {/* 2. Soft Layered Distant Mountain Ridges */}
      <path
        d="M -20 470 Q 260 405 560 445 Q 890 495 1180 420 Q 1300 392 1420 412 L 1420 900 L -20 900 Z"
        fill="url(#distantHillGrad)"
        opacity="0.72"
      />
      <path
        d="M 420 510 Q 740 442 1040 498 Q 1240 532 1420 482 L 1420 900 L 420 900 Z"
        fill="#442113"
        opacity="0.78"
      />

      {/* 3. Foreground Sunlit Grassy Knoll */}
      <path
        d="M -20 695 Q 320 645 640 592 Q 915 546 1165 595 Q 1300 622 1420 665 L 1420 900 L -20 900 Z"
        fill="url(#sunsetGrassGrad)"
      />
      {/* Warm golden grass sheen on hill ridge */}
      <ellipse cx="905" cy="606" rx="290" ry="44" fill="#9a682c" opacity="0.34" filter="url(#sunsetSoftBlur)" />
      <ellipse cx="770" cy="650" rx="220" ry="38" fill="#6d5d27" opacity="0.32" filter="url(#sunsetSoftBlur)" />

      {/* 4. Dark Silhouetted Coastal Shrubbery on Left (Image 3 depth) */}
      <g filter="url(#sunsetFoliage)">
        <circle cx="-10" cy="360" r="145" fill="#0d110e" />
        <circle cx="85" cy="435" r="120" fill="#101510" />
        <circle cx="25" cy="540" r="145" fill="#0c0f0b" />
        <circle cx="155" cy="545" r="95" fill="#141812" />
        <circle cx="95" cy="665" r="135" fill="#0b0d09" />
        <circle cx="235" cy="690" r="95" fill="#12140e" />
        {/* Warm rim leaf catches */}
        <circle cx="165" cy="495" r="46" fill="#2c2416" opacity="0.45" />
        <circle cx="230" cy="625" r="38" fill="#342615" opacity="0.4" />
      </g>

      {/* 5. Retro Glowing CRT Monitor Seated on the Hill (Aligned inside Right Glass Panel) */}
      {showCrt && (
        <g transform="translate(895, 340)">
          {/* Ambient sunset bounce & phosphor glow */}
          <circle cx="95" cy="105" r="195" fill="url(#crtAmbientLight)" />
          {/* Cast shadow onto grassy mound */}
          <ellipse cx="82" cy="238" rx="145" ry="24" fill="#090907" opacity="0.72" />

          {/* Right/Back depth casing catching burnt-orange sunset rim */}
          <polygon
            points="178,12 220,30 220,214 178,224"
            fill="url(#sunsetCrtSide)"
            stroke="#c4572c"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          {/* Top bezel rim */}
          <polygon
            points="16,6 178,12 220,30 56,22"
            fill="#614236"
            stroke="#e86f38"
            strokeWidth="1.2"
            strokeOpacity="0.7"
          />
          {/* Main front CRT cabinet */}
          <rect
            x="10"
            y="10"
            width="172"
            height="214"
            rx="10"
            fill="url(#sunsetCrtFront)"
            stroke="#df6c38"
            strokeWidth="1.4"
            strokeOpacity="0.55"
          />

          {/* Recessed inner bezel frame */}
          <rect
            x="24"
            y="24"
            width="144"
            height="144"
            rx="12"
            fill="#171414"
            stroke="#0e0c0c"
            strokeWidth="2"
          />

          {/* Warm Amber Glowing CRT Phosphor Glass */}
          <rect
            x="30"
            y="30"
            width="132"
            height="132"
            rx="14"
            fill="url(#crtPhosphorGlow)"
            stroke="#d95826"
            strokeWidth="2.5"
          />

          {/* Subtle curved glass specular reflection */}
          <path
            d="M 36 42 Q 96 34 156 42 L 156 62 Q 96 54 36 62 Z"
            fill="#ffffff"
            opacity="0.16"
          />

          {/* Prison Realm / Seal Geometric Mark on CRT Display */}
          <g transform="translate(96, 88)">
            {/* Isometric seal glyph */}
            <polygon
              points="0,-24 22,-11 22,13 0,26 -22,13 -22,-11"
              fill="rgba(26, 20, 16, 0.08)"
              stroke="#221914"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M -22,-11 L 0,2 L 22,-11 M 0,2 L 0,26"
              fill="none"
              stroke="#221914"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Eye mark */}
            <path d="M -11,-11 Q 0,-18 11,-11 Q 0,-4 -11,-11 Z" fill="#221914" />
            <circle cx="0" cy="-11" r="2.2" fill="#f4cb87" />
          </g>

          <text
            x="96"
            y="136"
            textAnchor="middle"
            fill="#241a15"
            fontFamily="var(--font-sans)"
            fontSize="11"
            fontWeight="700"
            letterSpacing="0.14em"
          >
            {crtLabel}
          </text>

          {/* Lower front bezel square power button (Image 3 signature detail) */}
          <rect
            x="89"
            y="186"
            width="14"
            height="14"
            rx="2.5"
            fill="#211c1b"
            stroke="#453c38"
            strokeWidth="1"
          />
          <rect x="93" y="190" width="6" height="6" rx="1" fill="#c93d1f" />
        </g>
      )}

      {/* 6. Subtle Foreground Grass Silhouettes */}
      <g opacity="0.65">
        <ellipse cx="470" cy="845" rx="280" ry="68" fill="#0b0c09" />
        <ellipse cx="1060" cy="865" rx="340" ry="72" fill="#0c0d0a" />
      </g>

      {/* 7. Bottom Edge Vignette & Analog Grain */}
      <rect width="1400" height="900" filter="url(#sunsetGrain)" style={{ mixBlendMode: "overlay" }} />
    </svg>
  );
};
