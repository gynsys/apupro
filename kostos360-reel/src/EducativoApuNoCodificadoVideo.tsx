import React from "react";
import { AbsoluteFill } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  AlertTriangle,
  Bot,
  Check,
  FileText,
  Layers,
  PenLine,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  calcReelTotalFrames,
  DarkScene,
  LogoScene,
  ReelAudio,
  ReelOutro,
  reelTransitionTiming,
  reveal,
  useSceneFrame,
} from "./components/ReelBase";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";

const BLUE = "#3b82f6";
const AMBER = "#fbbf24";
const GREEN = "#34d399";
const RED = "#f87171";

const D_LOGO = 110;
const D_HOOK = 310;
const D_ANATOMY = 345;
const D_MERGED = 270;
const D_MODES = 290;
const D_OUTRO = 190;

export const EDUCATIVO_APU_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_HOOK,
  D_ANATOMY,
  D_MERGED,
  D_MODES,
  D_OUTRO,
]);

const HookScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            border: "1px solid rgba(251,191,36,0.45)",
            background: "rgba(251,191,36,0.12)",
            color: AMBER,
            borderRadius: 999,
            padding: "10px 24px",
            fontSize: 19,
            fontWeight: 800,
            letterSpacing: 1.8,
            marginBottom: 28,
          }}
        >
          GUÍA TÉCNICA · APU NO CODIFICADO
        </div>

        <div
          style={{
            ...reveal(frame, 8, 22, 34),
            fontFamily: DISPLAY_FONT,
            fontSize: 82,
            lineHeight: 0.96,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#ffffff",
            maxWidth: 920,
          }}
        >
          ¿CÓMO REDACTAR BIEN
          <br />
          <span style={{ color: BLUE }}>UN APU NO CODIFICADO?</span>
        </div>

        <div
          style={{
            ...reveal(frame, 36, 20, 28),
            marginTop: 42,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            textAlign: "left",
          }}
        >
          <div
            style={{
              background: "rgba(248,113,113,0.12)",
              border: "1px solid rgba(248,113,113,0.4)",
              borderRadius: 20,
              padding: "22px 24px",
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <AlertTriangle size={30} color={RED} style={{ flexShrink: 0 }} />
            <div>
              <div style={{ color: RED, fontSize: 14, fontWeight: 900, letterSpacing: 1.2 }}>
                ERROR COMÚN · DESCRIPCIÓN VAGA
              </div>
              <div style={{ color: "#f8fafc", fontSize: 25, fontWeight: 800, marginTop: 4 }}>
                "Pintura de rejas"
              </div>
              <div style={{ color: "#cbd5e1", fontSize: 17, marginTop: 4 }}>
                Falta altura, tipo de pintura, equipos y qué incluye.
              </div>
            </div>
          </div>

          <div
            style={{
              ...reveal(frame, 75, 20, 24),
              background: "rgba(52,211,153,0.12)",
              border: "1px solid rgba(52,211,153,0.4)",
              borderRadius: 20,
              padding: "22px 24px",
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <Check size={30} color={GREEN} style={{ flexShrink: 0 }} />
            <div>
              <div style={{ color: GREEN, fontSize: 14, fontWeight: 900, letterSpacing: 1.2 }}>
                EL DEBER SER · DESCRIPCIÓN COMPLETA
              </div>
              <div style={{ color: "#f8fafc", fontSize: 23, fontWeight: 800, marginTop: 4 }}>
                4 partes claras: Acción + Material + Elemento + Alcance
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const PILLARS: readonly [string, string, string, string, React.ReactNode][] = [
  [
    "1. ACCIÓN",
    "#3b82f6",
    "Pintura (suministro, preparación y aplicación)",
    "Define exactamente qué trabajo se va a ejecutar.",
    <Wrench size={24} color="#60a5fa" />,
  ],
  [
    "2. TIPO DE MATERIAL",
    "#fbbf24",
    "con esmalte sintético tipo A",
    "Especifica la calidad y el insumo principal.",
    <Layers size={24} color={AMBER} />,
  ],
  [
    "3. ELEMENTO",
    "#a78bfa",
    "en rejas metálicas de fachadas exteriores altas (hasta 20 pisos)",
    "Ubica dónde y en qué condiciones se trabaja.",
    <FileText size={24} color="#c4b5fd" />,
  ],
  [
    "4. ALCANCE (QUÉ INCLUYE Y QUÉ EXCLUYE)",
    "#34d399",
    "incluye andamio colgante y línea de vida; excluye reparación de soldadura",
    "Evita omisiones de equipos y costos duplicados.",
    <ShieldCheck size={24} color={GREEN} />,
  ],
];

const AnatomyScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            color: AMBER,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.8,
            marginBottom: 8,
          }}
        >
          ESTRUCTURA TÉCNICA DE LA PARTIDA
        </div>
        <div
          style={{
            ...reveal(frame, 6, 18),
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 64,
            fontWeight: 900,
            lineHeight: 0.98,
            marginBottom: 28,
          }}
        >
          LOS 4 BLOQUES
          <br />
          <span style={{ color: BLUE }}>DEL DEBER SER.</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          {PILLARS.map(([tag, color, example, note, icon], i) => (
            <div
              key={tag}
              style={{
                ...reveal(frame, 20 + i * 32, 18, 22),
                background: "rgba(15,23,42,0.9)",
                border: `1.5px solid ${color}66`,
                borderLeft: `6px solid ${color}`,
                borderRadius: 18,
                padding: "18px 20px",
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: "rgba(30,41,59,0.95)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                {icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color, fontSize: 13, fontWeight: 900, letterSpacing: 1 }}>
                  {tag}
                </div>
                <div style={{ color: "#f8fafc", fontSize: 20, fontWeight: 800, marginTop: 4, lineHeight: 1.25 }}>
                  {example}
                </div>
                <div style={{ color: "#94a3b8", fontSize: 15, marginTop: 4 }}>{note}</div>
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const MergedScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            color: GREEN,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.8,
            marginBottom: 8,
          }}
        >
          RESULTADO DE UNA BUENA REDACCIÓN
        </div>
        <div
          style={{
            ...reveal(frame, 6, 18),
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 66,
            fontWeight: 900,
            lineHeight: 0.98,
            marginBottom: 30,
          }}
        >
          PARTIDA CLARA.
          <br />
          <span style={{ color: AMBER }}>APU SIN OMISIONES.</span>
        </div>

        <div
          style={{
            ...reveal(frame, 20, 22, 28),
            background: "#ffffff",
            borderRadius: 24,
            padding: "28px 28px",
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ color: "#64748b", fontSize: 13, fontWeight: 900, letterSpacing: 1.4, marginBottom: 14 }}>
            DESCRIPCIÓN TÉCNICA ARMADA
          </div>
          <div style={{ fontSize: 26, lineHeight: 1.48, fontWeight: 800, color: "#0f172a" }}>
            <span style={{ background: "#dbeafe", color: "#1d4ed8", padding: "2px 8px", borderRadius: 8 }}>
              PINTURA
            </span>{" "}
            <span style={{ background: "#fef3c7", color: "#b45309", padding: "2px 8px", borderRadius: 8 }}>
              DE ESMALTE SINTÉTICO TIPO A
            </span>{" "}
            <span style={{ background: "#ede9fe", color: "#6d28d9", padding: "2px 8px", borderRadius: 8 }}>
              EN REJAS METÁLICAS DE FACHADAS EXTERIORES ALTAS (HASTA 20 PISOS)
            </span>
            ,{" "}
            <span style={{ background: "#d1fae5", color: "#047857", padding: "2px 8px", borderRadius: 8 }}>
              INCLUYE ANDAMIO COLGANTE Y LÍNEA DE VIDA; EXCLUYE SOLDADURA.
            </span>
          </div>

          <div
            style={{
              ...reveal(frame, 65, 18),
              marginTop: 22,
              paddingTop: 18,
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              color: "#475569",
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            <span>✓ Equipos de seguridad definidos</span>
            <span>✓ Alcance delimitado</span>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const ModesScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            color: BLUE,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.8,
            marginBottom: 8,
          }}
        >
          DOS ALTERNATIVAS EN KOSTOS360
        </div>
        <div
          style={{
            ...reveal(frame, 6, 18),
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 64,
            fontWeight: 900,
            lineHeight: 0.98,
            marginBottom: 32,
          }}
        >
          ESCRIBE LIBREMENTE
          <br />
          <span style={{ color: GREEN }}>O USA EL ASISTENTE GUIADO.</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              ...reveal(frame, 24, 20, 26),
              background: "rgba(15,23,42,0.9)",
              border: "1.5px solid rgba(96,165,250,0.45)",
              borderRadius: 22,
              padding: "26px 26px",
              display: "flex",
              alignItems: "center",
              gap: 20,
            }}
          >
            <div
              style={{
                width: 62,
                height: 62,
                borderRadius: 18,
                background: "rgba(37,99,235,0.22)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <PenLine size={30} color="#60a5fa" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#f8fafc", fontSize: 25, fontWeight: 900 }}>
                1. Descripción libre
              </div>
              <div style={{ color: "#94a3b8", fontSize: 19, marginTop: 6, lineHeight: 1.35 }}>
                Pega o redacta tu partida completa directamente si ya dominas la estructura técnica.
              </div>
            </div>
          </div>

          <div
            style={{
              ...reveal(frame, 70, 20, 26),
              background: "rgba(16,185,129,0.14)",
              border: "2px solid rgba(52,211,153,0.6)",
              borderRadius: 22,
              padding: "26px 26px",
              display: "flex",
              alignItems: "center",
              gap: 20,
            }}
          >
            <div
              style={{
                width: 62,
                height: 62,
                borderRadius: 18,
                background: "rgba(52,211,153,0.22)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Bot size={30} color={GREEN} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ color: "#f8fafc", fontSize: 25, fontWeight: 900 }}>
                  2. Asistente Guiado
                </span>
                <span
                  style={{
                    background: AMBER,
                    color: "#0f172a",
                    fontSize: 12,
                    fontWeight: 900,
                    padding: "4px 10px",
                    borderRadius: 999,
                  }}
                >
                  PASO A PASO
                </span>
              </div>
              <div style={{ color: "#cbd5e1", fontSize: 19, marginTop: 6, lineHeight: 1.35 }}>
                Te pregunta <strong style={{ color: "#ffffff" }}>Acción, Material, Elemento y Alcance</strong> para que no olvides ningún detalle.
              </div>
            </div>
            <Sparkles size={26} color={AMBER} />
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

export const EducativoApuNoCodificadoVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_HOOK} name="El deber ser del APU">
        <HookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_ANATOMY} name="4 bloques técnicos">
        <AnatomyScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_MERGED} name="Partida completa">
        <MergedScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_MODES} name="Libre vs Asistente Guiado">
        <ModesScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
        <ReelOutro footnote="Asistente guiado + IA entrenada" />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 01 Logo", src: "audio/narration-edu/01_logo.mp3", from: 15, durationInFrames: 65 },
        { name: "Narración 02 Gancho", src: "audio/narration-edu/02_hook.mp3", from: 92, durationInFrames: 256 },
        { name: "Narración 03 Bloques", src: "audio/narration-edu/03_anatomy.mp3", from: 368, durationInFrames: 286 },
        { name: "Narración 04 Armada", src: "audio/narration-edu/04_merged.mp3", from: 676, durationInFrames: 206 },
        { name: "Narración 05 Modos", src: "audio/narration-edu/05_modes.mp3", from: 910, durationInFrames: 230 },
        { name: "Narración 06 Cierre", src: "audio/narration-edu/06_outro.mp3", from: 1160, durationInFrames: 162 },
      ]}
      chimes={[
        { name: "Chime Gancho", src: "sfx-chime.wav", from: 110, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Bloques", src: "sfx-chime.wav", from: 490, durationInFrames: 18, volume: 0.32 },
        { name: "Chime Armada", src: "sfx-chime.wav", from: 790, durationInFrames: 18, volume: 0.34 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1169, durationInFrames: 18, volume: 0.38 },
      ]}
    />
  </AbsoluteFill>
);
