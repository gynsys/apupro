import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Check,
  Cloud,
  Database,
  Edit2,
  Filter,
  Globe,
  Layers,
  Package,
  Search,
  Sparkles,
  Trash2,
  Users,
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

const D_LOGO = 115;
const D_CONSULTA = 505;
const D_GRATIS = 300;
const D_OUTRO = 155;

export const ACCESO_ONLINE_GRATIS_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_CONSULTA,
  D_GRATIS,
  D_OUTRO,
]);

const SceneHeader: React.FC<{
  readonly badge: string;
  readonly badgeColor: string;
  readonly badgeBg: string;
  readonly badgeBorder: string;
  readonly titleLine1: string;
  readonly titleLine2: string;
  readonly titleColor2: string;
}> = ({
  badge,
  badgeColor,
  badgeBg,
  badgeBorder,
  titleLine1,
  titleLine2,
  titleColor2,
}) => {
  const frame = useSceneFrame();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      <div
        style={{
          ...reveal(frame, 0, 16),
          border: `1px solid ${badgeBorder}`,
          background: badgeBg,
          color: badgeColor,
          borderRadius: 999,
          padding: "10px 24px",
          fontSize: 19,
          fontWeight: 800,
          letterSpacing: 1.8,
        }}
      >
        {badge}
      </div>
      <div
        style={{
          ...reveal(frame, 6, 18, 26),
          fontFamily: DISPLAY_FONT,
          fontSize: 74,
          lineHeight: 0.96,
          fontWeight: 900,
          textTransform: "uppercase",
          color: "#ffffff",
          maxWidth: 920,
        }}
      >
        {titleLine1}
        <br />
        <span style={{ color: titleColor2 }}>{titleLine2}</span>
      </div>
    </div>
  );
};

const REAL_PARTIDAS = [
  { code: "E311.110.110", desc: "Concreto f'c 210 kg/cm² en losas, acabado corriente.", unit: "m³" },
  { code: "E411.110.110", desc: "Friso en paredes interiores con mortero de cemento liso.", unit: "m²" },
  { code: "E351.110.210", desc: "Suministro, transporte y colocación de acero de refuerzo.", unit: "kgf" },
  { code: "E611.110.010", desc: "Pintura de caucho interior, dos manos en paredes.", unit: "m²" },
  { code: "E313.110.110", desc: "Concreto f'c 250 kg/cm² en fundaciones y pedestales.", unit: "m³" },
  { code: "E412.210.020", desc: "Revestimiento cerámico en paredes interiores.", unit: "m²" },
];

const FILTERED_PARTIDAS = [
  { code: "E311.110.110", desc: "Concreto f'c 210 kg/cm² en losas", unit: "m³" },
  { code: "E321.210.110", desc: "Concreto f'c 210 kg/cm² en columnas", unit: "m³" },
  { code: "E312.110.110", desc: "Concreto f'c 210 kg/cm² en vigas", unit: "m³" },
  { code: "E313.210.110", desc: "Concreto f'c 210 kg/cm² en muros de contención", unit: "m³" },
  { code: "E314.210.110", desc: "Concreto f'c 210 kg/cm² en losas de fundación", unit: "m³" },
];

const APU_SECTIONS = [
  {
    icon: Package,
    iconColor: "#ea580c",
    titleColor: "#9a3412",
    title: "1. MATERIALES ( 3 )",
    footerLabel: "Total Materiales:",
    footerVal: "$42,80",
    rows: [
      { code: "MAT-001", unit: "SACO", desc: "Cemento Portland Gris 42.5 kg", qty: "9,50" },
      { code: "MAT-014", unit: "m³", desc: "Arena Lavada de Río", qty: "0,52" },
      { code: "MAT-021", unit: "m³", desc: "Piedra Picada #1 (19 mm)", qty: "0,78" },
    ],
  },
  {
    icon: Wrench,
    iconColor: "#4f46e5",
    titleColor: "#3730a3",
    title: "2. EQUIPOS ( 3 )",
    footerLabel: "Total Equipos Unitario:",
    footerVal: "$3,45",
    rows: [
      { code: "EQ-102", unit: "DÍA", desc: "Mezcladora de Concreto 1 saco", qty: "1,00" },
      { code: "EQ-118", unit: "DÍA", desc: "Vibrador de Concreto a Gasolina", qty: "1,00" },
      { code: "EQ-005", unit: "% M.O.", desc: "Herramientas Menores", qty: "3,00" },
    ],
  },
  {
    icon: Users,
    iconColor: "#0d9488",
    titleColor: "#115e59",
    title: "3. MANO DE OBRA ( 3 )",
    footerLabel: "Rendimiento · 12,00 m³/día",
    footerVal: "$11,25",
    rows: [
      { code: "MO-001", unit: "JORN", desc: "Maestro de Obra de 1ra", qty: "0,25" },
      { code: "MO-010", unit: "JORN", desc: "Albañil de 1ra", qty: "1,00" },
      { code: "MO-020", unit: "JORN", desc: "Obrero de 1ra", qty: "4,00" },
    ],
  },
];

const ConsultaAppScene: React.FC = () => {
  const frame = useSceneFrame();

  // Fase 1 (0..75): Inicio -> Tap Base de Datos -> abre PartidasTab (75..295)
  const tapHomeScale =
    frame >= 52 && frame <= 72
      ? interpolate(frame, [52, 62, 72], [1, 0.94, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const toPartidas = interpolate(frame, [72, 92], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Fase 2 (160..295): Escritura "concreto 210" + filtro + tap en fila 1 (270..290)
  const queryFull = "concreto 210";
  const typedLen = Math.floor(
    interpolate(frame, [160, 208], [0, queryFull.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const queryText = queryFull.slice(0, typedLen);
  const isFiltered = frame >= 210;
  const tapRowScale =
    frame >= 268 && frame <= 290
      ? interpolate(frame, [268, 278, 290], [1, 0.96, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  // Fase 3 (292..455): Entra APUViewer real + scroleo continuo por Materiales, Equipos y Mano de Obra
  const toApu = interpolate(frame, [292, 312], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scrollY = interpolate(frame, [325, 450], [0, -240], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const thumbTop = interpolate(frame, [325, 450], [10, 440], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rows = isFiltered ? FILTERED_PARTIDAS : REAL_PARTIDAS;

  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "70px 40px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 32,
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <SceneHeader
          badge="ACCESO ONLINE · 24/7"
          badgeColor={AMBER}
          badgeBg="rgba(251,191,36,0.12)"
          badgeBorder="rgba(251,191,36,0.45)"
          titleLine1="TU BASE DE APUs"
          titleLine2="SIEMPRE CONTIGO."
          titleColor2={BLUE}
        />

        {/* Marco móvil amplio (946×1075) para máxima legibilidad */}
        <div
          style={{
            ...reveal(frame, 12, 18, 22),
            width: 946,
            background: "#0f172a",
            borderRadius: 52,
            padding: 14,
            border: "2px solid rgba(148,163,184,0.35)",
            boxShadow: "0 30px 75px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              position: "relative",
              width: 918,
              height: 1047,
              background: "#f0f4fd",
              borderRadius: 38,
              overflow: "hidden",
              textAlign: "left",
            }}
          >
            <div
              style={{
                position: "relative",
                width: 675,
                height: 770,
                transform: "scale(1.36)",
                transformOrigin: "top left",
              }}
            >
            {/* Pantalla 1: Acceso rápido Kostos360 */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                padding: "24px 24px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 18,
                opacity: 1 - toPartidas,
                transform: `translateX(${-50 * toPartidas}px)`,
              }}
            >
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ color: "#0f172a", fontSize: 22, fontWeight: 900 }}>
                  Kostos<span style={{ color: "#F59E0B" }}>360</span>
                </span>
                <span
                  style={{
                    background: "#eff6ff",
                    color: "#1d4ed8",
                    border: "1px solid #bfdbfe",
                    borderRadius: 999,
                    padding: "4px 12px",
                    fontSize: 13,
                    fontWeight: 800,
                  }}
                >
                  Online 24/7
                </span>
              </div>

              <div
                style={{
                  transform: `scale(${tapHomeScale})`,
                  background: "#ffffff",
                  border: "2px solid #3b82f6",
                  borderRadius: 20,
                  padding: "22px 22px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  boxShadow: "0 12px 30px rgba(37,99,235,0.16)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: "rgba(219,234,254,0.9)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Database size={26} color="#2563eb" />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span style={{ color: "#0f172a", fontSize: 21, fontWeight: 800 }}>
                      Base de Datos · Master
                    </span>
                    <span style={{ color: "#64748b", fontSize: 15, fontWeight: 600 }}>
                      16.859 partidas COVENIN disponibles
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    background: "#2563eb",
                    color: "#ffffff",
                    borderRadius: 12,
                    padding: "8px 14px",
                    fontSize: 15,
                    fontWeight: 800,
                  }}
                >
                  Abrir →
                </span>
              </div>
            </div>

            {/* Pantalla 2: PartidasTab + CostbaseSearchBar real */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                padding: "18px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                opacity: toPartidas * (1 - toApu),
                transform: `translateX(${60 * (1 - toPartidas) - 50 * toApu}px)`,
              }}
            >
              <div
                style={{
                  position: "relative",
                  background: "rgba(255,255,255,0.94)",
                  border: "1px solid rgba(148,163,184,0.35)",
                  borderRadius: 18,
                  padding: "14px 16px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", gap: 8 }}>
                  <div
                    style={{
                      width: 148,
                      background: "#ffffff",
                      border: "1.5px solid #cbd5e1",
                      borderRadius: 12,
                      padding: "8px 10px",
                      fontSize: 13,
                      color: "#94a3b8",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Search size={14} color="#94a3b8" /> Cód. COVENIN
                  </div>
                  <div
                    style={{
                      flex: 1,
                      background: "#ffffff",
                      border: queryText ? "1.5px solid #3b82f6" : "1.5px solid #cbd5e1",
                      borderRadius: 12,
                      padding: "8px 12px",
                      fontSize: 14,
                      color: queryText ? "#0f172a" : "#94a3b8",
                      fontWeight: queryText ? 700 : 600,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Search size={14} color={queryText ? "#3b82f6" : "#94a3b8"} />
                    <span>{queryText || "Ej: excavación a maquina..."}</span>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 13,
                    color: "#475569",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                    <Layers size={14} color="#b45309" /> E · Edificaciones
                  </div>
                  <Filter size={14} color="#64748b" />
                </div>

                <div
                  style={{
                    position: "absolute",
                    bottom: -12,
                    left: 18,
                    background: "rgba(15,23,42,0.92)",
                    color: "#ffffff",
                    borderRadius: 999,
                    padding: "3px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: 999, background: "#60a5fa" }} />
                  <span>{isFiltered ? "18" : "16.859"}</span>
                  <span style={{ color: "#cbd5e1", fontWeight: 500 }}>
                    {isFiltered ? "coincidencias" : "Partidas"}
                  </span>
                </div>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid rgba(148,163,184,0.3)",
                  borderRadius: 18,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {rows.map((row, i) => (
                  <div
                    key={row.code}
                    style={{
                      transform: i === 0 ? `scale(${tapRowScale})` : undefined,
                      padding: "13px 16px",
                      borderBottom:
                        i < rows.length - 1 ? "1px solid rgba(148,163,255,0.18)" : "none",
                      borderLeft: i === 0 ? "4px solid #2563eb" : "4px solid transparent",
                      background: i === 0 ? "rgba(239,246,255,0.92)" : "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          padding: 7,
                          borderRadius: 8,
                          background: "rgba(219,234,254,0.8)",
                          color: "#2563eb",
                          flexShrink: 0,
                        }}
                      >
                        <Layers size={15} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            color: "#0f172a",
                            fontSize: 13,
                            fontWeight: 800,
                            fontFamily: "monospace",
                          }}
                        >
                          {row.code}
                        </div>
                        <div style={{ color: "#334155", fontSize: 14, fontWeight: 500 }}>
                          {row.desc}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <span
                        style={{
                          background: "#f1f5f9",
                          color: "#475569",
                          border: "1px solid rgba(148,163,184,0.35)",
                          borderRadius: 999,
                          padding: "3px 10px",
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {row.unit}
                      </span>
                      <BookOpen size={14} color="#94a3b8" />
                      <Edit2 size={14} color="#94a3b8" />
                      <Trash2 size={14} color="#94a3b8" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pantalla 3: APUViewer + ApuEditorUI real con scroleo */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                opacity: toApu,
                transform: `translateX(${60 * (1 - toApu)}px)`,
              }}
            >
              <div
                style={{
                  background: "rgba(249,250,251,0.96)",
                  borderBottom: "1px solid #e2e8f0",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    padding: 7,
                    background: "#ffffff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 10,
                    color: "#334155",
                  }}
                >
                  <ArrowLeft size={16} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 800,
                      color: "#475569",
                    }}
                  >
                    <Calculator size={13} color="#3b82f6" /> ANÁLISIS DE PRECIO UNITARIO
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
                    E311.110.110 · Concreto f&apos;c 210 kg/cm² (m³)
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: "rgba(248,250,252,0.96)",
                  borderBottom: "1px solid #e2e8f0",
                  padding: "9px 16px",
                  display: "flex",
                  gap: 8,
                  flexShrink: 0,
                }}
              >
                {[
                  { label: "Todo", active: true },
                  { label: "📦 Materiales (3)", active: false },
                  { label: "🚜 Equipos (3)", active: false },
                  { label: "👷 Mano Obra (3)", active: false },
                ].map((t) => (
                  <div
                    key={t.label}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                      background: t.active ? "#2563eb" : "#ffffff",
                      color: t.active ? "#ffffff" : "#334155",
                      border: t.active ? "none" : "1px solid #cbd5e1",
                    }}
                  >
                    {t.label}
                  </div>
                ))}
              </div>

              <div style={{ position: "relative", flex: 1, overflow: "hidden", padding: "14px 16px" }}>
                <div
                  style={{
                    transform: `translateY(${scrollY}px)`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  {APU_SECTIONS.map((sec) => {
                    const Icon = sec.icon;
                    return (
                      <div
                        key={sec.title}
                        style={{
                          background: "#ffffff",
                          border: "1px solid #94a3b8",
                          borderRadius: 10,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            background: "#f1f5f9",
                            borderBottom: "1px solid #94a3b8",
                            padding: "8px 14px",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <Icon size={16} color={sec.iconColor} />
                          <span style={{ color: sec.titleColor, fontSize: 14, fontWeight: 800 }}>
                            {sec.title}
                          </span>
                        </div>
                        {sec.rows.map((r, idx) => (
                          <div
                            key={r.code}
                            style={{
                              padding: "9px 14px",
                              borderTop: idx > 0 ? "1px solid #e2e8f0" : "none",
                              display: "flex",
                              flexDirection: "column",
                              gap: 3,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span
                                style={{
                                  fontFamily: "monospace",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: "#64748b",
                                  background: "#f1f5f9",
                                  border: "1px solid #e2e8f0",
                                  borderRadius: 5,
                                  padding: "1px 6px",
                                }}
                              >
                                {r.code}
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: "#1d4ed8",
                                  background: "#eff6ff",
                                  border: "1px solid #bfdbfe",
                                  borderRadius: 5,
                                  padding: "1px 6px",
                                }}
                              >
                                {r.unit}
                              </span>
                              <span
                                style={{
                                  marginLeft: "auto",
                                  fontSize: 13,
                                  fontWeight: 800,
                                  color: "#0f172a",
                                }}
                              >
                                Cant: {r.qty}
                              </span>
                            </div>
                            <span style={{ color: "#1e293b", fontSize: 14, fontWeight: 600 }}>
                              {r.desc}
                            </span>
                          </div>
                        ))}
                        <div
                          style={{
                            background: "#f8fafc",
                            borderTop: "1px solid #cbd5e1",
                            padding: "7px 14px",
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 12,
                            fontWeight: 800,
                          }}
                        >
                          <span style={{ color: "#475569", textTransform: "uppercase" }}>
                            {sec.footerLabel}
                          </span>
                          <span style={{ color: "#0f172a", fontSize: 14 }}>{sec.footerVal}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  style={{
                    position: "absolute",
                    right: 6,
                    top: 0,
                    bottom: 0,
                    width: 5,
                    background: "rgba(148,163,184,0.18)",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: thumbTop,
                      left: 0,
                      right: 0,
                      height: 85,
                      borderRadius: 999,
                      background: "#2563eb",
                    }}
                  />
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const GratisScene: React.FC = () => {
  const frame = useSceneFrame();
  const perks = [
    {
      icon: Cloud,
      title: "Sin descargas ni archivos pesados",
      desc: "Todo funciona directo desde tu navegador.",
      delay: 22,
    },
    {
      icon: Globe,
      title: "Acceso online 24/7",
      desc: "Consulta las 16.859 partidas desde móvil o PC.",
      delay: 88,
    },
    {
      icon: Sparkles,
      title: "Consulta totalmente GRATIS",
      desc: "Base completa y estructuras de APUs sin costo.",
      delay: 154,
    },
  ];

  return (
    <DarkScene accentColor="#34d399" secondaryColor="#3b82f6">
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 44,
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <SceneHeader
          badge="SIN COSTO · ACCESO INMEDIATO"
          badgeColor={GREEN}
          badgeBg="rgba(52,211,153,0.12)"
          badgeBorder="rgba(52,211,153,0.45)"
          titleLine1="CONSULTA TODA"
          titleLine2="LA BASE GRATIS."
          titleColor2={GREEN}
        />

        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 28 }}>
          {perks.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                style={{
                  ...reveal(frame, p.delay, 18, 20),
                  background: "rgba(15,23,42,0.86)",
                  border: "1.5px solid rgba(52,211,153,0.34)",
                  borderRadius: 24,
                  padding: "24px 28px",
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 16,
                    background: "rgba(52,211,153,0.16)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Check size={30} color={GREEN} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                  <span style={{ color: "#ffffff", fontSize: 26, fontWeight: 800 }}>
                    {p.title}
                  </span>
                  <span style={{ color: "#cbd5e1", fontSize: 20, lineHeight: 1.35 }}>
                    {p.desc}
                  </span>
                </div>
                <Icon size={26} color={AMBER} style={{ flexShrink: 0 }} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

export const AccesoOnlineGratisVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#020617" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Entrada">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_CONSULTA} name="Consulta y APU">
        <ConsultaAppScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_GRATIS} name="Consulta Gratis">
        <GratisScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Logo Salida CTA">
        <ReelOutro
          ctaLabel="REGÍSTRATE GRATIS"
          domainText="kostos360.com"
          footnote="16.859 partidas · Acceso online 24/7"
        />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 00 Intro", src: "audio/narration-online/00_intro.mp3", from: 18, durationInFrames: 67 },
        { name: "Narración 01 Consulta", src: "audio/narration-online/01_consulta.mp3", from: 95, durationInFrames: 451 },
        { name: "Narración 02 Gratis", src: "audio/narration-online/02_gratis.mp3", from: 566, durationInFrames: 246 },
        { name: "Narración 03 Outro", src: "audio/narration-online/03_outro.mp3", from: 830, durationInFrames: 105 },
      ]}
      chimes={[
        { name: "Chime Abrir BD", src: "sfx-chime.wav", from: 155, durationInFrames: 18, volume: 0.28 },
        { name: "Chime Abrir APU", src: "sfx-chime.wav", from: 375, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Gratis", src: "sfx-chime.wav", from: 720, durationInFrames: 18, volume: 0.32 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 832, durationInFrames: 18, volume: 0.35 },
      ]}
    />
  </AbsoluteFill>
);
