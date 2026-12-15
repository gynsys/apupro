import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TransitionSeries, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  ArrowRight,
  Check,
  ClipboardPaste,
  Cpu,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { BlueprintBackdrop } from "./components/BlueprintBackdrop";
import { CenterOutLogoReveal } from "./scenes-v2/SceneV2Intro";
import { SceneV2Outro } from "./scenes-v2/SceneV2Outro";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";

const BLUE = "#3b82f6";
const AMBER = "#fbbf24";
const GREEN = "#34d399";
const TEXT =
  "PINTURA DE ESMALTE EN REJAS METÁLICAS DE FACHADAS EXTERIORES ALTAS (HASTA 20 PISOS), INCLUYE EQUIPOS Y MEDIDAS ESPECIALES DE SEGURIDAD POR PARTE DE LA EMPRESA Y DE LOS TRABAJADORES.";

const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Duraciones de escena y de transición. Total real = suma de escenas - transiciones.
const TRANSITION_FRAMES = 36;
const D_LOGO = 110;
const D_INTRO = 310;
const D_PROMPT = 270;
const D_ANALYSIS = 270;
const D_RESULT = 330;
const D_OUTRO = 135;

// Retraso para que las animaciones internas empiecen cuando la transición ya va a la mitad.
const SCENE_ENTER_DELAY = 14;

const useSceneFrame = (): number => Math.max(0, useCurrentFrame() - SCENE_ENTER_DELAY);

export const APU_IA_TOTAL_FRAMES =
  D_LOGO + D_INTRO + D_PROMPT + D_ANALYSIS + D_RESULT + D_OUTRO - 5 * TRANSITION_FRAMES;

const reveal = (frame: number, start: number, duration: number, distance = 28) => ({
  opacity: interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  }),
  transform: `translateY(${interpolate(frame, [start, start + duration], [distance, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  })}px)`,
});

// Cada escena oscura pinta su propio fondo opaco (sin encabezado: el logo solo aparece al inicio y al cierre) para que las transiciones no muestren huecos.
const DarkScene: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: "#020617" }}>
    <BlueprintBackdrop accentColor="#2563eb" secondaryColor="#f59e0b" />
    {children}
  </AbsoluteFill>
);

const LogoScene: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: "#ffffff",
      backgroundImage:
        "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
      backgroundSize: "72px 72px",
    }}
  >
    <CenterOutLogoReveal />
  </AbsoluteFill>
);

const IntroScene: React.FC = () => {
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
            ...reveal(frame, 4, 18),
            border: "1px solid rgba(251,191,36,0.45)",
            background: "rgba(251,191,36,0.12)",
            color: AMBER,
            borderRadius: 999,
            padding: "10px 22px",
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 2,
            marginBottom: 28,
          }}
        >
          GENERACIÓN DE APU CON IA
        </div>
        <div
          style={{
            ...reveal(frame, 10, 24, 38),
            fontFamily: DISPLAY_FONT,
            fontSize: 99,
            lineHeight: 0.93,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#fff",
            maxWidth: 930,
          }}
        >
          Describe la partida.
          <br />
          <span style={{ color: BLUE }}>Nuestra IA entrenada arma el APU.</span>
        </div>
        <div
          style={{
            ...reveal(frame, 34, 20),
            marginTop: 28,
            color: "#94a3b8",
            fontSize: 31,
            lineHeight: 1.35,
            maxWidth: 800,
          }}
        >
          Modelo de IA entrenado en ingeniería civil y normativa COVENIN,
          <br />
          apoyado en la base maestra de 16.859 partidas.
        </div>
        <div
          style={{
            ...reveal(frame, 52, 18),
            display: "flex",
            gap: 20,
            marginTop: 52,
            color: "#cbd5e1",
            fontSize: 20,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Sparkles size={22} color={AMBER} /> Parte de partidas reales
          </span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <ShieldCheck size={22} color={GREEN} /> Considera la seguridad
          </span>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const PromptScene: React.FC = () => {
  const frame = useSceneFrame();
  const typeProgress = interpolate(frame, [18, 150], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const visibleText = TEXT.slice(0, Math.floor(typeProgress * TEXT.length));
  const buttonIn = interpolate(frame, [152, 172], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const press = interpolate(frame, [190, 196, 206], [1, 0.96, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chars = visibleText.length;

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
        <div style={{ ...reveal(frame, 0, 18), color: "#fff", fontFamily: DISPLAY_FONT, fontSize: 70, fontWeight: 900, lineHeight: 0.98 }}>
          UNA DESCRIPCIÓN.
          <br />
          <span style={{ color: AMBER }}>UN APU COMPLETO.</span>
        </div>
        <div style={{ ...reveal(frame, 12, 18), color: "#94a3b8", fontSize: 26, marginTop: 15 }}>
          Escribe o pega la actividad. La IA interpreta el contexto técnico.
        </div>

        <div
          style={{
            ...reveal(frame, 22, 20, 36),
            marginTop: 38,
            borderRadius: 26,
            background: "#f8fafc",
            boxShadow: "0 25px 80px rgba(0,0,0,0.4)",
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.16)",
          }}
        >
          <div style={{ height: 72, background: "#fff", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", padding: "0 28px", gap: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 12, background: "#eff6ff", color: BLUE, display: "grid", placeItems: "center" }}>
              <Wand2 size={21} />
            </div>
            <span style={{ color: "#0f172a", fontWeight: 800, fontSize: 22 }}>Generador de APU con IA</span>
            <span style={{ marginLeft: "auto", fontSize: 14, color: "#64748b", border: "1px solid #e2e8f0", borderRadius: 999, padding: "5px 10px" }}>PARTIDA NUEVA</span>
          </div>
          <div style={{ padding: "25px 28px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}>
              <span style={{ fontSize: 14, letterSpacing: 1.4, color: "#64748b", fontWeight: 800 }}>DESCRIPCIÓN DE LA ACTIVIDAD</span>
              <span style={{ display: "flex", alignItems: "center", gap: 5, color: "#047857", background: "#ecfdf5", borderRadius: 99, padding: "4px 9px", fontSize: 12, fontWeight: 700 }}>
                <ClipboardPaste size={13} /> Pegado
              </span>
            </div>
            <div
              style={{
                minHeight: 365,
                border: "2px solid #bfdbfe",
                borderRadius: 16,
                padding: "20px 22px",
                background: "#fff",
                color: "#0f172a",
                fontFamily: BODY_FONT,
                fontSize: 29,
                lineHeight: 1.42,
                letterSpacing: 0.1,
              }}
            >
              {visibleText}
              <span
                style={{
                  display: "inline-block",
                  width: 2,
                  height: 30,
                  marginLeft: 2,
                  verticalAlign: "text-bottom",
                  background: chars === TEXT.length ? "transparent" : BLUE,
                }}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 20 }}>
              <div style={{ color: "#64748b", fontSize: 16 }}>
                <span style={{ color: "#0f172a", fontWeight: 800 }}>{chars}</span> / {TEXT.length} caracteres · unidad: m²
              </div>
              <div
                style={{
                  opacity: buttonIn,
                  transform: `scale(${press})`,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  background: "linear-gradient(90deg, #2563eb, #4f46e5)",
                  color: "#fff",
                  borderRadius: 14,
                  padding: "17px 25px",
                  fontSize: 20,
                  fontWeight: 800,
                  boxShadow: "0 12px 30px rgba(37,99,235,0.35)",
                }}
              >
                <Sparkles size={20} /> Generar APU con IA <ArrowRight size={20} />
              </div>
            </div>
          </div>
        </div>

        <div style={{ ...reveal(frame, 160, 16), display: "flex", justifyContent: "center", gap: 28, marginTop: 30, color: "#94a3b8", fontSize: 17 }}>
          <span style={{ display: "flex", gap: 7, alignItems: "center" }}>
            <Check size={17} color={GREEN} /> Partida fuera de catálogo
          </span>
          <span style={{ display: "flex", gap: 7, alignItems: "center" }}>
            <Check size={17} color={GREEN} /> Con medidas de seguridad
          </span>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const steps = [
  ["01", "Busca la partida base más cercana", "B10009 · pintura de esmalte en rejas · m²"],
  ["02", "Adapta equipos a la altura", "Andamio colgante motorizado y línea de vida"],
  ["03", "Ajusta la cuadrilla (COVENIN)", "2 pintores · 2 ayudantes · 1 caporal"],
  ["04", "Toma precios de la base maestra", "Insumos históricos; referenciales marcados"],
];

const AnalysisScene: React.FC = () => {
  const frame = useSceneFrame();
  const progress = interpolate(frame, [10, 100], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const currentStep = Math.min(steps.length - 1, Math.floor(progress * steps.length));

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
        <div style={{ ...reveal(frame, 0, 18), display: "flex", alignItems: "center", gap: 20, marginBottom: 20 }}>
          <div style={{ width: 74, height: 74, borderRadius: 22, background: "rgba(37,99,235,0.22)", border: "1px solid rgba(96,165,250,0.5)", display: "grid", placeItems: "center" }}>
            <Cpu size={36} color="#60a5fa" />
          </div>
          <div>
            <div style={{ color: "#93c5fd", fontSize: 17, fontWeight: 800, letterSpacing: 1.6 }}>MODELO DE IA ENTRENADO</div>
            <div style={{ color: "#fff", fontFamily: DISPLAY_FONT, fontSize: 60, fontWeight: 900, lineHeight: 1 }}>RAZONANDO TU APU</div>
          </div>
        </div>
        <div style={{ ...reveal(frame, 8, 18), color: "#94a3b8", fontSize: 24, marginBottom: 30 }}>
          Parte de partidas reales de la base maestra; no inventa desde cero.
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {steps.map(([n, title, detail], index) => {
            const active = index <= currentStep;
            const done = index < currentStep || progress >= 1;
            return (
              <div
                key={n}
                style={{
                  ...reveal(frame, 14 + index * 6, 16, 22),
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  padding: "20px 22px",
                  borderRadius: 18,
                  background: active ? "rgba(15,23,42,0.92)" : "rgba(15,23,42,0.55)",
                  border: `1px solid ${active ? "rgba(96,165,250,0.55)" : "rgba(148,163,184,0.13)"}`,
                }}
              >
                <div style={{ width: 46, height: 46, borderRadius: 14, background: done ? "rgba(52,211,153,0.18)" : "rgba(37,99,235,0.2)", color: done ? GREEN : "#93c5fd", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 15 }}>
                  {done ? <Check size={21} /> : n}
                </div>
                <div style={{ flex: 1, opacity: active ? 1 : 0.5 }}>
                  <div style={{ color: "#f8fafc", fontSize: 24, fontWeight: 800 }}>{title}</div>
                  <div style={{ color: "#94a3b8", fontSize: 18, marginTop: 3 }}>{detail}</div>
                </div>
                {index === currentStep && progress < 1 && <span style={{ color: BLUE, fontSize: 20, fontWeight: 800 }}>···</span>}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 26 }}>
          <div style={{ display: "flex", justifyContent: "space-between", color: "#94a3b8", fontSize: 16, marginBottom: 8 }}>
            <span>Procesando APU</span>
            <span>{Math.round(progress * 100)}%</span>
          </div>
          <div style={{ height: 10, background: "rgba(148,163,184,0.18)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress * 100}%`, background: "linear-gradient(90deg,#2563eb,#34d399)", borderRadius: 99 }} />
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

// ---------- Resultado: réplica fiel del editor de APU de la plataforma ----------
// Datos reales del APU E462SC001 guardado en la base personalizada.
// Cálculo (apuCalculations.js) con FCAS 777 %, administración 15 %, utilidad 10 %, rendimiento 15 m²/día.

type Row = readonly string[];

const MAT_ROWS: Row[] = [
  ["HER057", "PLIEGO DE LIJA PARA METALES", "jgo", "0,20", "5", "11,20", "2,35"],
  ["PIN034", "PINTURA DE ESMALTE TIPO A #", "gln", "0,063", "5", "48,00", "3,18"],
  ["PIN190", "SOLVENTE PARA ESMALTE", "gln", "0,005", "5", "8,50", "0,04"],
];

const EQ_ROWS: Row[] = [
  ["PIN007", "EQUIPO P/PINTAR: BROCHA RODILLO Y EXTENS", "2,00", "1,000", "15,00", "30,00"],
  ["EQ-IA-001", "ANDAMIO COLGANTE MOTORIZADO 500 KG", "1,00", "0,008", "120,00", "0,96"],
  ["EQ-IA-002", "LÍNEA DE VIDA CON ARNÉS Y ANCLAJES", "1,00", "0,010", "300,00", "3,00"],
  ["ESP012", "HERRAMIENTAS MENORES", "1,00", "0,020", "86,33", "1,73"],
];

const LAB_ROWS: Row[] = [
  ["19-221", "PINTOR DE 1RA -N5", "2,00", "3,00", "6,00"],
  ["1-1.2", "AYUDANTE - TABULADOR CONSTRUCCION -N2", "2,00", "2,44", "4,88"],
  ["24-222", "CAPORAL", "1,00", "3,18", "3,18"],
];

const UNIT_PRICE = 21.81;

const fmt = (value: number): string =>
  value.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SectionBar: React.FC<{ readonly title: string; readonly color: string; readonly opacity: number }> = ({
  title,
  color,
  opacity,
}) => (
  <div
    style={{
      opacity,
      background: "#f1f5f9",
      borderTop: "1px solid #cbd5e1",
      borderBottom: "1px solid #cbd5e1",
      padding: "10px 20px",
      display: "flex",
      alignItems: "center",
      gap: 10,
      color,
      fontSize: 17,
      fontWeight: 900,
      letterSpacing: 1,
    }}
  >
    <span style={{ width: 10, height: 10, borderRadius: 3, background: color }} />
    {title}
  </div>
);

const GridRow: React.FC<{
  readonly cols: string;
  readonly cells: readonly string[];
  readonly opacity: number;
  readonly head?: boolean;
  readonly bold?: boolean;
  readonly tint?: string;
}> = ({ cols, cells, opacity, head = false, bold = false, tint }) => (
  <div
    style={{
      opacity,
      display: "grid",
      gridTemplateColumns: cols,
      columnGap: 10,
      padding: head ? "7px 20px" : "9px 20px",
      borderBottom: "1px solid #e2e8f0",
      background: tint ?? (head ? "#f8fafc" : "#fff"),
      color: head ? "#64748b" : "#334155",
      fontSize: head ? 12 : 15,
      fontWeight: head || bold ? 800 : 600,
      alignItems: "center",
    }}
  >
    {cells.map((cell, i) => (
      <span
        key={`${cell}-${i}`}
        style={{
          textAlign: i >= 2 || (bold && i > 0) ? "right" : "left",
          fontFamily: !head && i === 0 ? "monospace" : undefined,
          overflow: "hidden",
          whiteSpace: "nowrap",
          textOverflow: "ellipsis",
        }}
      >
        {cell}
      </span>
    ))}
  </div>
);

const SubtotalLine: React.FC<{ readonly label: string; readonly value: string; readonly opacity: number; readonly strong?: boolean }> = ({
  label,
  value,
  opacity,
  strong = false,
}) => (
  <div
    style={{
      opacity,
      display: "flex",
      justifyContent: "space-between",
      padding: "8px 20px",
      background: strong ? "#fffbeb" : "#f8fafc",
      borderBottom: "1px solid #e2e8f0",
      color: strong ? "#92400e" : "#475569",
      fontSize: 15,
      fontWeight: strong ? 900 : 700,
    }}
  >
    <span>{label}</span>
    <span>{value}</span>
  </div>
);

const ResultScene: React.FC = () => {
  const frame = useSceneFrame();
  const at = (start: number, dur = 14): number =>
    interpolate(frame, [start, start + dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: ease,
    });

  const matCols = "86px 1fr 46px 62px 44px 70px 72px";
  const eqCols = "92px 1fr 56px 64px 70px 78px";
  const labCols = "72px 1fr 56px 64px 78px";

  const pu = UNIT_PRICE * interpolate(frame, [160, 200], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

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
        <div style={{ ...reveal(frame, 0, 18), display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <div style={{ width: 54, height: 54, borderRadius: 16, background: "rgba(52,211,153,0.16)", color: GREEN, display: "grid", placeItems: "center" }}>
            <Check size={31} />
          </div>
          <div>
            <div style={{ color: GREEN, fontSize: 16, fontWeight: 800, letterSpacing: 1.4 }}>APU GENERADO CON IA · BORRADOR TÉCNICO</div>
            <div style={{ color: "#fff", fontFamily: DISPLAY_FONT, fontSize: 53, fontWeight: 900, lineHeight: 1 }}>LISTO PARA REVISAR</div>
          </div>
        </div>

        <div style={{ ...reveal(frame, 6, 20, 30), borderRadius: 20, background: "#fff", overflow: "hidden", boxShadow: "0 24px 70px rgba(0,0,0,0.4)" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 7 }}>
              <span style={{ background: "#eff6ff", color: BLUE, borderRadius: 8, padding: "5px 9px", fontSize: 15, fontWeight: 900, fontFamily: "monospace" }}>E462SC001</span>
              <span style={{ background: "#ecfdf5", color: "#047857", borderRadius: 99, padding: "4px 10px", fontSize: 12, fontWeight: 800 }}>GENERADO CON IA</span>
              <span style={{ marginLeft: "auto", color: "#64748b", fontSize: 14, fontWeight: 700 }}>m² · rend. 15 m²/día</span>
            </div>
            <div style={{ color: "#0f172a", fontSize: 18, fontWeight: 800, lineHeight: 1.3 }}>
              Pintura de esmalte en rejas metálicas de fachadas exteriores altas (hasta 20 pisos)
            </div>
          </div>

          <SectionBar title="MATERIALES" color="#b45309" opacity={at(20)} />
          <GridRow cols={matCols} head opacity={at(22)} cells={["Ref.", "Descripción", "Und.", "Cant.", "Desp.%", "Precio", "Total"]} />
          {MAT_ROWS.map((row, i) => (
            <GridRow key={row[0]} cols={matCols} cells={row} opacity={at(28 + i * 7)} />
          ))}
          <SubtotalLine label="Subtotal materiales" value={`$ ${fmt(5.57)}`} opacity={at(52)} strong />

          <SectionBar title="EQUIPOS" color="#4338ca" opacity={at(58)} />
          <GridRow cols={eqCols} head opacity={at(60)} cells={["Ref.", "Descripción", "Cant.", "Deprec.", "Precio", "Total día"]} />
          {EQ_ROWS.map((row, i) => (
            <GridRow key={row[0]} cols={eqCols} cells={row} opacity={at(66 + i * 7)} />
          ))}
          <SubtotalLine label="Total día 35,69 ÷ rendimiento 15" value={`$ ${fmt(2.38)}`} opacity={at(96)} strong />

          <SectionBar title="MANO DE OBRA" color="#047857" opacity={at(102)} />
          <GridRow cols={labCols} head opacity={at(104)} cells={["Ref.", "Descripción", "Cant.", "Jornal", "Total"]} />
          {LAB_ROWS.map((row, i) => (
            <GridRow key={row[0]} cols={labCols} cells={row} opacity={at(110 + i * 7)} />
          ))}
          <SubtotalLine label="Jornal 14,06 + bono 16,10 + FCAS 777 % 109,25" value="$ 139,41 / día" opacity={at(134)} />
          <SubtotalLine label="Total día 139,41 ÷ rendimiento 15" value={`$ ${fmt(9.29)}`} opacity={at(142)} strong />

          <SubtotalLine label="Subtotal (materiales + equipos + mano de obra)" value={`$ ${fmt(17.24)}`} opacity={at(152)} />
          <SubtotalLine label="Administración 15 %" value={`$ ${fmt(2.59)}`} opacity={at(158)} />
          <SubtotalLine label="Utilidad 10 %" value={`$ ${fmt(1.98)}`} opacity={at(164)} />

          <div style={{ opacity: at(168), display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", background: "#ecfdf5" }}>
            <span style={{ color: "#047857", fontSize: 17, fontWeight: 900 }}>PRECIO UNITARIO · m²</span>
            <span style={{ color: "#047857", fontFamily: DISPLAY_FONT, fontSize: 56, fontWeight: 900 }}>$ {fmt(pu)}</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
          {[["Partida base", "B10009"], ["Equipos añadidos", "Andamio + línea de vida"], ["Precios", "Base maestra"]].map(([label, value], i) => (
            <div key={label} style={{ flex: 1, ...reveal(frame, 175 + i * 6, 14), borderRadius: 14, border: "1px solid rgba(96,165,250,0.25)", background: "rgba(15,23,42,0.78)", padding: "12px 14px" }}>
              <div style={{ color: "#93c5fd", fontSize: 12, fontWeight: 800, letterSpacing: 0.7 }}>{label.toUpperCase()}</div>
              <div style={{ color: "#f8fafc", fontSize: 16, fontWeight: 700, marginTop: 3 }}>{value}</div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const transitionTiming = springTiming({
  config: { damping: 200 },
  durationInFrames: TRANSITION_FRAMES,
  durationRestThreshold: 0.001,
});

export const ApuIaVideo: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
          <LogoScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transitionTiming} />

        <TransitionSeries.Sequence durationInFrames={D_INTRO} name="Mensaje IA entrenada">
          <IntroScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={transitionTiming} />

        <TransitionSeries.Sequence durationInFrames={D_PROMPT} name="Descripción libre">
          <PromptScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={transitionTiming} />

        <TransitionSeries.Sequence durationInFrames={D_ANALYSIS} name="Generación IA">
          <AnalysisScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={transitionTiming} />

        <TransitionSeries.Sequence durationInFrames={D_RESULT} name="APU generado">
          <ResultScene />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transitionTiming} />

        <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
          <SceneV2Outro
            name="Cierre Kostos360"
            ctaLabel="PRUÉBALO GRATIS HOY"
            domainText="kostos360.com"
            footnote="16.859 partidas + IA entrenada"
            style={{ backgroundColor: "#ffffff" }}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <Sequence name="Música de fondo" durationInFrames={durationInFrames}>
        <Audio
          src={staticFile("bg-music.wav")}
          loop
          volume={(f) =>
            interpolate(
              f,
              [0, 15, durationInFrames - 30, durationInFrames],
              [0, 0.22, 0.22, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            )
          }
        />
      </Sequence>

      <Sequence name="Narración 01 Logo" from={15} durationInFrames={65}>
        <Audio src={staticFile("audio/narration/01_logo.mp3")} volume={1.0} />
      </Sequence>
      <Sequence name="Narración 02 Intro" from={92} durationInFrames={285}>
        <Audio src={staticFile("audio/narration/02_intro.mp3")} volume={1.0} />
      </Sequence>
      <Sequence name="Narración 03 Descripción" from={368} durationInFrames={225}>
        <Audio src={staticFile("audio/narration/03_prompt.mp3")} volume={1.0} />
      </Sequence>
      <Sequence name="Narración 04 Análisis" from={600} durationInFrames={248}>
        <Audio src={staticFile("audio/narration/04_analysis.mp3")} volume={1.0} />
      </Sequence>
      <Sequence name="Narración 05 Resultado" from={836} durationInFrames={238}>
        <Audio src={staticFile("audio/narration/05_result.mp3")} volume={1.0} />
      </Sequence>
      <Sequence name="Narración 06 Cierre" from={1125} durationInFrames={110}>
        <Audio src={staticFile("audio/narration/06_outro.mp3")} volume={1.0} />
      </Sequence>

      <Sequence name="Chime IA entrenada" from={110} durationInFrames={18}>
        <Audio src={staticFile("sfx-chime.wav")} volume={0.32} />
      </Sequence>
      <Sequence name="Chime clic Generar" from={552} durationInFrames={18}>
        <Audio src={staticFile("sfx-chime.wav")} volume={0.35} />
      </Sequence>
      <Sequence name="Chime Precio Unitario" from={1015} durationInFrames={18}>
        <Audio src={staticFile("sfx-chime.wav")} volume={0.38} />
      </Sequence>
      <Sequence name="Chime CTA" from={1134} durationInFrames={18}>
        <Audio src={staticFile("sfx-chime.wav")} volume={0.38} />
      </Sequence>
    </AbsoluteFill>
  );
};
