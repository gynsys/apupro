import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ArrowRight } from "lucide-react";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";

const DIGITS: readonly {
  readonly char: string;
  readonly delay: number;
}[] = [
  { char: "3", delay: 16 },
  { char: "6", delay: 34 },
  { char: "0", delay: 52 },
];

export const KostosOutroAnimated: React.FC<{
  readonly ctaLabel?: string;
  readonly domainText?: string;
  readonly footnote?: string;
}> = ({
  ctaLabel = "PRUÉBALO GRATIS HOY",
  domainText = "kostos360.com",
  footnote = "16.859 partidas + IA entrenada",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoProg = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 130 },
  });

  const kostosProg = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  const ctaStart = 68;
  const ctaProg = spring({
    frame: Math.max(0, frame - ctaStart),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const pulse =
    frame > ctaStart + 24
      ? 1 + 0.022 * Math.sin(((frame - (ctaStart + 24)) / fps) * Math.PI * 2.2)
      : 1;

  const ctaScale = interpolate(ctaProg, [0, 1], [0.85, 1]) * pulse;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#ffffff",
        backgroundImage:
          "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
        backgroundSize: "72px 72px",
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
        }}
      >
        <Img
          src={staticFile("kosto-logo.png")}
          style={{
            width: 240,
            height: 240,
            objectFit: "contain",
            opacity: interpolate(frame, [0, 12], [0.2, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            transform: `scale(${interpolate(logoProg, [0, 1], [0.7, 1])})`,
          }}
        />

        <div
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: 118,
            fontWeight: 900,
            lineHeight: 0.95,
            letterSpacing: "-0.02em",
            display: "flex",
            alignItems: "baseline",
          }}
        >
          <span
            style={{
              color: "#0b1d33",
              display: "inline-block",
              opacity: interpolate(frame, [6, 16], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              transform: `scale(${interpolate(kostosProg, [0, 1], [0.65, 1])})`,
            }}
          >
            Kostos
          </span>

          <span style={{ display: "inline-flex" }}>
            {DIGITS.map((d) => {
              const p = spring({
                frame: Math.max(0, frame - d.delay),
                fps,
                config: { damping: 14, stiffness: 95, mass: 1.05 },
              });
              const opacity = interpolate(frame, [d.delay, d.delay + 12], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const s = interpolate(p, [0, 1], [0.05, 1]);

              return (
                <span
                  key={d.char}
                  style={{
                    color: "#f59e0b",
                    display: "inline-block",
                    transformOrigin: "center center",
                    opacity,
                    transform: `scale(${s})`,
                  }}
                >
                  {d.char}
                </span>
              );
            })}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
          opacity: interpolate(frame, [ctaStart, ctaStart + 16], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          transform: `scale(${ctaScale})`,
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

      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: 38,
          fontWeight: 600,
          color: "#475569",
          textAlign: "center",
          opacity: interpolate(frame, [ctaStart + 18, ctaStart + 32], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {footnote}
      </div>
    </AbsoluteFill>
  );
};
