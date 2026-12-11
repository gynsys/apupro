import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Database } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedCounterCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const rawCount = Math.round(
    interpolate(frame, [0.45 * fps, 1.85 * fps], [0, 16859], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    })
  );

  const formatted = rawCount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const cardScale = interpolate(frame, [0.4 * fps, 1.0 * fps], [0.88, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 16, stiffness: 160 }),
    output: "perceptual-scale",
  });

  const cardOpacity = interpolate(frame, [0.4 * fps, 0.85 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        padding: "56px 40px",
        borderRadius: 38,
        backgroundColor: "rgba(15, 23, 42, 0.9)",
        border: "3px solid rgba(245, 158, 11, 0.5)",
        boxShadow: "0 28px 90px rgba(245, 158, 11, 0.18)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 20,
        opacity: cardOpacity,
        scale: cardScale,
      }}
    >
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 28,
          backgroundColor: "rgba(245, 158, 11, 0.16)",
          border: "2px solid rgba(245, 158, 11, 0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Database size={50} color="#fbbf24" />
      </div>

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 164,
          fontWeight: 900,
          lineHeight: 0.92,
          color: "#fbbf24",
          fontVariantNumeric: "tabular-nums",
          textShadow: "0 0 50px rgba(251, 191, 36, 0.3)",
        }}
      >
        {formatted}
      </div>

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 64,
          fontWeight: 800,
          letterSpacing: "0.08em",
          color: "#ffffff",
          textTransform: "uppercase",
        }}
      >
        PARTIDAS
      </div>
    </div>
  );
};

const SceneV2DatabaseInner = ({
  badgeText,
  headline,
  footerText,
}: {
  readonly badgeText: string;
  readonly headline: string;
  readonly footerText: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#1d4ed8" secondaryColor="#f59e0b" />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "160px 84px 180px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 56,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
          <Interactive.Div
            name="Database Badge"
            style={{
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(59, 130, 246, 0.18)",
              border: "2px solid rgba(96, 165, 250, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#93c5fd",
              opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {badgeText}
          </Interactive.Div>

          <Interactive.Div
            name="Database Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 94,
              fontWeight: 900,
              lineHeight: 0.96,
              textAlign: "center",
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: interpolate(frame, [0.1 * fps, 0.55 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(frame, [0.1 * fps, 0.6 * fps], ["0px 38px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 17, stiffness: 155 }),
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        <AnimatedCounterCard />

        <Interactive.Div
          name="Database Footer"
          style={{
            fontFamily: BODY_FONT,
            fontSize: 44,
            fontWeight: 600,
            textAlign: "center",
            lineHeight: 1.3,
            color: "#cbd5e1",
            opacity: interpolate(frame, [1.85 * fps, 2.35 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {footerText}
        </Interactive.Div>
      </div>
    </>
  );
};

export const SceneV2Database = Interactive.create({
  Component: SceneV2DatabaseInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "CATÁLOGO MAESTRO COVENIN",
      description: "Etiqueta superior",
    },
    headline: {
      type: "string",
      default: "La base de datos más completa de la industria",
      description: "Titular base de datos",
    },
    footerText: {
      type: "string",
      default: "Estructuradas, actualizadas y listas en la nube.",
      description: "Texto inferior",
    },
  },
});
