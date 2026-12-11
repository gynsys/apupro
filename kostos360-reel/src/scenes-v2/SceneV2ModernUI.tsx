import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Laptop, Search, Smartphone, Zap } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedModernUICard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardOpacity = interpolate(frame, [0.35 * fps, 0.8 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cardScale = interpolate(frame, [0.35 * fps, 0.85 * fps], [0.92, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 16, stiffness: 165 }),
    output: "perceptual-scale",
  });

  const row1Opacity = interpolate(frame, [0.8 * fps, 1.15 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const row2Opacity = interpolate(frame, [1.05 * fps, 1.4 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const totalValue = interpolate(frame, [1.2 * fps, 1.9 * fps], [0, 18420.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <div
      style={{
        padding: 30,
        borderRadius: 34,
        backgroundColor: "rgba(15, 23, 42, 0.92)",
        border: "2px solid rgba(96, 165, 250, 0.38)",
        boxShadow: "0 28px 80px rgba(37, 99, 235, 0.25)",
        display: "flex",
        flexDirection: "column",
        gap: 20,
        opacity: cardOpacity,
        scale: cardScale,
      }}
    >
      {/* Top modern app bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 22px",
          borderRadius: 18,
          backgroundColor: "#020617",
          border: "1px solid rgba(51, 65, 85, 0.9)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Search size={28} color="#60a5fa" />
          <span style={{ fontFamily: BODY_FONT, fontSize: 28, color: "#94a3b8", fontWeight: 500 }}>
            Buscar partida o insumo...
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            borderRadius: 999,
            backgroundColor: "rgba(52, 211, 153, 0.16)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
          }}
        >
          <Zap size={20} color="#34d399" />
          <span style={{ fontFamily: BODY_FONT, fontSize: 22, fontWeight: 700, color: "#34d399" }}>
            Tiempo real
          </span>
        </div>
      </div>

      {/* Interactive worksheet rows */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "20px 24px",
          borderRadius: 20,
          backgroundColor: "rgba(30, 41, 59, 0.78)",
          borderLeft: "6px solid #60a5fa",
          opacity: row1Opacity,
        }}
      >
        <div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 30, fontWeight: 700, color: "#ffffff" }}>
            Concreto Rcc 250 kg/cm²
          </div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 24, color: "#94a3b8" }}>
            45.00 m³ · P.U. $182.40
          </div>
        </div>
        <div style={{ fontFamily: DISPLAY_FONT, fontSize: 44, fontWeight: 800, color: "#60a5fa" }}>
          $8.208,00
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "20px 24px",
          borderRadius: 20,
          backgroundColor: "rgba(30, 41, 59, 0.78)",
          borderLeft: "6px solid #fbbf24",
          opacity: row2Opacity,
        }}
      >
        <div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 30, fontWeight: 700, color: "#ffffff" }}>
            Acero de refuerzo fy=4200
          </div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 24, color: "#94a3b8" }}>
            5.200 kg · P.U. $1.96
          </div>
        </div>
        <div style={{ fontFamily: DISPLAY_FONT, fontSize: 44, fontWeight: 800, color: "#fbbf24" }}>
          $10.212,50
        </div>
      </div>

      {/* Live Total Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "20px 26px",
          borderRadius: 20,
          background: "linear-gradient(90deg, #1d4ed8 0%, #1e3a8a 100%)",
        }}
      >
        <span style={{ fontFamily: BODY_FONT, fontSize: 30, fontWeight: 700, color: "#e2e8f0" }}>
          Total Actualizado
        </span>
        <span
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: 52,
            fontWeight: 900,
            color: "#ffffff",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          ${totalValue.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>
    </div>
  );
};

const SceneV2ModernUIInner = ({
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
      <BlueprintBackdrop accentColor="#2563eb" secondaryColor="#38bdf8" />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "150px 84px 170px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 50,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <Interactive.Div
            name="Modern UI Badge"
            style={{
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(56, 189, 248, 0.16)",
              border: "2px solid rgba(56, 189, 248, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#7dd3fc",
              opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {badgeText}
          </Interactive.Div>

          <Interactive.Div
            name="Modern UI Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 92,
              fontWeight: 900,
              lineHeight: 0.96,
              textAlign: "center",
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: interpolate(frame, [0.1 * fps, 0.5 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(frame, [0.1 * fps, 0.55 * fps], ["0px 32px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 17, stiffness: 160 }),
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        <AnimatedModernUICard />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            opacity: interpolate(frame, [1.5 * fps, 2.0 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Laptop size={34} color="#60a5fa" />
            <Smartphone size={32} color="#fbbf24" />
          </div>
          <Interactive.Div
            name="Modern UI Footer"
            style={{
              fontFamily: BODY_FONT,
              fontSize: 38,
              fontWeight: 600,
              color: "#e2e8f0",
            }}
          >
            {footerText}
          </Interactive.Div>
        </div>
      </div>
    </>
  );
};

export const SceneV2ModernUI = Interactive.create({
  Component: SceneV2ModernUIInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "INTERFAZ MODERNA",
      description: "Etiqueta Interfaz",
    },
    headline: {
      type: "string",
      default: "Rápida, intuitiva y en la nube",
      description: "Titular Interfaz",
    },
    footerText: {
      type: "string",
      default: "Edición fluida en PC y móvil",
      description: "Pie de Interfaz",
    },
  },
});
