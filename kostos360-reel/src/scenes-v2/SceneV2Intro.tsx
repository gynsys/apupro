import React from "react";
import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const CenterOutLogoReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: 0s -> 2.8s enter from center & hold; 2.8s -> 3.3s fade/scale out
  const enterScale = interpolate(frame, [0, 0.75 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 14, stiffness: 140 }),
    output: "perceptual-scale",
  });

  const exitScale = interpolate(frame, [2.75 * fps, 3.25 * fps], [1, 0.86], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.4, 0, 1, 1),
    output: "perceptual-scale",
  });

  const enterOpacity = interpolate(frame, [0, 0.35 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exitOpacity = interpolate(frame, [2.75 * fps, 3.25 * fps], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const wordmarkSpread = interpolate(frame, [0.35 * fps, 0.95 * fps], [0.78, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 16, stiffness: 150 }),
    output: "perceptual-scale",
  });

  const haloScale = interpolate(frame, [0, 1.1 * fps], [0.2, 1.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    output: "perceptual-scale",
  });

  const haloOpacity =
    interpolate(frame, [0, 0.4 * fps, 1.3 * fps], [0, 0.35, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) * exitOpacity;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        opacity: enterOpacity * exitOpacity,
        scale: frame < 2.75 * fps ? enterScale : exitScale,
        pointerEvents: "none",
      }}
    >
      {/* Expanding architectural ring from center */}
      <div
        style={{
          position: "absolute",
          width: 440,
          height: 440,
          borderRadius: "9999px",
          border: "4px solid #f59e0b",
          opacity: haloOpacity,
          scale: haloScale,
        }}
      />

      <Img
        name="Logo Kostos360 Centro"
        src={staticFile("kosto-logo.png")}
        style={{
          width: 340,
          height: 340,
          objectFit: "contain",
        }}
      />

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 132,
          fontWeight: 900,
          lineHeight: 0.95,
          letterSpacing: "-0.02em",
          scale: wordmarkSpread,
        }}
      >
        <span style={{ color: "#0b1d33" }}>Kostos</span>
        <span style={{ color: "#f59e0b" }}>360</span>
      </div>
    </div>
  );
};

const AnimatedBornMessage: React.FC<{
  readonly headline: string;
  readonly subtext: string;
}> = ({ headline, subtext }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = 3.35 * fps;
  const end = 4.0 * fps;

  const lineWidth = interpolate(frame, [4.05 * fps, 4.75 * fps], [0, 260], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        padding: "160px 84px 180px 84px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 40,
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale: interpolate(frame, [start, end], [0.88, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 16, stiffness: 155 }),
          output: "perceptual-scale",
        }),
      }}
    >
      <div
        style={{
          padding: "14px 30px",
          borderRadius: 999,
          backgroundColor: "rgba(245, 158, 11, 0.14)",
          border: "2px solid rgba(245, 158, 11, 0.5)",
          fontFamily: BODY_FONT,
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: "#b45309",
          textTransform: "uppercase",
        }}
      >
        INGENIERÍA DE COSTOS
      </div>

      <Interactive.Div
        name="Mensaje Nacimiento"
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 98,
          fontWeight: 900,
          lineHeight: 1.0,
          textAlign: "center",
          textTransform: "uppercase",
          color: "#0b1d33",
        }}
      >
        {headline}
      </Interactive.Div>

      <div
        style={{
          width: lineWidth,
          height: 8,
          borderRadius: 999,
          background: "linear-gradient(90deg, #0b1d33 0%, #f59e0b 100%)",
        }}
      />

      <Interactive.Div
        name="Subtexto Nacimiento"
        style={{
          fontFamily: BODY_FONT,
          fontSize: 44,
          fontWeight: 600,
          textAlign: "center",
          lineHeight: 1.3,
          color: "#334155",
          opacity: interpolate(frame, [4.2 * fps, 4.8 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {subtext}
      </Interactive.Div>
    </div>
  );
};

const SceneV2IntroInner = ({
  headline,
  subtext,
}: {
  readonly headline: string;
  readonly subtext: string;
}) => {
  return (
    <>
      {/* Clean white background with subtle architectural drafting grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#ffffff",
          backgroundImage:
            "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      <CenterOutLogoReveal />
      <AnimatedBornMessage headline={headline} subtext={subtext} />
    </>
  );
};

export const SceneV2Intro = Interactive.create({
  Component: SceneV2IntroInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    headline: {
      type: "string",
      default: "Nace una nueva forma de generar presupuestos y APUs",
      description: "Mensaje principal",
    },
    subtext: {
      type: "string",
      default: "Más rápida, precisa e inteligente.",
      description: "Subtítulo de apoyo",
    },
  },
});
