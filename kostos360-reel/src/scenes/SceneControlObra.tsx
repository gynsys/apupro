import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Download, RefreshCw, TrendingUp } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedSCurveCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const plannedDraw = interpolate(frame, [0.55 * fps, 2.3 * fps], [900, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const realDraw = interpolate(frame, [1.1 * fps, 2.9 * fps], [720, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const physicalPct = interpolate(frame, [1.1 * fps, 2.9 * fps], [0, 68.4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const hhPct = interpolate(frame, [1.25 * fps, 3.05 * fps], [0, 71.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const cardOpacity = interpolate(frame, [0.35 * fps, 0.85 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        padding: 34,
        borderRadius: 34,
        backgroundColor: "rgba(15, 23, 42, 0.92)",
        border: "2px solid rgba(56, 189, 248, 0.35)",
        boxShadow: "0 30px 80px rgba(0, 0, 0, 0.55)",
        display: "flex",
        flexDirection: "column",
        gap: 26,
        opacity: cardOpacity,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <TrendingUp size={34} color="#34d399" />
          <div
            style={{
              fontFamily: BODY_FONT,
              fontSize: 34,
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            Curva S · Avance de Obra
          </div>
        </div>
        <div
          style={{
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(52, 211, 153, 0.16)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            fontFamily: BODY_FONT,
            fontSize: 24,
            fontWeight: 700,
            color: "#34d399",
          }}
        >
          PM = PO + A - D + OE
        </div>
      </div>

      {/* SVG S-Curve */}
      <div
        style={{
          borderRadius: 24,
          backgroundColor: "#020617",
          border: "1px solid rgba(51, 65, 85, 0.8)",
          padding: "24px 20px",
        }}
      >
        <svg viewBox="0 0 800 340" style={{ width: "100%", height: 320, display: "block" }}>
          {/* Grid lines */}
          <line x1="40" y1="290" x2="760" y2="290" stroke="#334155" strokeWidth="2" />
          <line x1="40" y1="210" x2="760" y2="210" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="40" y1="130" x2="760" y2="130" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="40" y1="50" x2="760" y2="50" stroke="#1e293b" strokeWidth="1.5" />

          {/* Planned Curve (Blue) */}
          <path
            d="M 50 285 C 210 280, 310 190, 430 130 C 540 75, 650 55, 750 48"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="900"
            strokeDashoffset={plannedDraw}
          />

          {/* Real Executed Curve (Emerald) */}
          <path
            d="M 50 285 C 190 278, 290 215, 410 155 C 480 120, 535 102, 585 95"
            fill="none"
            stroke="#34d399"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray="720"
            strokeDashoffset={realDraw}
          />

          {/* Endpoint dot */}
          <circle
            cx="585"
            cy="95"
            r={interpolate(frame, [2.7 * fps, 3.1 * fps], [0, 12], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
            fill="#fbbf24"
          />
        </svg>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 44,
            marginTop: 8,
            fontFamily: BODY_FONT,
            fontSize: 26,
            fontWeight: 600,
          }}
        >
          <span style={{ color: "#60a5fa" }}>● Planificado</span>
          <span style={{ color: "#34d399" }}>● Ejecutado Real</span>
        </div>
      </div>

      {/* KPI Metrics */}
      <div
        style={{
          display: "flex",
          gap: 20,
        }}
      >
        <div
          style={{
            flex: 1,
            padding: "22px 24px",
            borderRadius: 22,
            backgroundColor: "rgba(30, 41, 59, 0.75)",
            border: "1px solid rgba(96, 165, 250, 0.25)",
          }}
        >
          <div style={{ fontFamily: BODY_FONT, fontSize: 28, color: "#94a3b8", fontWeight: 600 }}>
            Avance Físico
          </div>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 64, color: "#60a5fa", fontWeight: 900 }}>
            {physicalPct.toFixed(1)}%
          </div>
        </div>
        <div
          style={{
            flex: 1,
            padding: "22px 24px",
            borderRadius: 22,
            backgroundColor: "rgba(30, 41, 59, 0.75)",
            border: "1px solid rgba(52, 211, 153, 0.25)",
          }}
        >
          <div style={{ fontFamily: BODY_FONT, fontSize: 28, color: "#94a3b8", fontWeight: 600 }}>
            Avance HH
          </div>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 64, color: "#34d399", fontWeight: 900 }}>
            {hhPct.toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
};

const AnimatedFeaturePill: React.FC<{
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly subtitle: string;
  readonly delaySeconds: number;
}> = ({ icon, title, subtitle, delaySeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.45 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        padding: "22px 28px",
        borderRadius: 24,
        backgroundColor: "rgba(15, 23, 42, 0.88)",
        border: "2px solid rgba(59, 130, 246, 0.3)",
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["0px 30px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 18, stiffness: 165 }),
        }),
      }}
    >
      <div
        style={{
          width: 62,
          height: 62,
          borderRadius: 18,
          backgroundColor: "rgba(59, 130, 246, 0.16)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontFamily: BODY_FONT, fontSize: 34, fontWeight: 700, color: "#ffffff" }}>
          {title}
        </div>
        <div style={{ fontFamily: BODY_FONT, fontSize: 28, fontWeight: 500, color: "#94a3b8" }}>
          {subtitle}
        </div>
      </div>
    </div>
  );
};

const SceneControlObraInner = ({
  pillText,
  headline,
}: {
  readonly pillText: string;
  readonly headline: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#0ea5e9" secondaryColor="#10b981" />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "155px 84px 175px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <Interactive.Div
            name="Control Badge"
            style={{
              alignSelf: "flex-start",
              padding: "12px 26px",
              borderRadius: 999,
              backgroundColor: "rgba(16, 185, 129, 0.16)",
              border: "2px solid rgba(52, 211, 153, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.05em",
              color: "#6ee7b7",
              opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {pillText}
          </Interactive.Div>

          <Interactive.Div
            name="Control Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 90,
              fontWeight: 900,
              lineHeight: 0.96,
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: interpolate(frame, [0.1 * fps, 0.55 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(frame, [0.1 * fps, 0.6 * fps], ["0px 38px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 18, stiffness: 155 }),
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        <AnimatedSCurveCard />

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <AnimatedFeaturePill
            icon={<RefreshCw size={32} color="#60a5fa" />}
            title="Precios en cascada"
            subtitle="Actualiza 25 familias de insumos al instante"
            delaySeconds={3.2}
          />
          <AnimatedFeaturePill
            icon={<Download size={32} color="#fbbf24" />}
            title="Exportación lista para licitar"
            subtitle="Excel con fórmulas dinámicas y PDF"
            delaySeconds={3.7}
          />
        </div>
      </div>
    </>
  );
};

export const SceneControlObra = Interactive.create({
  Component: SceneControlObraInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    pillText: {
      type: "string",
      default: "CONTROL DE OBRA EN TIEMPO REAL",
      description: "Etiqueta Control de Obra",
    },
    headline: {
      type: "string",
      default: "Domina cada metro ejecutado",
      description: "Titular Control de Obra",
    },
  },
});
