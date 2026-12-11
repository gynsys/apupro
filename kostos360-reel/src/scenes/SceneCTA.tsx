import React from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, Check } from "lucide-react";
import { BlueprintBackdrop } from "../components/BlueprintBackdrop";
import { KostosWordmark } from "../components/KostosWordmark";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const PlanCard: React.FC<{
  readonly name: string;
  readonly price: string;
  readonly features: readonly string[];
  readonly highlight?: boolean;
  readonly delaySeconds: number;
}> = ({ name, price, features, highlight = false, delaySeconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const start = delaySeconds * fps;
  const end = start + 0.45 * fps;

  return (
    <div
      style={{
        flex: 1,
        padding: "28px 26px",
        borderRadius: 28,
        backgroundColor: highlight ? "rgba(30, 58, 138, 0.55)" : "rgba(15, 23, 42, 0.88)",
        border: highlight ? "3px solid #60a5fa" : "2px solid rgba(100, 116, 139, 0.45)",
        boxShadow: highlight ? "0 0 50px rgba(37, 99, 235, 0.35)" : "none",
        display: "flex",
        flexDirection: "column",
        gap: 18,
        opacity: interpolate(frame, [start, end], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, end], ["0px 34px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 17, stiffness: 165 }),
        }),
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            fontFamily: BODY_FONT,
            fontSize: 34,
            fontWeight: 800,
            color: highlight ? "#fbbf24" : "#e2e8f0",
          }}
        >
          {name}
        </div>
        <div
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: 58,
            fontWeight: 900,
            color: "#ffffff",
          }}
        >
          {price}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {features.map((feat) => (
          <div key={feat} style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Check size={28} color={highlight ? "#34d399" : "#60a5fa"} style={{ flexShrink: 0 }} />
            <span
              style={{
                fontFamily: BODY_FONT,
                fontSize: 28,
                fontWeight: 500,
                color: "#e2e8f0",
                lineHeight: 1.25,
              }}
            >
              {feat}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const PulsingDomainCTA: React.FC<{
  readonly ctaLabel: string;
  readonly domainText: string;
}> = ({ ctaLabel, domainText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterStart = 1.65 * fps;
  const enterEnd = 2.2 * fps;
  const pulse = 1 + 0.025 * Math.sin(((frame - enterEnd) / fps) * Math.PI * 2.2);
  const effectiveScale =
    frame < enterEnd
      ? interpolate(frame, [enterStart, enterEnd], [0.85, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.spring({ damping: 14, stiffness: 170 }),
          output: "perceptual-scale",
        })
      : pulse;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 24,
        opacity: interpolate(frame, [enterStart, enterEnd], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale: effectiveScale,
      }}
    >
      <div
        style={{
          padding: "22px 44px",
          borderRadius: 999,
          background: "linear-gradient(90deg, #2563eb 0%, #1d4ed8 100%)",
          border: "2px solid rgba(147, 197, 253, 0.7)",
          boxShadow: "0 18px 55px rgba(37, 99, 235, 0.6)",
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <span
          style={{
            fontFamily: BODY_FONT,
            fontSize: 40,
            fontWeight: 800,
            color: "#ffffff",
            letterSpacing: "0.02em",
          }}
        >
          {ctaLabel}
        </span>
        <ArrowRight size={38} color="#fbbf24" />
      </div>

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 96,
          fontWeight: 900,
          letterSpacing: "0.01em",
          color: "#fbbf24",
          textShadow: "0 0 40px rgba(251, 191, 36, 0.35)",
        }}
      >
        {domainText}
      </div>
    </div>
  );
};

const SceneCTAInner = ({
  headline,
  ctaLabel,
  domainText,
  footnote,
}: {
  readonly headline: string;
  readonly ctaLabel: string;
  readonly domainText: string;
  readonly footnote: string;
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
          padding: "155px 84px 175px 84px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            opacity: interpolate(frame, [0, 0.4 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <KostosWordmark fontSize={88} logoSize={88} />
        </div>

        <Interactive.Div
          name="CTA Headline"
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: 96,
            fontWeight: 900,
            lineHeight: 0.96,
            textAlign: "center",
            textTransform: "uppercase",
            color: "#ffffff",
            opacity: interpolate(frame, [0.15 * fps, 0.6 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [0.15 * fps, 0.65 * fps], ["0px 36px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 18, stiffness: 160 }),
            }),
          }}
        >
          {headline}
        </Interactive.Div>

        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <PlanCard
            name="PLAN FREE"
            price="$0"
            features={[
              "Presupuestos ilimitados · Cómputos",
              "Control de Obra y exportación Excel/PDF",
            ]}
            delaySeconds={0.65}
          />
          <PlanCard
            name="PLAN IA"
            price="$9.99/mes"
            features={[
              "Generador de APUs con IA (30/mes)",
              "Importación inteligente PDF / OCR + Auditoría",
            ]}
            highlight
            delaySeconds={1.05}
          />
        </div>

        <PulsingDomainCTA ctaLabel={ctaLabel} domainText={domainText} />

        <Interactive.Div
          name="CTA Footnote"
          style={{
            fontFamily: BODY_FONT,
            fontSize: 32,
            fontWeight: 500,
            color: "#94a3b8",
            textAlign: "center",
            opacity: interpolate(frame, [2.2 * fps, 2.7 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {footnote}
        </Interactive.Div>
      </div>
    </>
  );
};

export const SceneCTA = Interactive.create({
  Component: SceneCTAInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    headline: {
      type: "string",
      default: "Empieza hoy sin costo",
      description: "Titular de cierre",
    },
    ctaLabel: {
      type: "string",
      default: "PRUÉBALO GRATIS EN",
      description: "Botón CTA",
    },
    domainText: {
      type: "string",
      default: "kostos360.com",
      description: "Dominio web",
    },
    footnote: {
      type: "string",
      default: "Sin tarjeta de crédito · En PC y móvil",
      description: "Nota inferior",
    },
  },
});
