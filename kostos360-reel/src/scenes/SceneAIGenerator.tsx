import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CheckCircle2, FileSpreadsheet, Sparkles } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const PROMPT_TEXT = "Pared bloque arcilla e=15cm mortero 1:4";

const AnimatedPromptInput: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chars = Math.floor(
    interpolate(frame, [0.45 * fps, 2.2 * fps], [0, PROMPT_TEXT.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const cursorVisible = Math.floor(frame / 10) % 2 === 0 && chars < PROMPT_TEXT.length;

  return (
    <div
      style={{
        padding: "24px 28px",
        borderRadius: 22,
        backgroundColor: "#020617",
        border: "2px solid rgba(59, 130, 246, 0.45)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontFamily: BODY_FONT,
          fontSize: 26,
          fontWeight: 700,
          color: "#60a5fa",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
        }}
      >
        <Sparkles size={26} color="#fbbf24" />
        <span>Describe la partida en lenguaje natural</span>
      </div>
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 36,
          fontWeight: 600,
          color: "#ffffff",
          lineHeight: 1.28,
          minHeight: 92,
        }}
      >
        {PROMPT_TEXT.slice(0, chars)}
        {cursorVisible ? <span style={{ color: "#fbbf24" }}>|</span> : null}
      </div>
    </div>
  );
};

const AnimatedApuRow: React.FC<{
  readonly category: string;
  readonly detail: string;
  readonly price: string;
  readonly color: string;
  readonly delaySeconds: number;
}> = ({ category, detail, price, color, delaySeconds }) => {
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
        padding: "22px 26px",
        borderRadius: 20,
        backgroundColor: "rgba(30, 41, 59, 0.72)",
        borderLeft: `8px solid ${color}`,
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["40px 0px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 18, stiffness: 170 }),
        }),
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 34,
            fontWeight: 700,
            color: "#ffffff",
          }}
        >
          {category}
        </div>
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 28,
            fontWeight: 500,
            color: "#94a3b8",
          }}
        >
          {detail}
        </div>
      </div>
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 48,
          fontWeight: 800,
          color,
        }}
      >
        {price}
      </div>
    </div>
  );
};

const AnimatedApuTotalBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = 4.35 * fps;
  const end = 4.85 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "24px 30px",
        borderRadius: 22,
        background: "linear-gradient(90deg, #1d4ed8 0%, #1e40af 100%)",
        border: "2px solid rgba(147, 197, 253, 0.5)",
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale: interpolate(frame, [start, end], [0.92, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 15, stiffness: 180 }),
          output: "perceptual-scale",
        }),
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <CheckCircle2 size={36} color="#34d399" />
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 34,
            fontWeight: 700,
            color: "#ffffff",
          }}
        >
          Costo Unitario Calibrado
        </div>
      </div>
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 56,
          fontWeight: 900,
          color: "#fbbf24",
        }}
      >
        $23.15 / m²
      </div>
    </div>
  );
};

const AnimatedImportBanner: React.FC<{ readonly importText: string }> = ({ importText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = 5.3 * fps;
  const end = 5.85 * fps;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        padding: "26px 32px",
        borderRadius: 26,
        backgroundColor: "rgba(16, 185, 129, 0.14)",
        border: "2px solid rgba(52, 211, 153, 0.45)",
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["0px 36px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 17, stiffness: 165 }),
        }),
      }}
    >
      <div
        style={{
          width: 68,
          height: 68,
          borderRadius: 18,
          backgroundColor: "rgba(16, 185, 129, 0.22)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <FileSpreadsheet size={36} color="#34d399" />
      </div>
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 36,
          fontWeight: 600,
          color: "#ecfdf5",
          lineHeight: 1.25,
        }}
      >
        {importText}
      </div>
    </div>
  );
};

const SceneAIGeneratorInner = ({
  pillText,
  headline,
  importText,
}: {
  readonly pillText: string;
  readonly headline: string;
  readonly importText: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <BlueprintBackdrop accentColor="#2563eb" secondaryColor="#10b981" />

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
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <Interactive.Div
            name="AI Badge"
            style={{
              alignSelf: "flex-start",
              padding: "12px 26px",
              borderRadius: 999,
              backgroundColor: "rgba(37, 99, 235, 0.2)",
              border: "2px solid rgba(96, 165, 250, 0.45)",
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
            {pillText}
          </Interactive.Div>

          <Interactive.Div
            name="AI Headline"
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 92,
              fontWeight: 900,
              lineHeight: 0.97,
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: interpolate(frame, [0.1 * fps, 0.55 * fps], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              translate: interpolate(frame, [0.1 * fps, 0.6 * fps], ["0px 40px", "0px 0px"], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.spring({ damping: 18, stiffness: 155 }),
              }),
            }}
          >
            {headline}
          </Interactive.Div>
        </div>

        {/* Simulated Kostos360 AI APU Card */}
        <div
          style={{
            padding: 30,
            borderRadius: 34,
            backgroundColor: "rgba(15, 23, 42, 0.92)",
            border: "2px solid rgba(59, 130, 246, 0.32)",
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.55)",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <AnimatedPromptInput />

          <AnimatedApuRow
            category="Materiales"
            detail="Bloque arcilla · Cemento · Arena"
            price="$14.85"
            color="#60a5fa"
            delaySeconds={2.4}
          />
          <AnimatedApuRow
            category="Equipos"
            detail="Mezcladora · Herramientas menores"
            price="$1.90"
            color="#a78bfa"
            delaySeconds={3.0}
          />
          <AnimatedApuRow
            category="Mano de Obra"
            detail="Albañil 1ra + Ayudante (HH COVENIN)"
            price="$6.40"
            color="#34d399"
            delaySeconds={3.6}
          />

          <AnimatedApuTotalBar />
        </div>

        <AnimatedImportBanner importText={importText} />
      </div>
    </>
  );
};

export const SceneAIGenerator = Interactive.create({
  Component: SceneAIGeneratorInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    pillText: {
      type: "string",
      default: "MOTOR IA v2.0 · CERO ALUCINACIONES",
      description: "Etiqueta del motor IA",
    },
    headline: {
      type: "string",
      default: "Describe la partida. Listo.",
      description: "Titular generador IA",
    },
    importText: {
      type: "string",
      default: "También sube tu PDF, Excel o foto y crea el presupuesto completo.",
      description: "Banner de importación",
    },
  },
});
