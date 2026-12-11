import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  Building2,
  Compass,
  Droplets,
  Hammer,
  Route,
  Wrench,
  Zap,
} from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedChapterItem: React.FC<{
  readonly title: string;
  readonly accent: string;
  readonly icon: React.ReactNode;
  readonly delaySeconds: number;
}> = ({ title, accent, icon, delaySeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.42 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        padding: "20px 28px",
        borderRadius: 24,
        backgroundColor: "rgba(15, 23, 42, 0.9)",
        border: `2px solid ${accent}55`,
        boxShadow: `0 12px 32px rgba(0, 0, 0, 0.35)`,
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["64px 0px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 16, stiffness: 175 }),
        }),
        scale: interpolate(frame, [start, end], [0.92, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 16, stiffness: 175 }),
          output: "perceptual-scale",
        }),
      }}
    >
      <div
        style={{
          width: 66,
          height: 66,
          borderRadius: 18,
          backgroundColor: `${accent}24`,
          border: `1px solid ${accent}66`,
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
          fontWeight: 700,
          color: "#ffffff",
          letterSpacing: "-0.01em",
        }}
      >
        {title}
      </div>
    </div>
  );
};

const SceneV2ChaptersInner = ({
  badgeText,
  headline,
}: {
  readonly badgeText: string;
  readonly headline: string;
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
          padding: "145px 84px 165px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 44,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 20,
          }}
        >
          <Interactive.Div
            name="Chapters Badge"
            style={{
              padding: "12px 26px",
              borderRadius: 999,
              backgroundColor: "rgba(245, 158, 11, 0.16)",
              border: "2px solid rgba(251, 191, 36, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#fbbf24",
              opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {badgeText}
          </Interactive.Div>

          <Interactive.Div
            name="Chapters Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 88,
              fontWeight: 900,
              lineHeight: 0.96,
              textAlign: "center",
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: interpolate(frame, [0.1 * fps, 0.5 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <AnimatedChapterItem
            title="Edificaciones"
            accent="#60a5fa"
            icon={<Building2 size={36} color="#60a5fa" />}
            delaySeconds={0.35}
          />
          <AnimatedChapterItem
            title="Vialidad"
            accent="#fbbf24"
            icon={<Route size={36} color="#fbbf24" />}
            delaySeconds={0.61}
          />
          <AnimatedChapterItem
            title="Urbanismo"
            accent="#34d399"
            icon={<Compass size={36} color="#34d399" />}
            delaySeconds={0.87}
          />
          <AnimatedChapterItem
            title="Reparaciones"
            accent="#f87171"
            icon={<Hammer size={36} color="#f87171" />}
            delaySeconds={1.13}
          />
          <AnimatedChapterItem
            title="Mantenimientos"
            accent="#a78bfa"
            icon={<Wrench size={36} color="#a78bfa" />}
            delaySeconds={1.39}
          />
          <AnimatedChapterItem
            title="Eléctricas"
            accent="#facc15"
            icon={<Zap size={36} color="#facc15" />}
            delaySeconds={1.65}
          />
          <AnimatedChapterItem
            title="Saneamiento Ambiental"
            accent="#2dd4bf"
            icon={<Droplets size={36} color="#2dd4bf" />}
            delaySeconds={1.91}
          />
        </div>
      </div>
    </>
  );
};

export const SceneV2Chapters = Interactive.create({
  Component: SceneV2ChaptersInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "CAPÍTULOS ESPECIALIZADOS",
      description: "Etiqueta de capítulos",
    },
    headline: {
      type: "string",
      default: "Todas tus especialidades en un solo lugar",
      description: "Titular de capítulos",
    },
  },
});
