import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AlertTriangle, Clock, FileWarning } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedPainCard: React.FC<{
  readonly delaySeconds: number;
  readonly strikeDelaySeconds: number;
  readonly icon: React.ReactNode;
  readonly label: string;
}> = ({ delaySeconds, strikeDelaySeconds, icon, label }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.45 * fps;
  const strikeStart = strikeDelaySeconds * fps;
  const strikeEnd = strikeStart + 0.3 * fps;

  const strikeWidth = interpolate(frame, [strikeStart, strikeEnd], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const cardOpacity = interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 24,
        padding: "28px 32px",
        borderRadius: 28,
        backgroundColor: "rgba(15, 23, 42, 0.88)",
        border: "2px solid rgba(239, 68, 68, 0.35)",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)",
        opacity: cardOpacity,
        translate: interpolate(frame, [start, end], ["0px 36px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 18, stiffness: 160 }),
        }),
      }}
    >
      <div
        style={{
          width: 68,
          height: 68,
          borderRadius: 20,
          backgroundColor: "rgba(239, 68, 68, 0.16)",
          border: "1px solid rgba(239, 68, 68, 0.4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 40,
          fontWeight: 600,
          color: "#f1f5f9",
          lineHeight: 1.2,
        }}
      >
        {label}
      </div>
      {/* Animated strike-through bar */}
      <div
        style={{
          position: "absolute",
          left: 28,
          top: "50%",
          height: 6,
          width: `${strikeWidth * 0.9}%`,
          borderRadius: 999,
          backgroundColor: "#ef4444",
          boxShadow: "0 0 18px rgba(239, 68, 68, 0.8)",
          translate: "0px -3px",
        }}
      />
    </div>
  );
};

const AnimatedPunchline: React.FC<{
  readonly children: React.ReactNode;
}> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = 3.2 * fps;
  const end = 3.8 * fps;

  return (
    <div
      style={{
        fontFamily: BODY_FONT,
        fontSize: 46,
        fontWeight: 700,
        color: "#fbbf24",
        textAlign: "center",
        lineHeight: 1.2,
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.16, 1, 0.3, 1),
        }),
        scale: interpolate(frame, [start, end], [0.9, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 16, stiffness: 180 }),
          output: "perceptual-scale",
        }),
      }}
    >
      {children}
    </div>
  );
};

const SceneHookInner = ({
  badgeText,
  headline,
  punchline,
}: {
  readonly badgeText: string;
  readonly headline: string;
  readonly punchline: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#ef4444" secondaryColor="#f59e0b" />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "160px 84px 180px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <Interactive.Div
            name="Hook Badge"
            style={{
              alignSelf: "flex-start",
              padding: "14px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(239, 68, 68, 0.14)",
              border: "2px solid rgba(239, 68, 68, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#fca5a5",
              scale: interpolate(frame, [0, 0.35 * fps], [0.94, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 16, stiffness: 170 }),
                output: "perceptual-scale",
              }),
            }}
          >
            {badgeText}
          </Interactive.Div>

          <Interactive.Div
            name="Hook Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 104,
              fontWeight: 900,
              lineHeight: 0.96,
              letterSpacing: "-0.01em",
              color: "#ffffff",
              textTransform: "uppercase",
              opacity: interpolate(frame, [0, 0.35 * fps], [0.85, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
              translate: interpolate(frame, [0, 0.45 * fps], ["0px 18px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 18, stiffness: 160 }),
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <AnimatedPainCard
            delaySeconds={0.75}
            strikeDelaySeconds={2.4}
            icon={<FileWarning size={36} color="#f87171" />}
            label="Hojas de Excel rotas y lentas"
          />
          <AnimatedPainCard
            delaySeconds={1.15}
            strikeDelaySeconds={2.65}
            icon={<AlertTriangle size={36} color="#f87171" />}
            label="Precios desactualizados cada semana"
          />
          <AnimatedPainCard
            delaySeconds={1.55}
            strikeDelaySeconds={2.9}
            icon={<Clock size={36} color="#f87171" />}
            label="Horas cuadrando cuadrillas y HH"
          />
        </div>

        <AnimatedPunchline>{punchline}</AnimatedPunchline>
      </div>
    </>
  );
};

export const SceneHook = Interactive.create({
  Component: SceneHookInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "INGENIEROS Y CONTRATISTAS",
      description: "Etiqueta superior",
    },
    headline: {
      type: "string",
      default: "¿Sigues armando APUs a mano?",
      description: "Titular principal",
    },
    punchline: {
      type: "string",
      default: "Hay una forma 10x más rápida.",
      description: "Remate inferior",
    },
  },
});
