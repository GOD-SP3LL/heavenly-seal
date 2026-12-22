import React, { useEffect, useMemo, useRef, useState } from "react";

type Axis = "x" | "y" | "z";
type FaceKey = "U" | "D" | "F" | "B" | "R" | "L";

interface MoveDef {
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

interface CubieState {
  id: number;
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
  z: -1 | 0 | 1;
}

/**
 * Endless calm rotation sequence (never stops to solve or reset;
 * never repeats the same axis twice in a row).
 */
const PERPETUAL_MOVES: MoveDef[] = [
  { axis: "y", layer: -1, dir: 1 },
  { axis: "x", layer: 1, dir: -1 },
  { axis: "z", layer: 1, dir: 1 },
  { axis: "y", layer: 1, dir: -1 },
  { axis: "x", layer: -1, dir: 1 },
  { axis: "z", layer: -1, dir: -1 },
  { axis: "y", layer: 0, dir: 1 },
  { axis: "x", layer: 1, dir: 1 },
  { axis: "z", layer: 1, dir: -1 },
  { axis: "y", layer: -1, dir: -1 },
  { axis: "x", layer: 0, dir: -1 },
  { axis: "z", layer: 0, dir: 1 },
];

function createCubies(): CubieState[] {
  const cubies: CubieState[] = [];
  let id = 0;
  for (const x of [-1, 0, 1] as const) {
    for (const y of [-1, 0, 1] as const) {
      for (const z of [-1, 0, 1] as const) {
        cubies.push({ id: id++, x, y, z });
      }
    }
  }
  return cubies;
}

function applyMove(cube: CubieState[], move: MoveDef): CubieState[] {
  const { axis, layer, dir } = move;
  return cube.map((c) => {
    const coord = axis === "x" ? c.x : axis === "y" ? c.y : c.z;
    if (coord !== layer) return c;

    let { x, y, z } = c;
    if (axis === "x") {
      if (dir === 1) {
        const ny = z as -1 | 0 | 1;
        const nz = -y as -1 | 0 | 1;
        y = ny;
        z = nz;
      } else {
        const ny = -z as -1 | 0 | 1;
        const nz = y as -1 | 0 | 1;
        y = ny;
        z = nz;
      }
    } else if (axis === "y") {
      if (dir === 1) {
        const nx = z as -1 | 0 | 1;
        const nz = -x as -1 | 0 | 1;
        x = nx;
        z = nz;
      } else {
        const nx = -z as -1 | 0 | 1;
        const nz = x as -1 | 0 | 1;
        x = nx;
        z = nz;
      }
    } else if (dir === 1) {
      const nx = -y as -1 | 0 | 1;
      const ny = x as -1 | 0 | 1;
      x = nx;
      y = ny;
    } else {
      const nx = y as -1 | 0 | 1;
      const ny = -x as -1 | 0 | 1;
      x = nx;
      y = ny;
    }

    return { ...c, x, y, z };
  });
}

const CUBIE_SIZE = 24;
const CUBIE_STEP = 26;
const HALF = CUBIE_SIZE / 2;
const MOVE_DURATION_MS = 540;

const FACE_GLASS_STYLES: Record<FaceKey, React.CSSProperties> = {
  U: {
    background:
      "linear-gradient(145deg, rgba(255, 248, 232, 0.24) 0%, rgba(255, 224, 175, 0.08) 100%)",
    border: "2px solid rgba(255, 242, 214, 0.56)",
  },
  F: {
    background:
      "linear-gradient(155deg, rgba(255, 244, 226, 0.14) 0%, rgba(255, 214, 162, 0.05) 100%)",
    border: "2px solid rgba(255, 236, 200, 0.42)",
  },
  R: {
    background:
      "linear-gradient(140deg, rgba(255, 234, 198, 0.11) 0%, rgba(255, 200, 128, 0.03) 100%)",
    border: "2px solid rgba(255, 228, 186, 0.34)",
  },
  L: {
    background:
      "linear-gradient(160deg, rgba(255, 250, 240, 0.13) 0%, rgba(255, 226, 184, 0.04) 100%)",
    border: "2px solid rgba(255, 236, 204, 0.36)",
  },
  B: {
    background: "rgba(255, 240, 216, 0.05)",
    border: "2px solid rgba(255, 232, 194, 0.24)",
  },
  D: {
    background: "rgba(255, 228, 188, 0.04)",
    border: "2px solid rgba(255, 224, 180, 0.22)",
  },
};

/**
 * Pure CSS-3D translucent smoked/amber glass Rubik's Cube that perpetually
 * turns 90-degree slices in a calm endless loop matching the dark glass About card.
 */
export const SelfSolvingRubiksCube: React.FC = () => {
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches),
    []
  );

  const [cubies, setCubies] = useState<CubieState[]>(createCubies);
  const [activeMove, setActiveMove] = useState<MoveDef | null>(null);
  const [animating, setAnimating] = useState(false);

  const stepRef = useRef(0);

  useEffect(() => {
    if (reducedMotion) return undefined;

    let timer = 0;
    let innerTimer = 0;
    let cancelled = false;

    const runStep = () => {
      if (cancelled) return;
      const move = PERPETUAL_MOVES[stepRef.current % PERPETUAL_MOVES.length];
      stepRef.current += 1;

      setActiveMove(move);
      setAnimating(false);

      innerTimer = window.setTimeout(() => {
        if (cancelled) return;
        setAnimating(true);

        timer = window.setTimeout(() => {
          if (cancelled) return;
          setCubies((prev) => applyMove(prev, move));
          setActiveMove(null);
          setAnimating(false);
          timer = window.setTimeout(runStep, 120);
        }, MOVE_DURATION_MS + 24);
      }, 24);
    };

    timer = window.setTimeout(runStep, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(innerTimer);
    };
  }, [reducedMotion]);

  const inActiveSlice = (c: CubieState): boolean => {
    if (!activeMove) return false;
    const coord =
      activeMove.axis === "x" ? c.x : activeMove.axis === "y" ? c.y : c.z;
    return coord === activeMove.layer;
  };

  const sliceTransform =
    activeMove && animating
      ? activeMove.axis === "x"
        ? `rotateX(${activeMove.dir * 90}deg)`
        : activeMove.axis === "y"
          ? `rotateY(${activeMove.dir * 90}deg)`
          : `rotateZ(${activeMove.dir * 90}deg)`
      : "rotateX(0deg)";

  const renderCubie = (c: CubieState) => (
    <div
      key={c.id}
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: CUBIE_SIZE,
        height: CUBIE_SIZE,
        marginLeft: -HALF,
        marginTop: -HALF,
        transformStyle: "preserve-3d",
        transform: `translate3d(${c.x * CUBIE_STEP}px, ${c.y * CUBIE_STEP}px, ${c.z * CUBIE_STEP}px)`,
      }}
    >
      {(
        [
          ["F", `translateZ(${HALF}px)`],
          ["B", `rotateY(180deg) translateZ(${HALF}px)`],
          ["R", `rotateY(90deg) translateZ(${HALF}px)`],
          ["L", `rotateY(-90deg) translateZ(${HALF}px)`],
          ["U", `rotateX(90deg) translateZ(${HALF}px)`],
          ["D", `rotateX(-90deg) translateZ(${HALF}px)`],
        ] as const
      ).map(([face, faceTransform]) => (
        <div
          key={face}
          style={{
            position: "absolute",
            inset: 0,
            boxSizing: "border-box",
            borderRadius: 4,
            ...FACE_GLASS_STYLES[face],
            boxShadow:
              "inset 0 1px 2px rgba(255, 250, 238, 0.24), inset 0 -1px 2px rgba(0, 0, 0, 0.18)",
            transform: faceTransform,
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      aria-label="Animated 3D glass cube"
      style={{
        position: "relative",
        width: 122,
        height: 122,
        perspective: 460,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {/* Soft warm inner refraction core behind the glass cube */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          width: 78,
          height: 78,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(255, 224, 174, 0.24) 0%, rgba(255, 198, 128, 0.06) 52%, transparent 76%)",
        }}
      />

      <div
        className="hs-cube-orbit"
        style={{
          position: "relative",
          width: CUBIE_SIZE,
          height: CUBIE_SIZE,
          transformStyle: "preserve-3d",
          transform: "rotateX(-24deg) rotateY(36deg)",
        }}
      >
        {cubies.filter((c) => !inActiveSlice(c)).map(renderCubie)}

        <div
          style={{
            position: "absolute",
            inset: 0,
            transformStyle: "preserve-3d",
            transform: sliceTransform,
            transition: animating
              ? `transform ${MOVE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
              : "none",
          }}
        >
          {cubies.filter(inActiveSlice).map(renderCubie)}
        </div>
      </div>
    </div>
  );
};
