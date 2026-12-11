import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CheckCircle2, FileSpreadsheet, Zap } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedExcelCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardOpacity = interpolate(frame, [0.35 * fps, 0.75 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exportPct = interpolate(frame, [0.75 * fps, 1.55 * fps], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const doneScale = interpolate(frame, [1.55 * fps, 2.0 * fps], [0.88, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.spring({ damping: 14, stiffness: 180 }),
    output: "perceptual-scale",
  });

  const doneOpacity = interpolate(frame, [1.5 * fps, 1.9 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const isComplete = exportPct >= 99.5;

  return (
    <div
      style={{
        padding: 34,
        borderRadius: 34,
        backgroundColor: "rgba(15, 23, 42, 0.92)",
        border: "2px solid rgba(52, 211, 153, 0.45)",
        boxShadow: "0 28px 80px rgba(16, 185, 129, 0.2)",
        display: "flex",
        flexDirection: "column",
        gap: 26,
        opacity: cardOpacity,
      }}
    >
      {/* File header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              backgroundColor: "rgba(16, 185, 129, 0.18)",
              border: "2px solid rgba(52, 211, 153, 0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <FileSpreadsheet size={42} color="#34d399" />
          </div>
          <div>
            <div style={{ fontFamily: BODY_FONT, fontSize: 32, fontWeight: 700, color: "#ffffff" }}>
              Presupuesto_Obra.xlsx
            </div>
            <div style={{ fontFamily: BODY_FONT, fontSize: 24, color: "#94a3b8" }}>
              Capítulos · Partidas · APUs completos
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(251, 191, 36, 0.16)",
            border: "1px solid rgba(251, 191, 36, 0.45)",
          }}
        >
          <Zap size={22} color="#fbbf24" />
          <span style={{ fontFamily: BODY_FONT, fontSize: 24, fontWeight: 700, color: "#fbbf24" }}>
            0.4 seg
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            width: "100%",
            height: 22,
            borderRadius: 999,
            backgroundColor: "#020617",
            border: "1px solid rgba(51, 65, 85, 0.9)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${exportPct}%`,
              height: "100%",
              borderRadius: 999,
              background: isComplete
                ? "linear-gradient(90deg, #10b981 0%, #34d399 100%)"
                : "linear-gradient(90deg, #2563eb 0%, #38bdf8 100%)",
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontFamily: BODY_FONT,
            fontSize: 26,
            fontWeight: 600,
            color: isComplete ? "#34d399" : "#93c5fd",
          }}
        >
          <span>{isComplete ? "¡Exportación completada!" : "Generando libro Excel..."}</span>
          <span style={{ fontVariantNumeric: "tabular-nums" }}>{Math.round(exportPct)}%</span>
        </div>
      </div>

      {/* Formula preview pill */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "20px 24px",
          borderRadius: 20,
          backgroundColor: "rgba(16, 185, 129, 0.14)",
          border: "1px solid rgba(52, 211, 153, 0.45)",
          opacity: doneOpacity,
          scale: doneScale,
        }}
      >
        <CheckCircle2 size={36} color="#34d399" style={{ flexShrink: 0 }} />
        <div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 30, fontWeight: 700, color: "#ecfdf5" }}>
            Fórmulas dinámicas incluidas
          </div>
          <div style={{ fontFamily: BODY_FONT, fontSize: 24, color: "#a7f3d0" }}>
            =REDONDEAR(Materiales + Equipos + MO; 2)
          </div>
        </div>
      </div>
    </div>
  );
};

const SceneV2ExcelExportInner = ({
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
      <BlueprintBackdrop accentColor="#10b981" secondaryColor="#fbbf24" />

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
            name="Excel Badge"
            style={{
              padding: "12px 28px",
              borderRadius: 999,
              backgroundColor: "rgba(16, 185, 129, 0.16)",
              border: "2px solid rgba(52, 211, 153, 0.45)",
              fontFamily: BODY_FONT,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#6ee7b7",
              opacity: interpolate(frame, [0, 0.35 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {badgeText}
          </Interactive.Div>

          <Interactive.Div
            name="Excel Headline"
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

        <AnimatedExcelCard />

        <Interactive.Div
          name="Excel Footer"
          style={{
            fontFamily: BODY_FONT,
            fontSize: 40,
            fontWeight: 600,
            textAlign: "center",
            color: "#e2e8f0",
            opacity: interpolate(frame, [1.8 * fps, 2.3 * fps], [0, 1], {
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

export const SceneV2ExcelExport = Interactive.create({
  Component: SceneV2ExcelExportInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    badgeText: {
      type: "string",
      default: "EXPORTACIÓN INSTANTÁNEA",
      description: "Etiqueta Excel",
    },
    headline: {
      type: "string",
      default: "Exporta a Excel en 1 clic",
      description: "Titular Excel",
    },
    footerText: {
      type: "string",
      default: "Prácticamente instantáneo y listo para licitar.",
      description: "Pie de Excel",
    },
  },
});
