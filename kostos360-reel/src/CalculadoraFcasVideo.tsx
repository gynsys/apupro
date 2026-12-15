import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  Calculator,
  Check,
  LockOpen,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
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

const D_LOGO = 110;
const D_HOOK = 240;
const D_MATRIX = 395;
const D_MODES = 270;
const D_FREE = 300;
const D_OUTRO = 155;

export const CALCULADORA_FCAS_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_HOOK,
  D_MATRIX,
  D_MODES,
  D_FREE,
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
            border: "1px solid rgba(52,211,153,0.45)",
            background: "rgba(52,211,153,0.12)",
            color: GREEN,
            borderRadius: 999,
            padding: "10px 24px",
            fontSize: 19,
            fontWeight: 800,
            letterSpacing: 1.8,
            marginBottom: 30,
          }}
        >
          CALCULADORA FCAS · 100 % GRATIS
        </div>

        <div
          style={{
            ...reveal(frame, 8, 22, 36),
            fontFamily: DISPLAY_FONT,
            fontSize: 88,
            lineHeight: 0.94,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#ffffff",
            maxWidth: 920,
          }}
        >
          EL FACTOR DE COSTOS AL SALARIO
          <br />
          <span style={{ color: AMBER }}>SIN GASTOS EXTRA.</span>
        </div>

        <div
          style={{
            ...reveal(frame, 30, 20),
            marginTop: 30,
            color: "#94a3b8",
            fontSize: 31,
            lineHeight: 1.38,
            maxWidth: 820,
          }}
        >
          Calcula el <strong style={{ color: "#f8fafc" }}>FCAS real</strong> de tu obra
          con precisión técnica, sin fórmulas rotas y abierto para todo ingeniero.
        </div>

        <div
          style={{
            ...reveal(frame, 52, 18),
            display: "flex",
            gap: 24,
            marginTop: 50,
            color: "#cbd5e1",
            fontSize: 21,
            fontWeight: 700,
          }}
        >
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Calculator size={22} color={BLUE} /> Campos 100 % editables
          </span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <LockOpen size={22} color={GREEN} /> Acceso libre en la nube
          </span>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const MATRIX_ROWS: readonly [string, string, string][] = [
  ["Utilidades Contractuales", "Bono Fin de Año", "90 días"],
  ["Vacaciones y Bono Vacacional", "Disfrute + Contractual", "15 + 21 días"],
  ["Garantía de Prestaciones", "Ley Orgánica del Trabajo Art. 142", "60 días"],
  ["Aportes Patronales", "SSO · FAOV · INCES", "15 %"],
  ["Beneficios y Dotación", "Cestaticket · HCM · EPP", "Editable"],
];

const MatrixScene: React.FC = () => {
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
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 64,
            fontWeight: 900,
            lineHeight: 0.98,
          }}
        >
          MATRIZ COMPLETA
          <br />
          <span style={{ color: BLUE }}>Y 100 % EDITABLE.</span>
        </div>
        <div style={{ ...reveal(frame, 10, 18), color: "#94a3b8", fontSize: 24, marginTop: 14 }}>
          Conforme a la Ley Orgánica del Trabajo y Convención Colectiva.
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 32),
            marginTop: 32,
            borderRadius: 24,
            background: "#f8fafc",
            overflow: "hidden",
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              padding: "18px 24px",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Sliders size={22} color={BLUE} />
              <span style={{ color: "#0f172a", fontSize: 21, fontWeight: 900 }}>
                Calculadora FCAS · Base Anual
              </span>
            </div>
            <span
              style={{
                background: "#ecfdf5",
                color: "#047857",
                borderRadius: 999,
                padding: "5px 12px",
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              GRATIS
            </span>
          </div>

          <div style={{ padding: "14px 22px 22px", display: "flex", flexDirection: "column", gap: 11 }}>
            {MATRIX_ROWS.map(([title, sub, val], i) => (
              <div
                key={title}
                style={{
                  ...reveal(frame, 28 + i * 24, 16, 18),
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "16px 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ color: "#0f172a", fontSize: 19, fontWeight: 800 }}>{title}</div>
                  <div style={{ color: "#64748b", fontSize: 14, marginTop: 3 }}>{sub}</div>
                </div>
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    color: "#92400e",
                    borderRadius: 10,
                    padding: "8px 14px",
                    fontSize: 16,
                    fontWeight: 900,
                    whiteSpace: "nowrap",
                  }}
                >
                  {val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const ModesScene: React.FC = () => {
  const frame = useSceneFrame();
  const indexedActive = frame >= 65;
  const targetPct = indexedActive ? 777 : 417;
  const pct = Math.round(
    interpolate(frame, [20, 55, 65, 115], [0, 417, 417, targetPct], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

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
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 66,
            fontWeight: 900,
            lineHeight: 0.98,
          }}
        >
          ESTÁNDAR O INDEXADO.
          <br />
          <span style={{ color: GREEN }}>PERFILES GUARDADOS.</span>
        </div>
        <div style={{ ...reveal(frame, 10, 18), color: "#94a3b8", fontSize: 24, marginTop: 14 }}>
          Alterna la modalidad y guarda cálculos por tipo de obra.
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 32),
            marginTop: 34,
            borderRadius: 24,
            background: "#f8fafc",
            padding: 28,
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
              background: "#e2e8f0",
              padding: 8,
              borderRadius: 16,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                padding: "16px 14px",
                borderRadius: 12,
                textAlign: "center",
                background: !indexedActive ? "#ffffff" : "transparent",
                color: !indexedActive ? "#0f172a" : "#475569",
                fontWeight: 800,
                fontSize: 17,
              }}
            >
              Estándar (Bono en APU)
            </div>
            <div
              style={{
                padding: "16px 14px",
                borderRadius: 12,
                textAlign: "center",
                background: indexedActive ? BLUE : "transparent",
                color: indexedActive ? "#ffffff" : "#475569",
                fontWeight: 800,
                fontSize: 17,
              }}
            >
              Indexado (Bono en FCAS)
            </div>
          </div>

          <div
            style={{
              background: "#ecfdf5",
              border: "2px solid #a7f3d0",
              borderRadius: 20,
              padding: "28px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ color: "#047857", fontSize: 15, fontWeight: 900, letterSpacing: 1.2 }}>
                FACTOR CALCULADO
              </div>
              <div style={{ color: "#065f46", fontSize: 19, fontWeight: 700, marginTop: 4 }}>
                {indexedActive ? "Modo Indexado · Bono incluido" : "Modo Estándar · Base LOTTT"}
              </div>
            </div>
            <div style={{ color: "#047857", fontFamily: DISPLAY_FONT, fontSize: 78, fontWeight: 900 }}>
              {pct} %
            </div>
          </div>

          <div
            style={{
              ...reveal(frame, 105, 16),
              marginTop: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: "#475569", fontSize: 16, fontWeight: 700 }}>
              Perfil: <strong>FCAS Obra Civil · Guardado</strong>
            </span>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "#0f172a",
                color: "#ffffff",
                borderRadius: 12,
                padding: "12px 20px",
                fontSize: 16,
                fontWeight: 800,
              }}
            >
              <Save size={18} color={AMBER} /> Guardar Como
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const FREE_CARDS: readonly [React.ReactNode, string, string][] = [
  [
    <LockOpen size={28} color={GREEN} />,
    "100 % Gratis en la nube",
    "Calcula tu FCAS sin restricciones ni pagos ocultos, desde cualquier navegador.",
  ],
  [
    <ShieldCheck size={28} color="#60a5fa" />,
    "Transparente y editable",
    "Ajusta días de utilidad, salarios, cestaticket o aportes legales en segundos.",
  ],
  [
    <Sparkles size={28} color={AMBER} />,
    "Conectado directo a tus APUs",
    "Aplica el porcentaje obtenido directo a cada análisis de precio unitario.",
  ],
];

const FreeAdvantageScene: React.FC = () => {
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
            marginBottom: 10,
          }}
        >
          ACCESO LIBRE PARA INGENIERÍA
        </div>
        <div
          style={{
            ...reveal(frame, 6, 18),
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 66,
            fontWeight: 900,
            lineHeight: 0.98,
            marginBottom: 34,
          }}
        >
          LO QUE OTROS COBRAN,
          <br />
          <span style={{ color: AMBER }}>AQUÍ ES GRATIS.</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {FREE_CARDS.map(([icon, title, detail], i) => (
            <div
              key={title}
              style={{
                ...reveal(frame, 22 + i * 26, 18, 24),
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "24px 24px",
                borderRadius: 20,
                background: "rgba(15,23,42,0.88)",
                border: "1px solid rgba(52,211,153,0.3)",
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 16,
                  background: "rgba(30,41,59,0.95)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                {icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color: "#f8fafc", fontSize: 25, fontWeight: 800 }}>{title}</div>
                <div style={{ color: "#94a3b8", fontSize: 19, marginTop: 5, lineHeight: 1.35 }}>
                  {detail}
                </div>
              </div>
              <Check size={24} color={GREEN} />
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

export const CalculadoraFcasVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_HOOK} name="Gancho FCAS Gratis">
        <HookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_MATRIX} name="Matriz LOTTT y CCU">
        <MatrixScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_MODES} name="Estándar vs Indexado">
        <ModesScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_FREE} name="Gratis y conectado">
        <FreeAdvantageScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
        <ReelOutro footnote="Calculadora FCAS gratis + APUs en la nube" />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 01 Logo", src: "audio/narration-fcas/01_logo.mp3", from: 15, durationInFrames: 65 },
        { name: "Narración 02 Gancho", src: "audio/narration-fcas/02_hook.mp3", from: 94, durationInFrames: 186 },
        { name: "Narración 03 Matriz", src: "audio/narration-fcas/03_matrix.mp3", from: 296, durationInFrames: 342 },
        { name: "Narración 04 Modos", src: "audio/narration-fcas/04_modes.mp3", from: 655, durationInFrames: 206 },
        { name: "Narración 05 Ventajas", src: "audio/narration-fcas/05_free.mp3", from: 890, durationInFrames: 238 },
        { name: "Narración 06 Cierre", src: "audio/narration-fcas/06_outro.mp3", from: 1150, durationInFrames: 125 },
      ]}
      chimes={[
        { name: "Chime Gancho", src: "sfx-chime.wav", from: 110, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Matriz", src: "sfx-chime.wav", from: 440, durationInFrames: 18, volume: 0.32 },
        { name: "Chime Factor", src: "sfx-chime.wav", from: 790, durationInFrames: 18, volume: 0.36 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1159, durationInFrames: 18, volume: 0.38 },
      ]}
    />
  </AbsoluteFill>
);
