import React from "react";
import { AbsoluteFill } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  AlertCircle,
  Bot,
  Calculator,
  Check,
  Cpu,
  Database,
  FileSpreadsheet,
  ShieldCheck,
  X,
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
const D_HOOK = 325;
const D_GENERIC = 310;
const D_KOSTOS = 360;
const D_DIFF = 290;
const D_OUTRO = 245;

export const IA_VS_KOSTOS_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_HOOK,
  D_GENERIC,
  D_KOSTOS,
  D_DIFF,
  D_OUTRO,
]);

const HookScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "170px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <div
          style={{
            ...reveal(frame, 0, 18),
            border: "1px solid rgba(59,130,246,0.45)",
            background: "rgba(59,130,246,0.14)",
            color: "#93c5fd",
            borderRadius: 999,
            padding: "12px 26px",
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: 1.8,
          }}
        >
          COMPARATIVA TÉCNICA · APUs CON IA
        </div>

        <div
          style={{
            ...reveal(frame, 8, 22, 34),
            fontFamily: DISPLAY_FONT,
            fontSize: 92,
            lineHeight: 0.96,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#ffffff",
            maxWidth: 920,
          }}
        >
          ¿UNA IA CUALQUIERA
          <br />
          <span style={{ color: AMBER }}>O KOSTOS360?</span>
        </div>

        <div
          style={{
            ...reveal(frame, 32, 20),
            color: "#94a3b8",
            fontSize: 34,
            lineHeight: 1.4,
            maxWidth: 840,
          }}
        >
          Pedir un Análisis de Precio Unitario a un chat genérico no es lo mismo que
          generarlo dentro de una plataforma de ingeniería.
        </div>

        <div
          style={{
            ...reveal(frame, 58, 18),
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: 18,
            marginTop: 18,
            width: "100%",
          }}
        >
          <div
            style={{
              background: "rgba(248,113,113,0.12)",
              border: "1px solid rgba(248,113,113,0.4)",
              borderRadius: 20,
              padding: "26px 16px",
              color: RED,
              fontWeight: 800,
              fontSize: 24,
            }}
          >
            IA Genérica
          </div>
          <div style={{ color: AMBER, fontFamily: DISPLAY_FONT, fontSize: 36, fontWeight: 900 }}>
            VS
          </div>
          <div
            style={{
              background: "rgba(52,211,153,0.12)",
              border: "1px solid rgba(52,211,153,0.45)",
              borderRadius: 20,
              padding: "26px 16px",
              color: GREEN,
              fontWeight: 800,
              fontSize: 24,
            }}
          >
            Kostos360 IA
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const GENERIC_PROBLEMS: readonly [string, string][] = [
  ["Inventa rendimientos y precios de memoria", "No consulta ninguna base de datos real ni actualizada."],
  ["Ignora tu FCAS, prestaciones y tabulador", "No calcula jornal + bono + FCAS ni administración/utilidad."],
  ["Entrega solo texto plano sin estructura", "Te obliga a transcribir y recalcular todo a mano en una hoja."],
  ["Mezcla o inventa códigos inexistentes", "Sin respaldo de partidas base COVENIN ni historial verificable."],
];

const GenericAiScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene accentColor="#ef4444" secondaryColor="#f59e0b">
      <AbsoluteFill
        style={{
          padding: "150px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ ...reveal(frame, 0, 18), display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <Bot size={34} color={RED} />
            <span style={{ color: RED, fontSize: 20, fontWeight: 900, letterSpacing: 1.6 }}>
              LO QUE PASA EN UN CHAT GENÉRICO
            </span>
          </div>

          <div
            style={{
              ...reveal(frame, 6, 18),
              color: "#ffffff",
              fontFamily: DISPLAY_FONT,
              fontSize: 70,
              fontWeight: 900,
              lineHeight: 0.98,
            }}
          >
            TEXTO BONITO.
            <br />
            <span style={{ color: RED }}>CERO RESPALDO DE OBRA.</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 40, flex: 1, justifyContent: "center" }}>
          {GENERIC_PROBLEMS.map(([title, detail], i) => (
            <div
              key={title}
              style={{
                ...reveal(frame, 22 + i * 26, 18, 22),
                background: "rgba(127,29,29,0.22)",
                border: "1px solid rgba(248,113,113,0.4)",
                borderRadius: 20,
                padding: "28px 26px",
                display: "flex",
                alignItems: "center",
                gap: 18,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: "rgba(248,113,113,0.18)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <X size={26} color={RED} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color: "#f8fafc", fontSize: 24, fontWeight: 800 }}>{title}</div>
                <div style={{ color: "#cbd5e1", fontSize: 19, marginTop: 6, lineHeight: 1.35 }}>{detail}</div>
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const KOSTOS_PILLARS: readonly [React.ReactNode, string, string][] = [
  [
    <Database size={26} color="#60a5fa" />,
    "Anclado a 16.859 partidas reales",
    "Parte de la partida base COVENIN más cercana; no inventa desde cero.",
  ],
  [
    <ShieldCheck size={26} color={GREEN} />,
    "Equipos y cuadrillas según normativa",
    "Adapta herramientas de seguridad y ajusta mano de obra a números enteros.",
  ],
  [
    <Calculator size={26} color={AMBER} />,
    "Aplica tu FCAS, Admin y Utilidad",
    "Usa tu configuración real (ej. FCAS 777 %, Admin 15 %, Utilidad 10 %).",
  ],
  [
    <AlertCircle size={26} color="#93c5fd" />,
    "Transparencia en cada precio",
    "Toma precios históricos de tu base y marca los referenciales para revisión.",
  ],
];

const KostosAiScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "150px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ ...reveal(frame, 0, 18), display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <Cpu size={34} color={GREEN} />
            <span style={{ color: GREEN, fontSize: 20, fontWeight: 900, letterSpacing: 1.6 }}>
              GENERADOR DE APU EN KOSTOS360
            </span>
          </div>

          <div
            style={{
              ...reveal(frame, 6, 18),
              color: "#ffffff",
              fontFamily: DISPLAY_FONT,
              fontSize: 70,
              fontWeight: 900,
              lineHeight: 0.98,
            }}
          >
            IA ENTRENADA
            <br />
            <span style={{ color: BLUE }}>SOBRE DATOS REALES.</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 40, flex: 1, justifyContent: "center" }}>
          {KOSTOS_PILLARS.map(([icon, title, detail], i) => (
            <div
              key={title}
              style={{
                ...reveal(frame, 22 + i * 32, 18, 22),
                background: "rgba(15,23,42,0.9)",
                border: "1px solid rgba(52,211,153,0.4)",
                borderRadius: 20,
                padding: "28px 26px",
                display: "flex",
                alignItems: "center",
                gap: 18,
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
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
                <div style={{ color: "#f8fafc", fontSize: 24, fontWeight: 800 }}>{title}</div>
                <div style={{ color: "#94a3b8", fontSize: 19, marginTop: 6, lineHeight: 1.35 }}>{detail}</div>
              </div>
              <Check size={26} color={GREEN} />
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const COMPARE_ROWS: readonly [string, string, string][] = [
  ["Base de datos", "De memoria", "16.859 partidas"],
  ["Cálculo FCAS", "No lo aplica", "Tu % configurado"],
  ["Precios", "Sin verificar", "Históricos + alertas"],
  ["Resultado", "Texto plano", "APU editable + Excel"],
];

const SummaryTableScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "160px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div
            style={{
              ...reveal(frame, 0, 18),
              color: AMBER,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 1.8,
              marginBottom: 12,
            }}
          >
            EN RESUMEN
          </div>
          <div
            style={{
              ...reveal(frame, 6, 18),
              color: "#ffffff",
              fontFamily: DISPLAY_FONT,
              fontSize: 70,
              fontWeight: 900,
              lineHeight: 0.98,
            }}
          >
            LISTO PARA EDITAR,
            <br />
            <span style={{ color: GREEN }}>PRESUPUESTAR Y EXPORTAR.</span>
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 28),
            background: "#f8fafc",
            borderRadius: 24,
            overflow: "hidden",
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.1fr 1fr 1.1fr",
              background: "#0f172a",
              color: "#f8fafc",
              padding: "22px 24px",
              fontSize: 18,
              fontWeight: 900,
            }}
          >
            <span>CRITERIO</span>
            <span style={{ color: RED }}>IA GENÉRICA</span>
            <span style={{ color: GREEN }}>KOSTOS360</span>
          </div>

          {COMPARE_ROWS.map(([crit, gen, kos], i) => (
            <div
              key={crit}
              style={{
                ...reveal(frame, 30 + i * 22, 16, 16),
                display: "grid",
                gridTemplateColumns: "1.1fr 1fr 1.1fr",
                padding: "28px 24px",
                borderBottom: "1px solid #e2e8f0",
                background: "#ffffff",
                alignItems: "center",
                fontSize: 20,
              }}
            >
              <span style={{ color: "#0f172a", fontWeight: 800 }}>{crit}</span>
              <span style={{ color: "#b91c1c", fontWeight: 700 }}>{gen}</span>
              <span style={{ color: "#047857", fontWeight: 900 }}>{kos}</span>
            </div>
          ))}

          <div
            style={{
              ...reveal(frame, 130, 16),
              background: "#ecfdf5",
              padding: "24px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: "#047857",
              fontSize: 19,
              fontWeight: 800,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <FileSpreadsheet size={20} /> Guardado en tu base personalizada
            </span>
            <span>Borrador técnico revisable</span>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

export const IaGenericaVsKostosVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_HOOK} name="IA cualquiera vs Kostos360">
        <HookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_GENERIC} name="IA genérica">
        <GenericAiScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_KOSTOS} name="Generador Kostos360">
        <KostosAiScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_DIFF} name="Tabla comparativa">
        <SummaryTableScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
        <ReelOutro footnote="16.859 partidas + IA entrenada" />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 01 Logo", src: "audio/narration-iavs/01_logo.mp3", from: 15, durationInFrames: 65 },
        { name: "Narración 02 Gancho", src: "audio/narration-iavs/02_hook.mp3", from: 92, durationInFrames: 272 },
        { name: "Narración 03 Genérica", src: "audio/narration-iavs/03_generic.mp3", from: 382, durationInFrames: 254 },
        { name: "Narración 04 Kostos360", src: "audio/narration-iavs/04_kostos.mp3", from: 656, durationInFrames: 300 },
        { name: "Narración 05 Resumen", src: "audio/narration-iavs/05_diff.mp3", from: 980, durationInFrames: 226 },
        { name: "Narración 06 Cierre", src: "audio/narration-iavs/06_outro.mp3", from: 1230, durationInFrames: 220 },
      ]}
      chimes={[
        { name: "Chime VS", src: "sfx-chime.wav", from: 110, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Genérica", src: "sfx-chime.wav", from: 490, durationInFrames: 18, volume: 0.32 },
        { name: "Chime Kostos360", src: "sfx-chime.wav", from: 790, durationInFrames: 18, volume: 0.34 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1239, durationInFrames: 18, volume: 0.38 },
      ]}
    />
  </AbsoluteFill>
);
