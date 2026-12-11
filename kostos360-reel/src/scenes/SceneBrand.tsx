import React from "react";
import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const OrbitalLogoReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const ringRotate = interpolate(frame, [0, 5.4 * fps], ["0deg", "180deg"], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const counterRotate = interpolate(frame, [0, 5.4 * fps], ["0deg", "-120deg"], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "relative",
        width: 280,
        height: 280,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "center",
        scale: interpolate(frame, [0, 0.7 * fps], [0.55, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 14, stiffness: 150 }),
          output: "perceptual-scale",
        }),
      }}
    >
      {/* Outer dashed orbital ring */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "9999px",
          border: "3px dashed rgba(96, 165, 250, 0.55)",
          rotate: ringRotate,
        }}
      />
      {/* Inner amber accent arc */}
      <div
        style={{
          position: "absolute",
          inset: 22,
          borderRadius: "9999px",
          borderTop: "4px solid #fbbf24",
          borderRight: "4px solid transparent",
          borderBottom: "4px solid #3b82f6",
          borderLeft: "4px solid transparent",
          rotate: counterRotate,
        }}
      />
      <div
        style={{
          width: 196,
          height: 196,
          borderRadius: 48,
          backgroundColor: "rgba(15, 23, 42, 0.92)",
          border: "2px solid rgba(96, 165, 250, 0.45)",
          boxShadow: "0 0 80px rgba(37, 99, 235, 0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Img
          name="Kostos360 Hero Logo"
          src={staticFile("kosto-logo.png")}
          style={{
            width: 132,
            height: 132,
            objectFit: "contain",
          }}
        />
      </div>
    </div>
  );
};

const StatPill: React.FC<{
  readonly value: string;
  readonly label: string;
  readonly accent: string;
  readonly delaySeconds: number;
}> = ({ value, label, accent, delaySeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.45 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "24px 34px",
        borderRadius: 24,
        backgroundColor: "rgba(15, 23, 42, 0.85)",
        border: "2px solid rgba(59, 130, 246, 0.28)",
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.16, 1, 0.3, 1),
        }),
        translate: interpolate(frame, [start, end], ["0px 30px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 18, stiffness: 160 }),
        }),
      }}
    >
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 38,
          fontWeight: 600,
          color: "#cbd5e1",
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 56,
          fontWeight: 900,
          color: accent,
          letterSpacing: "0.01em",
        }}
      >
        {value}
      </div>
    </div>
  );
};

const SceneBrandInner = ({
  headline,
  subtitle,
}: {
  readonly headline: string;
  readonly subtitle: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#1d4ed8" secondaryColor="#fbbf24" />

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
        <OrbitalLogoReveal />

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <Interactive.Div
            name="Brand Wordmark"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 112,
              fontWeight: 900,
              lineHeight: 0.95,
              letterSpacing: "-0.02em",
              color: "#ffffff",
              opacity: interpolate(frame, [0.35 * fps, 0.8 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(frame, [0.35 * fps, 0.85 * fps], ["0px 32px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 17, stiffness: 160 }),
              }),
            }}
          >
            Kos<span style={{ color: "#fbbf24" }}>tos</span>
            <span style={{ color: "#60a5fa" }}>360</span>
            <span style={{ fontSize: 56, color: "#94a3b8" }}>.com</span>
          </Interactive.Div>

          <Interactive.Div
            name="Brand Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.0,
              textAlign: "center",
              textTransform: "uppercase",
              color: "#e2e8f0",
              opacity: interpolate(frame, [0.65 * fps, 1.1 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {headline}
          </Interactive.Div>

          <Interactive.Div
            name="Brand Subtitle"
            style={{
              fontFamily: BODY_FONT,
              fontSize: 44,
              fontWeight: 500,
              textAlign: "center",
              color: "#93c5fd",
              opacity: interpolate(frame, [0.9 * fps, 1.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {subtitle}
          </Interactive.Div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <StatPill
            value="16.859"
            label="Partidas COVENIN"
            accent="#60a5fa"
            delaySeconds={1.45}
          />
          <StatPill
            value="8.491+"
            label="Insumos actualizados"
            accent="#fbbf24"
            delaySeconds={1.85}
          />
          <StatPill
            value="~2.1 seg"
            label="Por APU con IA"
            accent="#34d399"
            delaySeconds={2.25}
          />
        </div>
      </div>
    </>
  );
};

export const SceneBrand = Interactive.create({
  Component: SceneBrandInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    headline: {
      type: "string",
      default: "Presupuestos de Obra con IA",
      description: "Titular de propuesta",
    },
    subtitle: {
      type: "string",
      default: "Normativa COVENIN 100% en la nube",
      description: "Subtítulo",
    },
  },
});
