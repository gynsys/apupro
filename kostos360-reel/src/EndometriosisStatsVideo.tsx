import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { springTiming, TransitionSeries } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  Send,
} from "lucide-react";
import {
  calcReelTotalFrames,
  ReelAudio,
  reveal,
  useSceneFrame,
} from "./components/ReelBase";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";
import wordTimings from "./endoWordTimings.json";

const BURGUNDY = "#8E1B42";
const BURGUNDY_LIGHT = "#C24B72";
const BLUSH = "#F3D5DE";
const IVORY = "#F7F5F2";
const CHARCOAL = "#1F1F1F";
const MUTED = "#6B6661";
const NEUTRAL_BAR = "#C4BDB7";

const ENDO_TRANSITION_FRAMES = 18;
const endoTransitionTiming = springTiming({
  config: { damping: 200 },
  durationInFrames: ENDO_TRANSITION_FRAMES,
  durationRestThreshold: 0.001,
});

const D_INTRO = 300;
const D_SAMPLE = 210;
const D_CHART = 350;
const D_INSIGHT = 460;
const D_CTA = 290;

export const ENDO_STATS_TOTAL_FRAMES = calcReelTotalFrames(
  [D_INTRO, D_SAMPLE, D_CHART, D_INSIGHT, D_CTA],
  ENDO_TRANSITION_FRAMES
);

/** Fondo marfil editorial con sutil textura médica-editorial en tonos borgoña/rosa. */
const EditorialCanvas: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill
    style={{
      backgroundColor: IVORY,
      backgroundImage:
        "radial-gradient(circle at 18% 12%, rgba(243,213,222,0.55) 0%, transparent 42%), radial-gradient(circle at 85% 88%, rgba(142,27,66,0.08) 0%, transparent 45%)",
    }}
  >
    {children}
  </AbsoluteFill>
);

type WordToken = {
  readonly text: string;
  readonly strong?: boolean;
  readonly color?: string;
};

/** Revela texto palabra por palabra usando timestamps reales de edge-tts o un rango de frames. */
const WordReveal: React.FC<{
  readonly tokens: readonly WordToken[];
  readonly startFrame: number;
  readonly endFrame: number;
  readonly timingsMs?: readonly { readonly s: number }[];
  readonly audioOffsetFrames?: number;
  readonly style?: React.CSSProperties;
  readonly gap?: string;
}> = ({ tokens, startFrame, endFrame, timingsMs, audioOffsetFrames = 18, style, gap = "0 10px" }) => {
  const frame = useCurrentFrame();
  const count = Math.max(1, tokens.length);
  const span = Math.max(12, endFrame - startFrame);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap,
        ...style,
      }}
    >
      {tokens.map((tok, idx) => {
        const ms = timingsMs && timingsMs.length > 0
          ? timingsMs[Math.min(idx, timingsMs.length - 1)].s
          : null;
        const wStart = ms !== null
          ? audioOffsetFrames + (ms / 1000) * 30 - 2
          : startFrame + (idx / count) * span;
        const op = interpolate(frame, [wStart, wStart + 5], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const y = interpolate(frame, [wStart, wStart + 5], [8, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });

        return (
          <span
            key={`${idx}-${tok.text}`}
            style={{
              display: "inline-block",
              opacity: op,
              transform: `translateY(${y}px)`,
              fontWeight: tok.strong ? 800 : undefined,
              color: tok.color,
            }}
          >
            {tok.text}
          </span>
        );
      })}
    </div>
  );
};

const toTokens = (
  text: string,
  strongWords: readonly string[] = [],
  strongColor?: string
): readonly WordToken[] =>
  text.split(" ").map((word) => {
    const clean = word.toLowerCase().replace(/[.,;:¿?¡!]/g, "");
    const isStrong = strongWords.includes(clean);
    return {
      text: word,
      strong: isStrong,
      color: isStrong ? strongColor : undefined,
    };
  });

const MonogramHeader: React.FC<{
  readonly compact?: boolean;
  readonly animated?: boolean;
  readonly showHandle?: boolean;
}> = ({ compact = false, animated = false, showHandle = true }) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();

  const mProg = animated
    ? spring({ frame, fps, config: { damping: 14, stiffness: 85, mass: 1.1 } })
    : 1;
  const barProg = animated
    ? spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 15, stiffness: 100 } })
    : 1;
  const hLegProg = animated
    ? spring({ frame: Math.max(0, frame - 30), fps, config: { damping: 14, stiffness: 90 } })
    : 1;
  const nameOp = animated
    ? interpolate(frame, [38, 58], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 1;
  const subOp = animated
    ? interpolate(frame, [52, 72], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 1;

  const size = compact ? 52 : 84;
  const mScale = interpolate(mProg, [0, 1], [5.5, 1]);
  const hScaleY = interpolate(hLegProg, [0, 1], [0.05, 1]);
  const hX = interpolate(hLegProg, [0, 1], [40, 0]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: compact ? 6 : 12,
      }}
    >
      {/* Monograma editorial MH construido: M -> barra central -> trazo vertical H */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: size,
          fontWeight: 700,
          color: BURGUNDY,
          lineHeight: 1,
          letterSpacing: "-0.06em",
        }}
      >
        <span
          style={{
            display: "inline-block",
            opacity: animated
              ? interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
              : 1,
            transform: `scale(${mScale})`,
          }}
        >
          M
        </span>
        <span
          style={{
            display: "inline-block",
            width: compact ? 14 : 22,
            height: compact ? 4 : 6,
            background: BURGUNDY,
            margin: "0 -2px",
            transformOrigin: "left center",
            opacity: animated
              ? interpolate(frame, [18, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
              : 1,
            transform: `scaleX(${barProg})`,
          }}
        />
        <span
          style={{
            display: "inline-block",
            width: compact ? 6 : 10,
            height: compact ? 38 : 62,
            background: BURGUNDY,
            borderRadius: 1,
            opacity: animated
              ? interpolate(frame, [30, 38], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
              : 1,
            transform: `translateX(${hX}px) scaleY(${hScaleY})`,
          }}
        />
      </div>
      <div
        style={{
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: compact ? 24 : 34,
          fontWeight: 700,
          color: CHARCOAL,
          lineHeight: 1.1,
          opacity: nameOp,
        }}
      >
        Dra. Mariel Herrera
      </div>
      <div
        style={{
          fontFamily: BODY_FONT,
          fontSize: compact ? 15 : 18,
          fontWeight: 600,
          color: MUTED,
          letterSpacing: 1.6,
          textTransform: "uppercase",
          opacity: subOp,
        }}
      >
        Ginecólogo Obstetra{showHandle ? " · @draendog" : ""}
      </div>
    </div>
  );
};

const INTRO_TITLE_TOKENS: readonly WordToken[] = [
  { text: "¿Normalizas" },
  { text: "el" },
  { text: "dolor" },
  { text: "menstrual" },
  { text: "cada", color: BURGUNDY },
  { text: "mes?", color: BURGUNDY },
];

const INTRO_SUB_TOKENS = toTokens(
  "Analizamos las respuestas de quienes realizaron nuestro test orientativo de síntomas en el bot.",
  ["respuestas", "test", "orientativo", "síntomas", "bot"],
  BURGUNDY
);

const IntroScene: React.FC = () => {
  const frame = useSceneFrame();

  return (
    <EditorialCanvas>
      <AbsoluteFill style={{ fontFamily: BODY_FONT }}>
        {/* Encabezado arriba */}
        <div
          style={{
            position: "absolute",
            top: 95,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            zIndex: 3,
          }}
        >
          <MonogramHeader animated />
        </div>

        {/* Retrato grande a la derecha con fondo transparente */}
        <div
          style={{
            ...reveal(frame, 12, 20, 20),
            position: "absolute",
            right: -30,
            top: 320,
            width: 680,
            height: 940,
            overflow: "hidden",
            zIndex: 1,
          }}
        >
          <Img
            src={staticFile("dra-mariel-intro.png")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center 10%",
              transform: "scale(1.14)",
              transformOrigin: "center 20%",
              display: "block",
            }}
          />
        </div>

        {/* Bloque de texto a la izquierda, más abajo y con doble interlineado */}
        <div
          style={{
            position: "absolute",
            left: 68,
            top: 590,
            width: 470,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            textAlign: "left",
            gap: 26,
            zIndex: 2,
          }}
        >
          <div
            style={{
              ...reveal(frame, 58, 18),
              background: BLUSH,
              color: BURGUNDY,
              borderRadius: 999,
              padding: "10px 22px",
              fontSize: 17,
              fontWeight: 800,
              letterSpacing: 1.3,
            }}
          >
            TEST ORIENTATIVO · @DRAENDOG
          </div>

          <WordReveal
            tokens={INTRO_TITLE_TOKENS}
            startFrame={18}
            endFrame={80}
            timingsMs={wordTimings.timings.intro.slice(0, 6)}
            audioOffsetFrames={16}
            gap="20px 14px"
            style={{
              justifyContent: "flex-start",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.22,
              color: CHARCOAL,
            }}
          />
        </div>

        {/* Subtítulo inferior sincronizado */}
        <div
          style={{
            position: "absolute",
            left: 72,
            right: 72,
            top: 1320,
            display: "flex",
            justifyContent: "center",
            textAlign: "center",
            zIndex: 2,
          }}
        >
          <WordReveal
            tokens={INTRO_SUB_TOKENS}
            startFrame={115}
            endFrame={265}
            timingsMs={wordTimings.timings.intro.slice(6)}
            audioOffsetFrames={16}
            gap="0 10px"
            style={{
              color: MUTED,
              fontSize: 30,
              lineHeight: 1.4,
              maxWidth: 900,
              fontWeight: 500,
            }}
          />
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

const BOT_ANSWERS: readonly boolean[] = [
  true, true, false, true, true, true, false, true, true, false,
];

const SampleScene: React.FC = () => {
  const frame = useSceneFrame();
  const count = Math.round(
    interpolate(frame, [16, 95], [115, 149], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    })
  );
  const answeredCount = Math.min(
    10,
    Math.max(
      0,
      Math.floor(
        interpolate(frame, [30, 185], [0, 10.99], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      )
    )
  );
  const lastAnswerYes = answeredCount > 0 ? BOT_ANSWERS[answeredCount - 1] : null;

  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: BURGUNDY,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 1.5,
          }}
        >
          <ClipboardCheck size={26} /> CONSULTAS EN NUESTRO BOT
        </div>

        <div
          style={{
            ...reveal(frame, 10, 20, 28),
            width: "100%",
            background: "#FFFFFF",
            borderRadius: 28,
            padding: "32px 34px",
            boxShadow: "0 20px 60px rgba(142,27,66,0.1)",
            border: "1px solid rgba(142,27,66,0.12)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <span
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: 124,
                fontWeight: 900,
                lineHeight: 0.9,
                color: BURGUNDY,
              }}
            >
              {count}
            </span>
            <span
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontSize: 42,
                fontWeight: 700,
                color: CHARCOAL,
              }}
            >
              Mujeres evaluadas
            </span>
          </div>

          <WordReveal
            tokens={toTokens(
              "Cuestionario de 10 preguntas clínicas sobre dolor pélvico, fatiga, síntomas digestivos y antecedentes.",
              ["10", "preguntas", "clínicas"],
              CHARCOAL
            )}
            startFrame={24}
            endFrame={170}
            timingsMs={wordTimings.timings.sample}
            audioOffsetFrames={18}
            gap="0 7px"
            style={{ color: MUTED, fontSize: 24, lineHeight: 1.38, maxWidth: 820 }}
          />
        </div>

        <div
          style={{
            ...reveal(frame, 22, 20, 24),
            width: 530,
            borderRadius: 26,
            overflow: "hidden",
            border: "4px solid rgba(142,27,66,0.22)",
            boxShadow: "0 20px 55px rgba(0,0,0,0.16)",
            background: "#FFFFFF",
          }}
        >
          <Img
            src={staticFile("endo-bot.jpg")}
            style={{ width: "100%", height: "auto", display: "block" }}
          />
          <div
            style={{
              background: "#F8FAFC",
              borderTop: "1px solid #E2E8F0",
              padding: "14px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: CHARCOAL, fontSize: 16, fontWeight: 800 }}>
                Pregunta {Math.max(1, answeredCount)}/10 · {answeredCount * 10} % completado
              </span>
              {lastAnswerYes !== null && (
                <span
                  style={{
                    background: lastAnswerYes ? "#DCFCE7" : "#FEE2E2",
                    color: lastAnswerYes ? "#15803D" : "#B91C1C",
                    borderRadius: 999,
                    padding: "4px 12px",
                    fontSize: 14,
                    fontWeight: 900,
                  }}
                >
                  {lastAnswerYes ? "👍 Sí" : "👎 No"}
                </span>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 6 }}>
              {BOT_ANSWERS.map((isYes, i) => {
                const filled = i < answeredCount;
                return (
                  <div
                    key={i}
                    style={{
                      height: 24,
                      borderRadius: 6,
                      background: filled
                        ? isYes
                          ? "#16A34A"
                          : "#DC2626"
                        : "#E2E8F0",
                      border: filled ? "none" : "1px solid #CBD5E1",
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 68, 18),
            background: BLUSH,
            color: BURGUNDY,
            borderRadius: 18,
            padding: "14px 26px",
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          Base real de pacientes · Bot @draendog
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

const CHART_DATA: readonly {
  readonly label: string;
  readonly count: number;
  readonly pct: number;
  readonly color: string;
  readonly delay: number;
  readonly duration: number;
}[] = [
  { label: "Alta coincidencia", count: 79, pct: 53.0, color: BURGUNDY, delay: 25, duration: 105 },
  { label: "Moderada coincidencia", count: 59, pct: 39.6, color: BURGUNDY_LIGHT, delay: 120, duration: 105 },
  { label: "Baja coincidencia", count: 11, pct: 7.4, color: NEUTRAL_BAR, delay: 215, duration: 95 },
];

const ChartScene: React.FC = () => {
  const frame = useSceneFrame();

  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          fontFamily: BODY_FONT,
        }}
      >
        <div style={{ marginBottom: 42 }}>
          <div
            style={{
              ...reveal(frame, 0, 18),
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: BURGUNDY,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 1.5,
              marginBottom: 12,
            }}
          >
            <BarChart3 size={26} /> DISTRIBUCIÓN DE RESULTADOS (N = 149)
          </div>
          <WordReveal
            tokens={[
              { text: "¿Qué" },
              { text: "arrojaron" },
              { text: "los", color: BURGUNDY },
              { text: "tests?", color: BURGUNDY },
            ]}
            startFrame={8}
            endFrame={48}
            gap="0 14px"
            style={{
              justifyContent: "flex-start",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.04,
              color: CHARCOAL,
            }}
          />
        </div>

        <div
          style={{
            ...reveal(frame, 14, 20, 28),
            background: "#FFFFFF",
            borderRadius: 28,
            padding: "36px 32px",
            boxShadow: "0 20px 60px rgba(142,27,66,0.1)",
            border: "1px solid rgba(142,27,66,0.12)",
            display: "flex",
            flexDirection: "column",
            gap: 32,
          }}
        >
          {CHART_DATA.map((item) => {
            const prog = interpolate(frame, [item.delay, item.delay + item.duration], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.cubic),
            });
            const animCount = Math.round(item.count * prog);
            const animPct = (item.pct * prog).toFixed(1).replace(".", ",");

            return (
              <div key={item.label} style={reveal(frame, item.delay - 6, 16, 18)}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: 10,
                  }}
                >
                  <span style={{ color: CHARCOAL, fontSize: 24, fontWeight: 800 }}>
                    {item.label}
                  </span>
                  <span style={{ color: item.color === NEUTRAL_BAR ? MUTED : item.color, fontSize: 24, fontWeight: 900 }}>
                    {animCount} <span style={{ fontSize: 18, fontWeight: 700 }}>({animPct} %)</span>
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 38,
                    background: IVORY,
                    borderRadius: 999,
                    overflow: "hidden",
                    border: "1px solid rgba(0,0,0,0.06)",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(item.pct * prog, 2)}%`,
                      height: "100%",
                      background: item.color,
                      borderRadius: 999,
                    }}
                  />
                </div>
              </div>
            );
          })}

          <div
            style={{
              ...reveal(frame, 305, 18),
              paddingTop: 18,
              borderTop: "1px solid rgba(0,0,0,0.08)",
              display: "flex",
              justifyContent: "space-between",
              color: MUTED,
              fontSize: 17,
              fontWeight: 600,
            }}
          >
            <span>Test orientativo de 10 preguntas</span>
            <span>Total: 149 registros</span>
          </div>
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

const InsightScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 34,
          textAlign: "center",
          fontFamily: BODY_FONT,
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            background: BURGUNDY,
            color: "#FFFFFF",
            borderRadius: 28,
            padding: "46px 40px",
            width: "100%",
            boxShadow: "0 24px 65px rgba(142,27,66,0.28)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
            <HeartPulse size={44} color={BLUSH} />
          </div>
          <div style={{ fontFamily: DISPLAY_FONT, fontSize: 126, fontWeight: 900, lineHeight: 0.95 }}>
            92,6 %
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 14, color: BLUSH }}>
            138 de 149 evaluadas
          </div>
          <WordReveal
            tokens={toTokens(
              "Entre quienes consultaron por síntomas, presentaron coincidencia Alta o Moderada: dolor pélvico, dismenorrea, dispareunia, dolor al evacuar y fatiga.",
              ["alta", "moderada", "dolor", "pélvico", "dismenorrea", "dispareunia", "evacuar", "fatiga"],
              "#FFFFFF"
            )}
            startFrame={20}
            endFrame={290}
            timingsMs={wordTimings.timings.insight.slice(0, 24)}
            audioOffsetFrames={18}
            gap="0 8px"
            style={{ fontSize: 24, lineHeight: 1.4, marginTop: 14, color: "#FFFFFF" }}
          />
        </div>

        <div
          style={{
            ...reveal(frame, 305, 18, 22),
            background: "#FFFFFF",
            borderRadius: 24,
            padding: "36px 36px",
            width: "100%",
            border: "1px solid rgba(142,27,66,0.16)",
            boxShadow: "0 16px 45px rgba(142,27,66,0.08)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            textAlign: "left",
          }}
        >
          <Activity size={42} color={BURGUNDY} style={{ flexShrink: 0 }} />
          <WordReveal
            tokens={toTokens(
              "El dolor que interfiere con tu vida no es normal. Un test orientativo refleja solo a quienes consultan por síntomas y requiere evaluación especializada y mapeo ecográfico.",
              ["no", "es", "normal", "evaluación", "especializada", "mapeo", "ecográfico"],
              BURGUNDY
            )}
            startFrame={330}
            endFrame={435}
            timingsMs={[
              ...wordTimings.timings.insight.slice(24),
              ...Array.from({ length: 16 }, (_, k) => ({ s: 12650 + k * 90 })),
            ]}
            audioOffsetFrames={18}
            gap="0 8px"
            style={{
              justifyContent: "flex-start",
              color: CHARCOAL,
              fontSize: 28,
              lineHeight: 1.38,
              fontWeight: 600,
            }}
          />
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

const CtaScene: React.FC = () => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const pulse =
    frame > 50 ? 1 + 0.022 * Math.sin(((frame - 50) / fps) * Math.PI * 2.1) : 1;

  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "70px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          textAlign: "center",
          fontFamily: BODY_FONT,
        }}
      >
        <div style={reveal(frame, 0, 18)}>
          <MonogramHeader showHandle={false} />
        </div>

        <div
          style={{
            ...reveal(frame, 8, 18, 22),
            width: 520,
            height: 660,
            overflow: "hidden",
            WebkitMaskImage:
              "radial-gradient(ellipse 72% 72% at 50% 48%, black 42%, transparent 96%)",
            maskImage:
              "radial-gradient(ellipse 72% 72% at 50% 48%, black 42%, transparent 96%)",
          }}
        >
          <Img
            src={staticFile("dra-mariel-portrait.jpg")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center 18%",
              display: "block",
            }}
          />
        </div>

        <WordReveal
          tokens={[
            { text: "¿Tienes" },
            { text: "síntomas" },
            { text: "o" },
            { text: "dudas" },
            { text: "sobre" },
            { text: "endometriosis?", color: BURGUNDY },
          ]}
          startFrame={20}
          endFrame={85}
          gap="0 13px"
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 48,
            fontWeight: 700,
            color: CHARCOAL,
            lineHeight: 1.15,
            maxWidth: 820,
          }}
        />

        <div
          style={{
            ...reveal(frame, 28, 18),
            transform: `scale(${pulse})`,
            background: BURGUNDY,
            color: "#FFFFFF",
            borderRadius: 999,
            padding: "24px 40px",
            display: "flex",
            alignItems: "center",
            gap: 16,
            boxShadow: "0 18px 45px rgba(142,27,66,0.32)",
          }}
        >
          <CheckCircle2 size={32} color="#FFFFFF" />
          <span style={{ fontSize: 27, fontWeight: 800 }}>
            Test gratuito en nuestro Bot de Telegram
          </span>
        </div>

        <div
          style={{
            ...reveal(frame, 44, 18),
            background: "#FFFFFF",
            borderRadius: 999,
            padding: "18px 34px",
            boxShadow: "0 12px 35px rgba(0,0,0,0.08)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 24,
            fontWeight: 700,
            color: CHARCOAL,
          }}
        >
          <Send size={22} color={BURGUNDY} />
          <span>
            Enlace directo en la bio de{" "}
            <strong style={{ color: BURGUNDY }}>@draendog</strong>
          </span>
        </div>

        <div style={{ ...reveal(frame, 58, 16), fontSize: 20, color: MUTED }}>
          <strong style={{ color: BURGUNDY, fontStyle: "italic" }}>
            Guarda esta información
          </strong>{" "}
          | Comparte con quien lo necesite
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

export const EndometriosisStatsVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: IVORY }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_INTRO} name="Apertura Dra. Mariel">
        <IntroScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={endoTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_SAMPLE} name="149 Evaluadas">
        <SampleScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={endoTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_CHART} name="Gráfica Resultados">
        <ChartScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={endoTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_INSIGHT} name="Dato Clave 92.6%">
        <InsightScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={endoTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_CTA} name="CTA @draendog">
        <CtaScene />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.18}
      narrations={[
        { name: "Narración 01 Intro", src: "audio/narration-endo/01_intro.mp3", from: 16, durationInFrames: 262 },
        { name: "Narración 02 Muestra", src: "audio/narration-endo/02_sample.mp3", from: 300, durationInFrames: 165 },
        { name: "Narración 03 Gráfica", src: "audio/narration-endo/03_chart.mp3", from: 492, durationInFrames: 304 },
        { name: "Narración 04 Dato", src: "audio/narration-endo/04_insight.mp3", from: 824, durationInFrames: 414 },
        { name: "Narración 05 CTA", src: "audio/narration-endo/05_cta.mp3", from: 1266, durationInFrames: 255 },
      ]}
      chimes={[
        { name: "Chime 149", src: "sfx-chime.wav", from: 350, durationInFrames: 18, volume: 0.28 },
        { name: "Chime Gráfica", src: "sfx-chime.wav", from: 635, durationInFrames: 18, volume: 0.3 },
        { name: "Chime 92.6%", src: "sfx-chime.wav", from: 845, durationInFrames: 18, volume: 0.32 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1280, durationInFrames: 18, volume: 0.34 },
      ]}
    />
  </AbsoluteFill>
);
