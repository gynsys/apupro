import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  Check,
  ChevronDown,
  Database,
  Filter,
  Layers,
  Search,
  ShieldCheck,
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
const D_INTRO = 270;
const D_SEARCH = 260;
const D_CHAPTERS = 280;
const D_BENEFITS = 280;
const D_OUTRO = 135;

export const BUSQUEDA_FILTROS_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_INTRO,
  D_SEARCH,
  D_CHAPTERS,
  D_BENEFITS,
  D_OUTRO,
]);

const IntroHookScene: React.FC = () => {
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
            marginBottom: 30,
          }}
        >
          BÚSQUEDA Y FILTROS COVENIN
        </div>

        <div
          style={{
            ...reveal(frame, 8, 22, 36),
            fontFamily: DISPLAY_FONT,
            fontSize: 92,
            lineHeight: 0.94,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#ffffff",
            maxWidth: 920,
          }}
        >
          ENCUENTRA LA PARTIDA EXACTA
          <br />
          <span style={{ color: BLUE }}>EN SEGUNDOS.</span>
        </div>

        <div
          style={{
            ...reveal(frame, 30, 20),
            marginTop: 30,
            color: "#94a3b8",
            fontSize: 32,
            lineHeight: 1.38,
            maxWidth: 820,
          }}
        >
          Navega entre <strong style={{ color: "#f8fafc" }}>16.859 partidas</strong> por
          código COVENIN, por palabra clave o filtrando por capítulos.
        </div>

        <div
          style={{
            ...reveal(frame, 52, 18),
            display: "flex",
            gap: 24,
            marginTop: 52,
            color: "#cbd5e1",
            fontSize: 21,
            fontWeight: 700,
          }}
        >
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Search size={22} color={AMBER} /> Código o descripción
          </span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Filter size={22} color={GREEN} /> Filtros en cascada
          </span>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const QUERY_TEXT = "excavacion zanja";

const SEARCH_RESULTS: readonly [string, string, string, string][] = [
  ["E311110150", "EXCAVACION EN TIERRA A MANO PARA ZANJAS HASTA 1.50 M", "m³", "$ 34,20"],
  ["E311210100", "EXCAVACION EN TIERRA CON EQUIPO RETROEXCAVADOR", "m³", "$ 11,85"],
  ["E317000000", "COMPACTACION DE RELLENOS CON APISONADORES DE PERCUSION", "m³", "$ 43,18"],
];

const SmartSearchScene: React.FC = () => {
  const frame = useSceneFrame();
  const typedChars = Math.floor(
    interpolate(frame, [20, 95], [0, QUERY_TEXT.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const query = QUERY_TEXT.slice(0, typedChars);
  const resultsReady = frame >= 102;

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
            fontSize: 68,
            fontWeight: 900,
            lineHeight: 0.98,
          }}
        >
          BUSCA POR CÓDIGO
          <br />
          <span style={{ color: AMBER }}>O PALABRA CLAVE.</span>
        </div>
        <div style={{ ...reveal(frame, 10, 18), color: "#94a3b8", fontSize: 25, marginTop: 14 }}>
          Resultados instantáneos sin recargar la página.
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 32),
            marginTop: 34,
            borderRadius: 24,
            background: "#f8fafc",
            padding: 26,
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
            <div
              style={{
                width: 220,
                background: "#ffffff",
                border: "2px solid #cbd5e1",
                borderRadius: 14,
                padding: "14px 16px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                color: "#94a3b8",
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              <Search size={18} /> Cód. COVENIN
            </div>
            <div
              style={{
                flex: 1,
                background: "#ffffff",
                border: `2px solid ${BLUE}`,
                borderRadius: 14,
                padding: "14px 18px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                color: "#0f172a",
                fontSize: 21,
                fontWeight: 700,
              }}
            >
              <Search size={20} color={BLUE} />
              <span>{query || "Ej: excavación a maquina..."}</span>
              <span
                style={{
                  width: 2,
                  height: 24,
                  background: typedChars < QUERY_TEXT.length ? BLUE : "transparent",
                }}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
              opacity: resultsReady ? 1 : 0.35,
            }}
          >
            <span
              style={{
                background: "#0f172a",
                color: "#ffffff",
                borderRadius: 999,
                padding: "6px 14px",
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              ● {resultsReady ? "42 Partidas encontradas" : "16.859 Partidas"}
            </span>
            <span style={{ color: "#64748b", fontSize: 14, fontWeight: 700 }}>
              Base Maestra · USD
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {SEARCH_RESULTS.map(([code, desc, unit, price], i) => (
              <div
                key={code}
                style={{
                  ...reveal(frame, 108 + i * 10, 14, 18),
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "16px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    background: "#eff6ff",
                    color: BLUE,
                    fontFamily: "monospace",
                    fontWeight: 900,
                    fontSize: 15,
                    padding: "8px 10px",
                    borderRadius: 10,
                  }}
                >
                  {code}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#0f172a", fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>
                    {desc}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>
                    Unidad: <strong>{unit}</strong>
                  </div>
                </div>
                <div style={{ color: "#047857", fontSize: 20, fontWeight: 900 }}>{price}</div>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const CASCADE_FIELDS: readonly [string, string, number][] = [
  ["TIPO DE OBRA", "E - EDIFICACIONES", 28],
  ["CAPÍTULO", "E3 - ESTRUCTURAS", 54],
  ["SUBCAPÍTULO", "E32 - CONCRETO", 80],
  ["ACTIVIDAD", "Todas las Actividades...", 106],
];

const ChapterFilterScene: React.FC = () => {
  const frame = useSceneFrame();
  const press = interpolate(frame, [148, 154, 164], [1, 0.96, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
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
          FILTROS EN CASCADA
          <br />
          <span style={{ color: GREEN }}>POR CAPÍTULOS COVENIN.</span>
        </div>
        <div style={{ ...reveal(frame, 10, 18), color: "#94a3b8", fontSize: 25, marginTop: 14 }}>
          Explora cada especialidad sin mezclar partidas de otras ramas.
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
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 16,
              borderBottom: "1px solid #e2e8f0",
              marginBottom: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Layers size={22} color={BLUE} />
              <span style={{ color: "#0f172a", fontSize: 21, fontWeight: 900 }}>
                Clasificación COVENIN
              </span>
            </div>
            <span
              style={{
                background: "#dbeafe",
                color: "#1d4ed8",
                borderRadius: 999,
                padding: "5px 12px",
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              E32 - CONCRETO
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {CASCADE_FIELDS.map(([label, value, start]) => (
              <div key={label} style={reveal(frame, start, 16, 16)}>
                <div
                  style={{
                    color: "#64748b",
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: 1,
                    marginBottom: 6,
                  }}
                >
                  {label}
                </div>
                <div
                  style={{
                    background: "#ffffff",
                    border: label === "ACTIVIDAD" ? "1.5px solid #cbd5e1" : `2px solid ${BLUE}`,
                    borderRadius: 12,
                    padding: "14px 14px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    color: label === "ACTIVIDAD" ? "#64748b" : "#0f172a",
                    fontSize: 16,
                    fontWeight: 800,
                  }}
                >
                  <span>{value}</span>
                  <ChevronDown size={18} color="#64748b" />
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              ...reveal(frame, 126, 16),
              marginTop: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ color: "#475569", fontSize: 15, fontWeight: 700 }}>
              Filtro activo: <strong>E32 · 312 partidas</strong>
            </span>
            <div
              style={{
                transform: `scale(${press})`,
                background: "#f59e0b",
                color: "#ffffff",
                borderRadius: 14,
                padding: "14px 24px",
                fontSize: 18,
                fontWeight: 900,
                boxShadow: "0 10px 24px rgba(245,158,11,0.35)",
              }}
            >
              Recoger y ver partidas
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const BENEFITS: readonly [React.ReactNode, string, string][] = [
  [
    <ShieldCheck size={28} color={GREEN} />,
    "Sin ruido entre especialidades",
    "Edificaciones excluye automáticamente redes aéreas (RA) u otras ramas ajenas.",
  ],
  [
    <Database size={28} color="#60a5fa" />,
    "Catálogo unificado de 16.859 partidas",
    "El mismo universo completo disponible en la Base Maestra y bases mensuales.",
  ],
  [
    <Sparkles size={28} color={AMBER} />,
    "Directo al APU que necesitas",
    "Consulta insumos, rendimiento y precio unitario al instante.",
  ],
];

const BenefitsScene: React.FC = () => {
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
            marginBottom: 10,
          }}
        >
          VENTAJAS EN TU FLUJO DE OBRA
        </div>
        <div
          style={{
            ...reveal(frame, 6, 18),
            color: "#ffffff",
            fontFamily: DISPLAY_FONT,
            fontSize: 68,
            fontWeight: 900,
            lineHeight: 0.98,
            marginBottom: 34,
          }}
        >
          MENOS BÚSQUEDA.
          <br />
          <span style={{ color: AMBER }}>MÁS PRECISIÓN.</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {BENEFITS.map(([icon, title, detail], i) => (
            <div
              key={title}
              style={{
                ...reveal(frame, 22 + i * 24, 18, 24),
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "24px 24px",
                borderRadius: 20,
                background: "rgba(15,23,42,0.88)",
                border: "1px solid rgba(96,165,250,0.3)",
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

export const BusquedaFiltrosVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_INTRO} name="Búsqueda inteligente">
        <IntroHookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_SEARCH} name="Código o palabra clave">
        <SmartSearchScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_CHAPTERS} name="Filtros por capítulos">
        <ChapterFilterScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_BENEFITS} name="Ventajas">
        <BenefitsScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
        <ReelOutro footnote="16.859 partidas + filtros COVENIN" />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 01 Logo", src: "audio/narration-search/01_logo.mp3", from: 15, durationInFrames: 65 },
        { name: "Narración 02 Intro", src: "audio/narration-search/02_intro.mp3", from: 94, durationInFrames: 215 },
        { name: "Narración 03 Búsqueda", src: "audio/narration-search/03_search.mp3", from: 328, durationInFrames: 175 },
        { name: "Narración 04 Capítulos", src: "audio/narration-search/04_chapters.mp3", from: 552, durationInFrames: 218 },
        { name: "Narración 05 Ventajas", src: "audio/narration-search/05_benefits.mp3", from: 794, durationInFrames: 215 },
        { name: "Narración 06 Cierre", src: "audio/narration-search/06_outro.mp3", from: 1035, durationInFrames: 108 },
      ]}
      chimes={[
        { name: "Chime Intro", src: "sfx-chime.wav", from: 110, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Resultados", src: "sfx-chime.wav", from: 430, durationInFrames: 18, volume: 0.34 },
        { name: "Chime Filtro", src: "sfx-chime.wav", from: 700, durationInFrames: 18, volume: 0.34 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1044, durationInFrames: 18, volume: 0.38 },
      ]}
    />
  </AbsoluteFill>
);
