import React, { useEffect, useState } from "react";
import mascotPortraitIdle from "./mascot_portrait.jpg";
import mascotPortraitCover from "./mascot_portrait_cover.jpg";
import mascotPortraitPeek from "./mascot_portrait_peek.jpg";

export type MascotPose = "idle" | "cover" | "peek";

export interface MascotPoseStageProps {
  isFocused: boolean;
  hasValue: boolean;
  showPassword: boolean;
}

const POSE_LAYERS: Array<{ id: MascotPose; src: string; alt: string }> = [
  {
    id: "idle",
    src: mascotPortraitIdle,
    alt: "Heavenly Seal mascot holding a brass key",
  },
  {
    id: "cover",
    src: mascotPortraitCover,
    alt: "Heavenly Seal mascot covering both eyes",
  },
  {
    id: "peek",
    src: mascotPortraitPeek,
    alt: "Heavenly Seal mascot peeking through her fingers",
  },
];

/**
 * Full-bleed pixel-locked 3-pose mascot crossfade stage (`idle` -> `cover` -> `peek`).
 * Stacks all 3 frames simultaneously for zero preload lag, transitioning exclusively via
 * GPU-composited opacity and subtle transform (`220ms cubic-bezier(0.22, 1, 0.36, 1)`).
 */
export const MascotPoseStage: React.FC<MascotPoseStageProps> = ({
  isFocused,
  hasValue,
  showPassword,
}) => {
  const [hasStartedPeeking, setHasStartedPeeking] = useState(false);

  // Start covered when focused/typing, then peek ONCE and stay peeking (no loop).
  useEffect(() => {
    if (showPassword) {
      setHasStartedPeeking(true);
      return undefined;
    }

    if (!isFocused && !hasValue) {
      setHasStartedPeeking(false);
      return undefined;
    }

    // Already peeking — stay peeking until user blurs with an empty field / resets.
    if (hasStartedPeeking) {
      return undefined;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion) {
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setHasStartedPeeking(true);
    }, 1250);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [isFocused, hasValue, showPassword, hasStartedPeeking]);

  const activePose: MascotPose = showPassword
    ? "peek"
    : isFocused || hasValue
      ? hasStartedPeeking
        ? "peek"
        : "cover"
      : "idle";

  return (
    <>
      {POSE_LAYERS.map((layer) => {
        const isActive = activePose === layer.id;
        return (
          <img
            key={layer.id}
            src={layer.src}
            alt={isActive ? layer.alt : ""}
            aria-hidden={!isActive}
            draggable={false}
            className="hs-pose-layer"
            style={{
              opacity: isActive ? 1 : 0,
              transform: isActive
                ? "translate3d(0, 0, 0) scale(1)"
                : "translate3d(0, 1px, 0) scale(1.006)",
            }}
          />
        );
      })}
    </>
  );
};
