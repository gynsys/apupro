import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DISPLAY_FONT } from "../fonts";

const DIGITS: readonly {
  readonly char: string;
  readonly delay: number;
  readonly fromX: number;
  readonly fromY: number;
}[] = [
  { char: "3", delay: 18, fromX: 340, fromY: -150 },
  { char: "6", delay: 36, fromX: 380, fromY: 140 },
  { char: "0", delay: 54, fromX: 420, fromY: -140 },
];

export const KostosLogoAnimated: React.FC<{
  readonly withExit?: boolean;
}> = ({ withExit = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoProg = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 150, mass: 0.9 },
  });

  const kostosProg = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 15, stiffness: 160 },
  });

  const haloScale = interpolate(frame, [0, 32], [0.4, 1.38], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const haloOpacity = interpolate(frame, [0, 10, 38], [0.5, 0.38, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exitOpacity = withExit
    ? interpolate(frame, [74, 105], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  const exitScale = withExit
    ? interpolate(frame, [74, 105], [1, 0.9], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.4, 0, 1, 1),
      })
    : 1;

  const logoScale = interpolate(logoProg, [0, 1], [0.45, 1]);
  const logoRotate = interpolate(logoProg, [0, 1], [-10, 0]);
  const kostosX = interpolate(kostosProg, [0, 1], [-65, 0]);
  const kostosScale = interpolate(kostosProg, [0, 1], [0.78, 1]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#ffffff",
        backgroundImage:
          "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
        backgroundSize: "72px 72px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
        opacity: exitOpacity,
        transform: `scale(${exitScale})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 460,
          height: 460,
          borderRadius: "9999px",
          border: "5px solid #f59e0b",
          opacity: haloOpacity * exitOpacity,
          transform: `scale(${haloScale})`,
        }}
      />

      <Img
        src={staticFile("kosto-logo.png")}
        style={{
          width: 340,
          height: 340,
          objectFit: "contain",
          opacity: interpolate(frame, [0, 8], [0.25, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          transform: `scale(${logoScale}) rotate(${logoRotate}deg)`,
        }}
      />

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 132,
          fontWeight: 900,
          lineHeight: 0.95,
          letterSpacing: "-0.02em",
          display: "flex",
          alignItems: "baseline",
        }}
      >
        <span
          style={{
            color: "#0b1d33",
            display: "inline-block",
            opacity: interpolate(frame, [6, 16], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            transform: `translateX(${kostosX}px) scale(${kostosScale})`,
          }}
        >
          Kostos
        </span>

        <span style={{ display: "inline-flex" }}>
          {DIGITS.map((d) => {
            const p = spring({
              frame: Math.max(0, frame - d.delay),
              fps,
              config: { damping: 16, stiffness: 82, mass: 1.15 },
            });
            const opacity = interpolate(frame, [d.delay, d.delay + 10], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const x = interpolate(p, [0, 1], [d.fromX, 0]);
            const y = interpolate(p, [0, 1], [d.fromY, 0]);
            const s = interpolate(p, [0, 1], [12, 1]);

            return (
              <span
                key={d.char}
                style={{
                  color: "#f59e0b",
                  display: "inline-block",
                  opacity,
                  transform: `translate(${x}px, ${y}px) scale(${s})`,
                }}
              >
                {d.char}
              </span>
            );
          })}
        </span>
      </div>
    </AbsoluteFill>
  );
};
