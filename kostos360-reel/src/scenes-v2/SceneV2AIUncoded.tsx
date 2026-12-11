import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Cpu, Layers, Sparkles } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedAIStep: React.FC<{
  readonly stepNumber: string;
  readonly title: string;
  readonly detail: string;
  readonly icon: React.ReactNode;
  readonly delaySeconds: number;
}> = ({ stepNumber, title, detail, icon, delaySeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.45 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        padding: "32px 32px",
        borderRadius: 28,
        backgroundColor: "rgba(15, 23, 42, 0.9)",
        border: "2px solid rgba(96, 165, 250, 0.35)",
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["0px 32px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 17, stiffness: 165 }),
        }),
      }}
    >
      <div
        style={{
          width: 78,
          height: 78,
          borderRadius: 22,
          backgroundColor: "rgba(37, 99, 235, 0.22)",
          border: "1px solid rgba(96, 165, 250, 0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 36,
            fontWeight: 700,
            color: "#ffffff",
          }}
        >
          <span style={{ color: "#fbbf24", marginRight: 10 }}>{stepNumber}</span>
          {title}
        </div>
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 30,
            fontWeight: 500,
            color: "#94a3b8",
            lineHeight: 1.25,
          }}
        >
          {detail}
        </div>
      </div>
    </div>
  );
};

const SceneV2AIUncodedInner = ({
  badgeText,
  headline,
  subtitle,
}: {
  readonly badgeText: string;
  readonly headline: string;
  readonly subtitle: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#2563eb" secondaryColor="#f59e0b" />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "155px 84px 175px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 64,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 26,
          }}
        >
          <Interactive.Div
            name="AI Uncoded Badge"
            style={{
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(37, 99, 235, 0.2)",
              border: "2px solid rgba(96, 165, 250, 0.5)",
              fontFamily: BODY_FONT,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.05em",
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
            name="AI Uncoded Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 92,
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

          <Interactive.Div
            name="AI Uncoded Subtitle"
            style={{
              fontFamily: BODY_FONT,
              fontSize: 44,
              fontWeight: 600,
              lineHeight: 1.25,
              textAlign: "center",
              color: "#fbbf24",
              opacity: interpolate(frame, [0.45 * fps, 0.9 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {subtitle}
          </Interactive.Div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <AnimatedAIStep
            stepNumber="01"
            title="Describe cualquier partida nueva"
            detail="Incluso partidas especiales fuera de catálogo"
            icon={<Sparkles size={36} color="#fbbf24" />}
            delaySeconds={0.75}
          />
          <AnimatedAIStep
            stepNumber="02"
            title="Modelos de IA entrenados"
            detail="Especializados en ingeniería civil y normativa COVENIN"
            icon={<Cpu size={36} color="#60a5fa" />}
            delaySeconds={1.25}
          />
          <AnimatedAIStep
            stepNumber="03"
            title="APU completo con insumos reales"
            detail="Materiales, equipos y cuadrillas calibradas en segundos"
            icon={<Layers size={36} color="#34d399" />}
            delaySeconds={1.75}
          />
        </div>
      </div>
    </>
  );
};

export const SceneV2AIUncoded = Interactive.create({
  Component: SceneV2AIUncodedInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "¿PARTIDA FUERA DE CATÁLOGO?",
      description: "Etiqueta IA",
    },
    headline: {
      type: "string",
      default: "Generación de APUs no codificados",
      description: "Titular IA",
    },
    subtitle: {
      type: "string",
      default: "Con modelos de IA entrenados para construcción.",
      description: "Subtítulo IA",
    },
  },
});
