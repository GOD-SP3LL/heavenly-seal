import React, { useMemo } from "react";

interface ErrorDigitsOverlayProps {
  errorCode: number;
}

/**
 * Custom architectural geometric glyph paths in a 130x220 box,
 * matching Image 1's slender translucent 404 numerals (including the diagonal-slashed 0).
 */
const DIGIT_PATHS: Record<string, string[]> = {
  "0": [
    "M 65 14 C 102 14 116 42 116 110 C 116 178 102 206 65 206 C 28 206 14 178 14 110 C 14 42 28 14 65 14 Z",
    "M 34 172 L 96 48",
  ],
  "1": [
    "M 42 42 L 72 16 L 72 206",
    "M 40 206 L 102 206",
  ],
  "2": [
    "M 22 60 C 22 28 42 14 68 14 C 95 14 112 30 112 58 C 112 88 86 112 22 206 L 114 206",
  ],
  "3": [
    "M 24 44 C 34 22 50 14 68 14 C 96 14 112 32 112 58 C 112 84 94 102 64 104 C 96 106 114 126 114 156 C 114 186 95 206 66 206 C 46 206 30 198 20 176",
  ],
  "4": [
    "M 86 206 L 86 16 L 18 144 L 116 144",
  ],
  "5": [
    "M 106 16 L 30 16 L 24 98 C 36 88 52 84 68 84 C 98 84 114 108 114 144 C 114 182 94 206 62 206 C 40 206 24 194 18 176",
  ],
  "6": [
    "M 96 24 C 82 14 62 14 46 24 C 24 38 16 74 16 122 C 16 176 34 206 66 206 C 98 206 114 180 114 144 C 114 108 96 88 66 88 C 40 88 22 106 18 134",
  ],
  "7": [
    "M 18 16 L 114 16 L 52 206",
  ],
  "8": [
    "M 65 14 C 92 14 108 32 108 58 C 108 82 92 100 65 104 C 38 100 22 82 22 58 C 22 32 38 14 65 14 Z",
    "M 65 104 C 96 108 114 128 114 156 C 114 186 95 206 65 206 C 35 206 16 186 16 156 C 16 128 34 108 65 104 Z",
  ],
  "9": [
    "M 34 196 C 48 206 68 206 84 196 C 106 182 114 146 114 98 C 114 44 96 14 64 14 C 32 14 16 40 16 76 C 16 112 34 132 64 132 C 90 132 108 114 112 86",
  ],
};

/**
 * Giant translucent architectural error code numerals rendered over the upper-right
 * sky of error_scene_bg.jpg, matching Image 1's vertical fade and diagonal-slashed zero.
 */
export const ErrorDigitsOverlay: React.FC<ErrorDigitsOverlayProps> = ({
  errorCode,
}) => {
  const digits = useMemo(() => String(errorCode).split(""), [errorCode]);
  const totalWidth = Math.max(1, digits.length) * 144;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 224`}
      aria-hidden="true"
      style={{
        width: "100%",
        height: "auto",
        display: "block",
        overflow: "visible",
      }}
    >
      <defs>
        <linearGradient id="hsDigitFade" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.58" />
          <stop offset="56%" stopColor="#f3f6f7" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#e4ecee" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      <g
        fill="none"
        stroke="url(#hsDigitFade)"
        strokeWidth="16"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      >
        {digits.map((ch, idx) => {
          const paths = DIGIT_PATHS[ch] ?? DIGIT_PATHS["0"];
          return (
            <g key={`${ch}-${idx}`} transform={`translate(${idx * 142}, 2)`}>
              {paths.map((d, pIdx) => (
                <path key={pIdx} d={d} />
              ))}
            </g>
          );
        })}
      </g>
    </svg>
  );
};

/**
 * Subtle top-left minimalist circular monogram matching Image 1's corner badge.
 */
export const TopLeftSealMark: React.FC = () => (
  <svg
    width="34"
    height="34"
    viewBox="0 0 40 40"
    aria-hidden="true"
    style={{ display: "block", opacity: 0.44 }}
  >
    <circle cx="20" cy="20" r="17" fill="none" stroke="#eef2f4" strokeWidth="1.4" />
    <path
      d="M 9 20 A 11 11 0 0 1 31 20 M 20 9 L 20 20 L 29 20"
      fill="none"
      stroke="#eef2f4"
      strokeWidth="1.4"
    />
  </svg>
);
