import React from "react";
import loginSceneBg from "./login_scene_bg.jpg";

/**
 * Full-bleed Image 3 sunset hill + 3/4-angled photorealistic glowing CRT monitor
 * backdrop with integrated Prison Realm phosphor screen rendering.
 */
export const SunsetLoginBackdrop: React.FC = () => {
  return (
    <>
      <img
        src={loginSceneBg}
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

      {/* Subtle atmospheric edge depth scrim */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 66% 48%, rgba(0, 0, 0, 0.03) 25%, rgba(6, 7, 9, 0.36) 100%)",
          pointerEvents: "none",
        }}
      />
    </>
  );
};
