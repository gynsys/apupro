import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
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
  reelTransitionTiming,
  reveal,
  useSceneFrame,
} from "./components/ReelBase";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";

const BURGUNDY = "#8E1B42";
const BURGUNDY_LIGHT = "#C24B72";
const BLUSH = "#F3D5DE";
const IVORY = "#F7F5F2";
const CHARCOAL = "#1F1F1F";
const MUTED = "#6B6661";
const NEUTRAL_BAR = "#C4BDB7";

const D_INTRO = 330;
const D_SAMPLE = 255;
const D_CHART = 400;
const D_INSIGHT = 430;
const D_CTA = 285;

export const ENDO_STATS_TOTAL_FRAMES = calcReelTotalFrames([
  D_INTRO,
  D_SAMPLE,
  D_CHART,
  D_INSIGHT,
  D_CTA,
]);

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

const MonogramHeader: React.FC<{ readonly compact?: boolean }> = ({ compact = false }) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: compact ? 6 : 10,
    }}
  >
    <div
      style={{
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: compact ? 52 : 76,
        fontWeight: 700,
        color: BURGUNDY,
        letterSpacing: "-0.06em",
        lineHeight: 1,
      }}
    >
      MH
    </div>
    <div
      style={{
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: compact ? 24 : 32,
        fontWeight: 700,
        color: CHARCOAL,
        lineHeight: 1.1,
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
      }}
    >
      Ginecólogo Obstetra · @draendog
    </div>
  </div>
);

const IntroScene: React.FC = () => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  const badgeScale = spring({ frame, fps, config: { damping: 14, stiffness: 130 } });

  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 38,
          textAlign: "center",
          fontFamily: BODY_FONT,
        }}
      >
        <div style={{ transform: `scale(${interpolate(badgeScale, [0, 1], [0.85, 1])})` }}>
          <MonogramHeader />
        </div>

        <div
          style={{
            ...reveal(frame, 16, 18),
            background: BLUSH,
            color: BURGUNDY,
            borderRadius: 999,
            padding: "10px 26px",
            fontSize: 19,
            fontWeight: 800,
            letterSpacing: 1.5,
          }}
        >
          RESULTADOS REALES · TEST DE ENDOMETRIOSIS
        </div>

        <div
          style={{
            ...reveal(frame, 26, 22, 32),
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 74,
            fontWeight: 700,
            lineHeight: 1.06,
            color: CHARCOAL,
            maxWidth: 900,
          }}
        >
          ¿Normalizas el dolor menstrual{" "}
          <span style={{ color: BURGUNDY }}>cada mes?</span>
        </div>

        <div
          style={{
            ...reveal(frame, 48, 20),
            color: MUTED,
            fontSize: 30,
            lineHeight: 1.4,
            maxWidth: 800,
            fontWeight: 500,
          }}
        >
          Analizamos los resultados reales de las mujeres que completaron nuestro
          test de coincidencia de síntomas con endometriosis en nuestro bot.
        </div>
      </AbsoluteFill>
    </EditorialCanvas>
  );
};

const SampleScene: React.FC = () => {
  const frame = useSceneFrame();
  const count = Math.round(
    interpolate(frame, [20, 75], [0, 149], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

  return (
    <EditorialCanvas>
      <AbsoluteFill
        style={{
          padding: "120px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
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
          <ClipboardCheck size={26} /> MUESTRA CLÍNICA REAL
        </div>

        <div
          style={{
            ...reveal(frame, 12, 20, 28),
            width: "100%",
            background: "#FFFFFF",
            borderRadius: 28,
            padding: "36px 36px",
            boxShadow: "0 20px 60px rgba(142,27,66,0.1)",
            border: "1px solid rgba(142,27,66,0.12)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <span
              style={{
                fontFamily: DISPLAY_FONT,
                fontSize: 128,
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

          <div style={{ color: MUTED, fontSize: 25, lineHeight: 1.38, maxWidth: 820 }}>
            Cuestionario de <strong>10 preguntas clínicas</strong> sobre dolor pélvico,
            fatiga, síntomas digestivos y antecedentes.
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 28, 20, 24),
            width: 540,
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
}[] = [
  { label: "Alta coincidencia", count: 79, pct: 53.0, color: BURGUNDY, delay: 24 },
  { label: "Moderada coincidencia", count: 59, pct: 39.6, color: BURGUNDY_LIGHT, delay: 56 },
  { label: "Baja coincidencia", count: 11, pct: 7.4, color: NEUTRAL_BAR, delay: 88 },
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
          <div
            style={{
              ...reveal(frame, 6, 18),
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.04,
              color: CHARCOAL,
            }}
          >
            ¿Qué arrojaron <span style={{ color: BURGUNDY }}>los tests?</span>
          </div>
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
            const prog = interpolate(frame, [item.delay, item.delay + 40], [0, 1], {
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
              ...reveal(frame, 140, 16),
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
          <div style={{ fontSize: 24, lineHeight: 1.4, marginTop: 14, color: "#FFFFFF" }}>
            Presentaron coincidencia <strong>Alta o Moderada</strong> de síntomas compatibles
            con endometriosis como{" "}
            <strong>dolor pélvico, dismenorrea, dispareunia, dolor al evacuar y fatiga</strong>.
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 44, 20, 22),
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
          <div style={{ color: CHARCOAL, fontSize: 30, lineHeight: 1.4, fontWeight: 600 }}>
            El dolor que interfiere con tu vida <strong>no es normal</strong>. Un test
            orientativo es el primer paso; el diagnóstico requiere{" "}
            <strong style={{ color: BURGUNDY }}>
              evaluación especializada y mapeo ecográfico
            </strong>
            .
          </div>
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
          padding: "140px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 36,
          textAlign: "center",
          fontFamily: BODY_FONT,
        }}
      >
        <div style={reveal(frame, 0, 18)}>
          <MonogramHeader />
        </div>

        <div
          style={{
            ...reveal(frame, 16, 18),
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 48,
            fontWeight: 700,
            color: CHARCOAL,
            lineHeight: 1.15,
            maxWidth: 820,
          }}
        >
          ¿Tienes síntomas o dudas sobre{" "}
          <span style={{ color: BURGUNDY }}>endometriosis?</span>
        </div>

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
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_SAMPLE} name="149 Evaluadas">
        <SampleScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_CHART} name="Gráfica Resultados">
        <ChartScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_INSIGHT} name="Dato Clave 92.6%">
        <InsightScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_CTA} name="CTA @draendog">
        <CtaScene />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.18}
      narrations={[
        { name: "Narración 01 Intro", src: "audio/narration-endo/01_intro.mp3", from: 16, durationInFrames: 278 },
        { name: "Narración 02 Muestra", src: "audio/narration-endo/02_sample.mp3", from: 312, durationInFrames: 186 },
        { name: "Narración 03 Gráfica", src: "audio/narration-endo/03_chart.mp3", from: 532, durationInFrames: 339 },
        { name: "Narración 04 Dato", src: "audio/narration-endo/04_insight.mp3", from: 896, durationInFrames: 370 },
        { name: "Narración 05 CTA", src: "audio/narration-endo/05_cta.mp3", from: 1288, durationInFrames: 248 },
      ]}
      chimes={[
        { name: "Chime 149", src: "sfx-chime.wav", from: 370, durationInFrames: 18, volume: 0.28 },
        { name: "Chime Gráfica", src: "sfx-chime.wav", from: 680, durationInFrames: 18, volume: 0.3 },
        { name: "Chime 92.6%", src: "sfx-chime.wav", from: 930, durationInFrames: 18, volume: 0.32 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1305, durationInFrames: 18, volume: 0.34 },
      ]}
    />
  </AbsoluteFill>
);
