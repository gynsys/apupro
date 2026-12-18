import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Check,
  Clock,
  Cloud,
  Database,
  Edit2,
  Filter,
  Globe,
  Layers,
  Package,
  Search,
  Smartphone,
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

const D_LOGO = 130;
const D_HOOK = 395;
const D_ESTRUCTURA = 390;
const D_APPVIEW = 380;
const D_GRATIS = 320;
const D_OUTRO = 175;

export const ACCESO_ONLINE_GRATIS_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_HOOK,
  D_ESTRUCTURA,
  D_APPVIEW,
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
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
      <div
        style={{
          ...reveal(frame, 0, 18),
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
          ...reveal(frame, 8, 20, 30),
          fontFamily: DISPLAY_FONT,
          fontSize: 78,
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

const HookScene: React.FC = () => {
  const frame = useSceneFrame();
  // Tap en tarjeta "Base de Datos" (frames 64..86) -> abre PartidasTab real (90+)
  const tapScale =
    frame >= 64 && frame <= 86
      ? interpolate(frame, [64, 74, 86], [1, 0.94, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const rippleOp =
    frame >= 66 && frame <= 90
      ? interpolate(frame, [66, 74, 90], [0, 0.55, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;
  const rippleScale = interpolate(frame, [66, 90], [0.4, 2.1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const screenSwitch = interpolate(frame, [88, 108], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const realPartidas = [
    { code: "E311.110.110", desc: "Concreto de f'c 210 kg/cm² en losas, acabado corriente.", unit: "m³" },
    { code: "E411.110.110", desc: "Friso en paredes interiores con mortero de cemento, acabado liso.", unit: "m²" },
    { code: "E351.110.210", desc: "Suministro, transporte y colocación de acero de refuerzo.", unit: "kgf" },
    { code: "E611.110.010", desc: "Pintura de caucho interior, dos manos en paredes.", unit: "m²" },
  ];

  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 36,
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

        {/* Teléfono con la UI real de Kostos360 (#f0f4fd) */}
        <div
          style={{
            ...reveal(frame, 20, 20, 24),
            width: 670,
            background: "#0f172a",
            borderRadius: 46,
            padding: 14,
            border: "2px solid rgba(148,163,184,0.32)",
            boxShadow: "0 30px 75px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              position: "relative",
              height: 575,
              background: "#f0f4fd",
              borderRadius: 34,
              overflow: "hidden",
              textAlign: "left",
            }}
          >
            {/* Pantalla 1: Acceso Kostos360 -> botón Base de Datos */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                padding: "24px 24px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 18,
                opacity: 1 - screenSwitch,
                transform: `translateX(${-60 * screenSwitch}px)`,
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

              {/* Botón real de acceso a Base de Datos */}
              <div
                style={{
                  position: "relative",
                  transform: `scale(${tapScale})`,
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

                <div
                  style={{
                    position: "absolute",
                    right: 44,
                    top: "50%",
                    width: 44,
                    height: 44,
                    marginTop: -22,
                    borderRadius: 999,
                    background: "rgba(59,130,246,0.45)",
                    opacity: rippleOp,
                    transform: `scale(${rippleScale})`,
                    pointerEvents: "none",
                  }}
                />
              </div>

              <div
                style={{
                  background: "rgba(255,255,255,0.85)",
                  border: "1px solid #cbd5e1",
                  borderRadius: 16,
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  color: "#475569",
                  fontSize: 16,
                  fontWeight: 600,
                }}
              >
                <Cloud size={19} color="#2563eb" /> Sin descargas ni archivos locales
              </div>
            </div>

            {/* Pantalla 2: PartidasTab real (GlassCard + pill flotante 16.859 Partidas + lista divide-y) */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                padding: "18px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 18,
                opacity: screenSwitch,
                transform: `translateX(${80 * (1 - screenSwitch)}px)`,
              }}
            >
              {/* Barra superior GlassCard con pill flotante real */}
              <div
                style={{
                  position: "relative",
                  background: "rgba(255,255,255,0.92)",
                  border: "1px solid rgba(148,163,184,0.35)",
                  borderRadius: 18,
                  padding: "14px 16px 20px",
                  boxShadow: "0 4px 16px rgba(15,23,42,0.06)",
                }}
              >
                <div style={{ display: "flex", gap: 8 }}>
                  <div
                    style={{
                      width: 148,
                      background: "rgba(255,255,255,0.9)",
                      border: "1.5px solid #cbd5e1",
                      borderRadius: 12,
                      padding: "8px 10px",
                      fontSize: 13,
                      color: "#94a3b8",
                      fontWeight: 600,
                    }}
                  >
                    Cód. COVENIN
                  </div>
                  <div
                    style={{
                      flex: 1,
                      background: "rgba(255,255,255,0.9)",
                      border: "1.5px solid #cbd5e1",
                      borderRadius: 12,
                      padding: "8px 12px",
                      fontSize: 13,
                      color: "#94a3b8",
                      fontWeight: 600,
                    }}
                  >
                    Ej: excavación a maquina...
                  </div>
                </div>

                {/* Pill flotante real de PartidasTab.jsx */}
                <div
                  style={{
                    position: "absolute",
                    bottom: -12,
                    left: 18,
                    background: "rgba(15,23,42,0.92)",
                    color: "#ffffff",
                    border: "1px solid rgba(51,65,85,0.7)",
                    borderRadius: 999,
                    padding: "3px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 999,
                      background: "#60a5fa",
                    }}
                  />
                  <span>16.859</span>
                  <span style={{ color: "#cbd5e1", fontWeight: 500 }}>Partidas</span>
                </div>
              </div>

              {/* Lista real de PartidasTab.jsx */}
              <div
                style={{
                  background: "rgba(255,255,255,0.95)",
                  border: "1px solid rgba(148,163,184,0.3)",
                  borderRadius: 18,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {realPartidas.map((row, i) => (
                  <div
                    key={row.code}
                    style={{
                      ...reveal(frame, 102 + i * 12, 14, 10),
                      padding: "13px 16px",
                      borderBottom:
                        i < realPartidas.length - 1
                          ? "1px solid rgba(148,163,255,0.18)"
                          : "none",
                      borderLeft: i === 0 ? "4px solid #2563eb" : "4px solid transparent",
                      background: i === 0 ? "rgba(239,246,255,0.9)" : "#ffffff",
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
                          background: "rgba(241,245,249,0.95)",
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
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 118, 18),
            display: "flex",
            alignItems: "center",
            gap: 12,
            color: AMBER,
            fontSize: 23,
            fontWeight: 700,
          }}
        >
          <Clock size={24} /> Un toque y accedes a toda la base las 24 horas
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const EstructuraScene: React.FC = () => {
  const frame = useSceneFrame();
  // Scroleo continuo del APU real (ApuEditorUI.jsx) dentro del teléfono
  const scrollY = interpolate(frame, [45, 265], [0, -470], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const thumbTop = interpolate(frame, [45, 265], [12, 330], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const tabs = [
    { label: "Todo", active: true },
    { label: "📦 Materiales (3)", active: false },
    { label: "🚜 Equipos (3)", active: false },
    { label: "👷 Mano Obra (3)", active: false },
  ];

  const sections = [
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

  return (
    <DarkScene accentColor="#3b82f6" secondaryColor="#34d399">
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 36,
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <SceneHeader
          badge="16.859 PARTIDAS COVENIN"
          badgeColor={GREEN}
          badgeBg="rgba(52,211,153,0.12)"
          badgeBorder="rgba(52,211,153,0.45)"
          titleLine1="ESTRUCTURA REAL"
          titleLine2="DE CADA APU."
          titleColor2={AMBER}
        />

        {/* Teléfono con la UI real de APUViewer.jsx + ApuEditorUI.jsx */}
        <div
          style={{
            ...reveal(frame, 20, 20, 22),
            width: 670,
            background: "#0f172a",
            borderRadius: 46,
            padding: 14,
            border: "2px solid rgba(59,130,246,0.38)",
            boxShadow: "0 30px 75px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              position: "relative",
              height: 600,
              background: "#f8fafc",
              borderRadius: 34,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              textAlign: "left",
            }}
          >
            {/* Toolbar real de APUViewer.jsx */}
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

            {/* Pestañas móviles reales de ApuEditorUI.jsx */}
            <div
              style={{
                background: "rgba(248,250,252,0.96)",
                borderBottom: "1px solid #e2e8f0",
                padding: "9px 16px",
                display: "flex",
                gap: 8,
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {tabs.map((t) => (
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

            {/* Contenedor scroleable real con tarjetas 1. MATERIALES, 2. EQUIPOS, 3. MANO DE OBRA */}
            <div style={{ position: "relative", flex: 1, overflow: "hidden", padding: "14px 16px" }}>
              <div
                style={{
                  transform: `translateY(${scrollY}px)`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                {sections.map((sec) => {
                  const Icon = sec.icon;
                  return (
                    <div
                      key={sec.title}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #94a3b8",
                        borderRadius: 10,
                        overflow: "hidden",
                        boxShadow: "0 1px 4px rgba(15,23,42,0.06)",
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
                        <span
                          style={{
                            color: sec.titleColor,
                            fontSize: 14,
                            fontWeight: 800,
                            letterSpacing: 0.4,
                          }}
                        >
                          {sec.title}
                        </span>
                      </div>

                      {sec.rows.map((r, idx) => (
                        <div
                          key={r.code}
                          style={{
                            padding: "10px 14px",
                            borderTop: idx > 0 ? "1px solid #e2e8f0" : "none",
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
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
                          padding: "8px 14px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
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

              {/* Barra lateral de scroll */}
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
                    height: 90,
                    borderRadius: 999,
                    background: "#2563eb",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const TYPED_QUERY = "concreto 210";

const AppViewScene: React.FC = () => {
  const frame = useSceneFrame();
  const typedChars = Math.floor(
    interpolate(frame, [28, 72], [0, TYPED_QUERY.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const queryText = TYPED_QUERY.slice(0, typedChars);
  const showCursor = frame >= 26 && frame < 95 && Math.floor(frame / 10) % 2 === 0;
  const tapPulse = frame >= 165 && frame <= 188
    ? interpolate(frame, [165, 176, 188], [1, 0.94, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  const items = [
    {
      code: "E311.110.110",
      name: "Concreto f'c 210 kg/cm² en losas",
      unit: "m³",
      delay: 82,
      highlight: frame >= 165,
    },
    {
      code: "E321.210.110",
      name: "Concreto f'c 210 kg/cm² en columnas",
      unit: "m³",
      delay: 108,
      highlight: false,
    },
    {
      code: "E312.110.110",
      name: "Concreto f'c 210 kg/cm² en vigas",
      unit: "m³",
      delay: 134,
      highlight: false,
    },
  ];

  return (
    <DarkScene accentColor="#f59e0b" secondaryColor="#3b82f6">
      <AbsoluteFill
        style={{
          padding: "110px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 38,
          fontFamily: BODY_FONT,
          textAlign: "center",
        }}
      >
        <SceneHeader
          badge="INTERFAZ RESPONSIVE TIPO APP"
          badgeColor={AMBER}
          badgeBg="rgba(251,191,36,0.12)"
          badgeBorder="rgba(251,191,36,0.45)"
          titleLine1="BUSCA DESDE"
          titleLine2="TU TELÉFONO."
          titleColor2={BLUE}
        />

        {/* Marco de teléfono responsive con UI real de Kostos360 (#f0f4fd) */}
        <div
          style={{
            ...reveal(frame, 20, 20, 24),
            width: 680,
            background: "#0f172a",
            borderRadius: 46,
            padding: 14,
            border: "2px solid rgba(148,163,184,0.32)",
            boxShadow: "0 30px 75px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              background: "#f0f4fd",
              borderRadius: 34,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              textAlign: "left",
            }}
          >
            {/* Barra superior móvil real */}
            <div
              style={{
                background: "#ffffff",
                borderBottom: "1px solid #e2e8f0",
                padding: "18px 24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 999,
                    background: "#F59E0B",
                  }}
                />
                <span style={{ color: "#1e293b", fontSize: 22, fontWeight: 900 }}>
                  Kostos<span style={{ color: "#F59E0B" }}>360</span>
                </span>
              </div>
              <span
                style={{
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  border: "1px solid #bfdbfe",
                  borderRadius: 999,
                  padding: "6px 14px",
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                Base Maestra · 16.859
              </span>
            </div>

            {/* CostbaseSearchBar móvil real */}
            <div style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 10 }}>
                <div
                  style={{
                    width: 175,
                    background: "rgba(255,255,255,0.92)",
                    border: "1.5px solid #cbd5e1",
                    borderRadius: 14,
                    padding: "12px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "#94a3b8",
                    fontSize: 16,
                    fontWeight: 600,
                  }}
                >
                  <Search size={17} color="#94a3b8" />
                  <span>Cód. COVENIN</span>
                </div>
                <div
                  style={{
                    flex: 1,
                    background: "#ffffff",
                    border: "1.5px solid #60a5fa",
                    borderRadius: 14,
                    padding: "12px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    boxShadow: "0 0 0 3px rgba(59,130,246,0.14)",
                  }}
                >
                  <Search size={17} color="#3b82f6" />
                  <span style={{ color: "#1e293b", fontSize: 17, fontWeight: 700 }}>
                    {queryText || "Ej: excavación..."}
                    {showCursor && <span style={{ color: "#2563eb" }}>|</span>}
                  </span>
                </div>
              </div>

              {/* Toggles Buscar por: Descripción / Materiales */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "2px 4px",
                }}
              >
                <span style={{ color: "#475569", fontSize: 16, fontWeight: 600 }}>
                  Buscar por:
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        width: 34,
                        height: 20,
                        borderRadius: 999,
                        background: "#3b82f6",
                        padding: 2,
                        display: "flex",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div style={{ width: 16, height: 16, borderRadius: 999, background: "#fff" }} />
                    </div>
                    <span style={{ color: "#334155", fontSize: 16, fontWeight: 700 }}>
                      Descripción
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        width: 34,
                        height: 20,
                        borderRadius: 999,
                        background: "#cbd5e1",
                        padding: 2,
                        display: "flex",
                        justifyContent: "flex-start",
                      }}
                    >
                      <div style={{ width: 16, height: 16, borderRadius: 999, background: "#fff" }} />
                    </div>
                    <span style={{ color: "#475569", fontSize: 16, fontWeight: 600 }}>
                      Materiales
                    </span>
                  </div>
                </div>
              </div>

              {/* Acordeón Categorías COVENIN */}
              <div
                style={{
                  background: "rgba(255,255,255,0.8)",
                  border: "1px solid #cbd5e1",
                  borderRadius: 14,
                  padding: "11px 16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Layers size={18} color="#b45309" />
                  <span style={{ color: "#1e293b", fontSize: 16, fontWeight: 800 }}>
                    E · Edificaciones
                  </span>
                </div>
                <Filter size={17} color="#64748b" />
              </div>

              {/* Resultados reales estilo PartidasTab.jsx */}
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid rgba(148,163,184,0.3)",
                  borderRadius: 16,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {items.map((item, idx) => (
                  <div
                    key={item.code}
                    style={{
                      ...reveal(frame, item.delay, 16, 16),
                      transform: idx === 0 && item.highlight ? `scale(${tapPulse})` : undefined,
                      background: item.highlight ? "rgba(239,246,255,0.92)" : "#ffffff",
                      borderLeft: item.highlight
                        ? "4px solid #2563eb"
                        : "4px solid transparent",
                      borderBottom:
                        idx < items.length - 1 ? "1px solid rgba(148,163,255,0.18)" : "none",
                      padding: "13px 15px",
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
                          {item.code}
                        </div>
                        <div style={{ color: "#334155", fontSize: 15, fontWeight: 600 }}>
                          {item.name}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <span
                        style={{
                          background: "rgba(241,245,249,0.95)",
                          color: "#475569",
                          border: "1px solid rgba(148,163,184,0.35)",
                          borderRadius: 999,
                          padding: "3px 10px",
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      >
                        {item.unit}
                      </span>
                      <BookOpen size={14} color="#94a3b8" />
                      <Edit2 size={14} color="#94a3b8" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 152, 18),
            display: "flex",
            alignItems: "center",
            gap: 12,
            color: "#cbd5e1",
            fontSize: 23,
            fontWeight: 600,
          }}
        >
          <Smartphone size={24} color={BLUE} /> Búsqueda y consulta responsive en tiempo real
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const GratisScene: React.FC = () => {
  const frame = useSceneFrame();
  const perks = [
    {
      icon: Globe,
      title: "100 % Online en tu navegador",
      desc: "Sin instalaciones ni archivos pesados que mantener.",
      delay: 34,
    },
    {
      icon: Layers,
      title: "Base completa y estructura de APUs",
      desc: "Consulta las 16.859 partidas COVENIN cuando quieras.",
      delay: 64,
    },
    {
      icon: Sparkles,
      title: "Consulta totalmente GRATIS",
      desc: "Regístrate en segundos y ten tu base siempre a la mano.",
      delay: 94,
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
          gap: 46,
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
  <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Entrada">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_HOOK} name="Acceso Online 24/7">
        <HookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_ESTRUCTURA} name="Estructura APUs">
        <EstructuraScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

      <TransitionSeries.Sequence durationInFrames={D_APPVIEW} name="Vistas Tipo App">
        <AppViewScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={reelTransitionTiming}
      />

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
        { name: "Narración 00 Intro", src: "audio/narration-online/00_intro.mp3", from: 24, durationInFrames: 68 },
        { name: "Narración 01 Hook", src: "audio/narration-online/01_hook.mp3", from: 112, durationInFrames: 338 },
        { name: "Narración 02 Estructura", src: "audio/narration-online/02_estructura.mp3", from: 471, durationInFrames: 333 },
        { name: "Narración 03 AppView", src: "audio/narration-online/03_appview.mp3", from: 825, durationInFrames: 322 },
        { name: "Narración 04 Gratis", src: "audio/narration-online/04_gratis.mp3", from: 1169, durationInFrames: 261 },
        { name: "Narración 05 Outro", src: "audio/narration-online/05_outro.mp3", from: 1453, durationInFrames: 140 },
      ]}
      chimes={[
        { name: "Chime Online 24/7", src: "sfx-chime.wav", from: 185, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Estructura", src: "sfx-chime.wav", from: 540, durationInFrames: 18, volume: 0.3 },
        { name: "Chime AppView", src: "sfx-chime.wav", from: 985, durationInFrames: 18, volume: 0.32 },
        { name: "Chime Gratis", src: "sfx-chime.wav", from: 1265, durationInFrames: 18, volume: 0.32 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1455, durationInFrames: 18, volume: 0.35 },
      ]}
    />
  </AbsoluteFill>
);
