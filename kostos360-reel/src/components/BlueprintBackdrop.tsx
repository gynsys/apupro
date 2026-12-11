import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

type BlueprintBackdropProps = {
  readonly accentColor?: string;
  readonly secondaryColor?: string;
};

/**
 * Architectural blueprint grid and ambient glow backdrop for vertical 9:16 scenes.
 */
export const BlueprintBackdrop: React.FC<BlueprintBackdropProps> = ({
  accentColor = "#2563eb",
  secondaryColor = "#f59e0b",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = interpolate(frame, [0, Math.max(durationInFrames - 1, 1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const topOrbY = interpolate(progress, [0, 1], [-40, 40]);
  const bottomOrbY = interpolate(progress, [0, 1], [40, -40]);
  const gridShift = interpolate(progress, [0, 1], [0, 48]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
        backgroundColor: "#020617",
      }}
    >
      {/* Subtle architectural engineering grid */}
      <div
        style={{
          position: "absolute",
          inset: -64,
          backgroundImage:
            "linear-gradient(to right, rgba(59, 130, 246, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(59, 130, 246, 0.08) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          translate: `0px ${gridShift}px`,
        }}
      />

      {/* Top primary glow */}
      <div
        style={{
          position: "absolute",
          top: -180,
          left: -140,
          width: 780,
          height: 780,
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${accentColor}44 0%, transparent 70%)`,
          translate: `0px ${topOrbY}px`,
        }}
      />

      {/* Bottom secondary glow */}
      <div
        style={{
          position: "absolute",
          bottom: -200,
          right: -160,
          width: 760,
          height: 760,
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${secondaryColor}2e 0%, transparent 70%)`,
          translate: `0px ${bottomOrbY}px`,
        }}
      />

      {/* Subtle framing corner ticks respecting 80px/120px safe area */}
      <div
        style={{
          position: "absolute",
          top: 90,
          left: 52,
          width: 28,
          height: 28,
          borderTop: "2px solid rgba(96, 165, 250, 0.35)",
          borderLeft: "2px solid rgba(96, 165, 250, 0.35)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 90,
          right: 52,
          width: 28,
          height: 28,
          borderTop: "2px solid rgba(96, 165, 250, 0.35)",
          borderRight: "2px solid rgba(96, 165, 250, 0.35)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 110,
          left: 52,
          width: 28,
          height: 28,
          borderBottom: "2px solid rgba(96, 165, 250, 0.35)",
          borderLeft: "2px solid rgba(96, 165, 250, 0.35)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 110,
          right: 52,
          width: 28,
          height: 28,
          borderBottom: "2px solid rgba(96, 165, 250, 0.35)",
          borderRight: "2px solid rgba(96, 165, 250, 0.35)",
        }}
      />
    </div>
  );
};
