import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  Check,
  Clock,
  Cloud,
  Database,
  Filter,
  Globe,
  Hammer,
  Layers,
  Package,
  Search,
  Smartphone,
  Sparkles,
  Users,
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
  const cards = [
    {
      icon: X,
      accent: RED,
      bg: "rgba(248,113,113,0.08)",
      border: "rgba(248,113,113,0.28)",
      label: "Antes: archivos locales",
      desc: "Hojas pesadas atrapadas en una sola computadora.",
      delay: 34,
    },
    {
      icon: Cloud,
      accent: BLUE,
      bg: "rgba(59,130,246,0.12)",
      border: "rgba(59,130,246,0.38)",
      label: "Kostos360: 100 % Online 24/7",
      desc: "Consulta desde tu móvil, tablet o PC en cualquier momento.",
      delay: 72,
    },
  ];

  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 48,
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

        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 30 }}>
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                style={{
                  ...reveal(frame, c.delay, 20, 24),
                  background: c.bg,
                  border: `1.5px solid ${c.border}`,
                  borderRadius: 24,
                  padding: "28px 30px",
                  display: "flex",
                  alignItems: "center",
                  gap: 22,
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 18,
                    background: "rgba(15,23,42,0.72)",
                    border: `1px solid ${c.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={30} color={c.accent} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ color: "#ffffff", fontSize: 28, fontWeight: 800 }}>
                    {c.label}
                  </span>
                  <span style={{ color: "#cbd5e1", fontSize: 22, lineHeight: 1.35 }}>
                    {c.desc}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            ...reveal(frame, 108, 18),
            display: "flex",
            alignItems: "center",
            gap: 12,
            color: AMBER,
            fontSize: 23,
            fontWeight: 700,
          }}
        >
          <Clock size={24} /> Disponible las 24 horas, desde donde estés
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const EstructuraScene: React.FC = () => {
  const frame = useSceneFrame();
  const blocks = [
    {
      icon: Package,
      title: "Materiales e Insumos",
      detail: "Cemento Portland, arena lavada, piedra picada, aditivos.",
      color: BLUE,
      delay: 48,
    },
    {
      icon: Hammer,
      title: "Equipos y Herramientas",
      detail: "Mezcladora, vibrador de concreto y herramientas menores.",
      color: AMBER,
      delay: 82,
    },
    {
      icon: Users,
      title: "Mano de Obra y Rendimiento",
      detail: "Cuadrilla completa, rendimiento diario y costos unitarios.",
      color: GREEN,
      delay: 116,
    },
  ];

  return (
    <DarkScene accentColor="#3b82f6" secondaryColor="#34d399">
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
          badge="16.859 PARTIDAS COVENIN"
          badgeColor={GREEN}
          badgeBg="rgba(52,211,153,0.12)"
          badgeBorder="rgba(52,211,153,0.45)"
          titleLine1="ESTRUCTURA REAL"
          titleLine2="DE CADA APU."
          titleColor2={AMBER}
        />

        <div
          style={{
            ...reveal(frame, 26, 20, 22),
            width: "100%",
            background: "rgba(15,23,42,0.88)",
            border: "1.5px solid rgba(59,130,246,0.38)",
            borderRadius: 26,
            padding: "26px 28px",
            textAlign: "left",
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: 16,
              borderBottom: "1px solid rgba(148,163,184,0.2)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Database size={24} color={BLUE} />
              <span style={{ color: "#ffffff", fontSize: 23, fontWeight: 800 }}>
                E311.110.110 · Concreto f&apos;c 210 kg/cm²
              </span>
            </div>
            <span
              style={{
                background: "rgba(59,130,246,0.18)",
                color: BLUE,
                borderRadius: 10,
                padding: "6px 12px",
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              m³
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {blocks.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  style={{
                    ...reveal(frame, b.delay, 18, 18),
                    background: "rgba(30,41,59,0.7)",
                    border: "1px solid rgba(148,163,184,0.18)",
                    borderRadius: 18,
                    padding: "20px 22px",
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
                      background: "rgba(15,23,42,0.8)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={26} color={b.color} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ color: "#ffffff", fontSize: 24, fontWeight: 800 }}>
                      {b.title}
                    </span>
                    <span style={{ color: "#94a3b8", fontSize: 19, lineHeight: 1.3 }}>
                      {b.detail}
                    </span>
                  </div>
                </div>
              );
            })}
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

              {/* Resultados responsive */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 4 }}>
                {items.map((item, idx) => (
                  <div
                    key={item.code}
                    style={{
                      ...reveal(frame, item.delay, 16, 16),
                      background: item.highlight ? "#fffbeb" : "#ffffff",
                      border: item.highlight
                        ? "1.5px solid #f59e0b"
                        : "1px solid #e2e8f0",
                      borderRadius: 16,
                      padding: "14px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      boxShadow: "0 2px 8px rgba(15,23,42,0.05)",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#2563eb", fontSize: 15, fontWeight: 800 }}>
                          {item.code}
                        </span>
                        <span
                          style={{
                            background: "#f1f5f9",
                            color: "#475569",
                            borderRadius: 6,
                            padding: "2px 8px",
                            fontSize: 13,
                            fontWeight: 700,
                          }}
                        >
                          {item.unit}
                        </span>
                      </div>
                      <span style={{ color: "#1e293b", fontSize: 18, fontWeight: 700 }}>
                        {item.name}
                      </span>
                    </div>
                    <div
                      style={{
                        transform: idx === 0 ? `scale(${tapPulse})` : undefined,
                        background: "#F59E0B",
                        color: "#ffffff",
                        borderRadius: 12,
                        padding: "9px 14px",
                        fontSize: 15,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      Ver APU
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
