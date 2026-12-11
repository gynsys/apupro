import React from "react";
import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight } from "lucide-react";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const AnimatedOutroCTA: React.FC<{
  readonly ctaLabel: string;
  readonly domainText: string;
}> = ({ ctaLabel, domainText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterStart = 0.35 * fps;
  const enterEnd = 0.8 * fps;
  const pulse = 1 + 0.025 * Math.sin(((frame - enterEnd) / fps) * Math.PI * 2.2);
  const scale =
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
        gap: 28,
        opacity: interpolate(frame, [enterStart, enterEnd], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale,
      }}
    >
      <div
        style={{
          padding: "24px 48px",
          borderRadius: 999,
          backgroundColor: "#0b1d33",
          boxShadow: "0 20px 50px rgba(11, 29, 51, 0.25)",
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
        <ArrowRight size={38} color="#f59e0b" />
      </div>

      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 100,
          fontWeight: 900,
          color: "#f59e0b",
          letterSpacing: "0.01em",
        }}
      >
        {domainText}
      </div>
    </div>
  );
};

const SceneV2OutroInner = ({
  ctaLabel,
  domainText,
  footnote,
}: {
  readonly ctaLabel: string;
  readonly domainText: string;
  readonly footnote: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#ffffff",
          backgroundImage:
            "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "100%",
          padding: "170px 84px 190px 84px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
            scale: interpolate(frame, [0, 0.6 * fps], [0.85, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 15, stiffness: 150 }),
              output: "perceptual-scale",
            }),
          }}
        >
          <Img
            name="Logo Kostos360 Cierre"
            src={staticFile("kosto-logo.png")}
            style={{
              width: 240,
              height: 240,
              objectFit: "contain",
            }}
          />
          <div
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: 118,
              fontWeight: 900,
              lineHeight: 0.95,
              letterSpacing: "-0.02em",
            }}
          >
            <span style={{ color: "#0b1d33" }}>Kostos</span>
            <span style={{ color: "#f59e0b" }}>360</span>
          </div>
        </div>

        <AnimatedOutroCTA ctaLabel={ctaLabel} domainText={domainText} />

        <Interactive.Div
          name="Outro Footnote"
          style={{
            fontFamily: BODY_FONT,
            fontSize: 38,
            fontWeight: 600,
            color: "#475569",
            textAlign: "center",
            opacity: interpolate(frame, [0.85 * fps, 1.25 * fps], [0, 1], {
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

export const SceneV2Outro = Interactive.create({
  Component: SceneV2OutroInner,
  layout: "absolute-fill",
  schema: {
    ...Interactive.backgroundSchema,
    ctaLabel: {
      type: "string",
      default: "PRUÉBALO GRATIS HOY",
      description: "Texto botón CTA",
    },
    domainText: {
      type: "string",
      default: "kostos360.com",
      description: "Dominio web",
    },
    footnote: {
      type: "string",
      default: "16.859 partidas + IA en la nube",
      description: "Nota inferior",
    },
  },
});
