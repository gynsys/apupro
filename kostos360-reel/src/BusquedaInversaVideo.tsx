import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  ArrowRightLeft,
  Check,
  Database,
  Hammer,
  Package,
  Search,
  TrendingUp,
  Users,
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
const D_HOOK = 295;
const D_MATERIAL = 290;
const D_EQUIPMENT = 260;
const D_BENEFITS = 290;
const D_OUTRO = 165;

export const BUSQUEDA_INVERSA_TOTAL_FRAMES = calcReelTotalFrames([
  D_LOGO,
  D_HOOK,
  D_MATERIAL,
  D_EQUIPMENT,
  D_BENEFITS,
  D_OUTRO,
]);

const HookScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 38,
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
            padding: "12px 26px",
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 1.8,
          }}
        >
          BÚSQUEDA INVERSA DE APUs
        </div>

        <div
          style={{
            ...reveal(frame, 8, 22, 34),
            fontFamily: DISPLAY_FONT,
            fontSize: 88,
            lineHeight: 0.96,
            fontWeight: 900,
            textTransform: "uppercase",
            color: "#ffffff",
            maxWidth: 920,
          }}
        >
          DEL INSUMO
          <br />
          <span style={{ color: BLUE }}>A TODAS LAS PARTIDAS.</span>
        </div>

        <div
          style={{
            ...reveal(frame, 30, 20),
            color: "#94a3b8",
            fontSize: 32,
            lineHeight: 1.4,
            maxWidth: 830,
          }}
        >
          ¿Necesitas saber en qué APUs se usa un material o un equipo?{" "}
          <strong style={{ color: "#f8fafc" }}>Kostos360</strong> lo rastrea por ti al instante.
        </div>

        <div
          style={{
            ...reveal(frame, 52, 18),
            display: "flex",
            gap: 24,
            color: "#cbd5e1",
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Package size={24} color={AMBER} /> Por Material
          </span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Hammer size={24} color={GREEN} /> Por Equipo
          </span>
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Users size={24} color="#60a5fa" /> Por Mano de Obra
          </span>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const MAT_QUERY = "cemento portland";
const MAT_MATCHES: readonly [string, string, string][] = [
  ["E322000120", "CONCRETO F'C 250 KG/CM² EN VIGAS Y COLUMNAS", "m³"],
  ["E325000210", "CONCRETO F'C 210 KG/CM² EN LOSAS MACIZAS", "m³"],
  ["E411011010", "FRISO LISO EN PAREDES INTERIORES CON MORTERO", "m²"],
];

const MaterialSearchScene: React.FC = () => {
  const frame = useSceneFrame();
  const typed = Math.floor(
    interpolate(frame, [20, 88], [0, MAT_QUERY.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const query = MAT_QUERY.slice(0, typed);
  const ready = frame >= 95;

  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ marginBottom: 44 }}>
          <div style={{ ...reveal(frame, 0, 18), color: AMBER, fontSize: 19, fontWeight: 900, letterSpacing: 1.6, marginBottom: 12 }}>
            PASO 1 · FILTRA POR INSUMO
          </div>
          <div style={{ ...reveal(frame, 6, 18), color: "#ffffff", fontFamily: DISPLAY_FONT, fontSize: 68, fontWeight: 900, lineHeight: 0.98 }}>
            ESCRIBE UN MATERIAL.
            <br />
            <span style={{ color: AMBER }}>LISTA SUS PARTIDAS.</span>
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 30),
            borderRadius: 24,
            background: "#f8fafc",
            padding: 28,
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
            {[
              ["Materiales", true],
              ["Equipos", false],
              ["Mano de Obra", false],
            ].map(([label, active]) => (
              <div
                key={String(label)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 999,
                  background: active ? BLUE : "#e2e8f0",
                  color: active ? "#ffffff" : "#475569",
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                {label}
              </div>
            ))}
          </div>

          <div
            style={{
              background: "#ffffff",
              border: `2px solid ${BLUE}`,
              borderRadius: 14,
              padding: "16px 18px",
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "#0f172a",
              fontSize: 22,
              fontWeight: 700,
              marginBottom: 18,
            }}
          >
            <Search size={22} color={BLUE} />
            <span>{query || "Buscar dentro de Materiales..."}</span>
            <span style={{ width: 2, height: 24, background: typed < MAT_QUERY.length ? BLUE : "transparent" }} />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, opacity: ready ? 1 : 0.35 }}>
            <span style={{ background: "#0f172a", color: "#ffffff", borderRadius: 999, padding: "6px 14px", fontSize: 14, fontWeight: 800 }}>
              ● {ready ? "Partidas que contienen este material" : "Buscando..."}
            </span>
            <span style={{ color: "#64748b", fontSize: 14, fontWeight: 700 }}>Base Maestra</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {MAT_MATCHES.map(([code, desc, unit], i) => (
              <div
                key={code}
                style={{
                  ...reveal(frame, 100 + i * 12, 14, 18),
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "18px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div style={{ background: "#eff6ff", color: BLUE, fontFamily: "monospace", fontWeight: 900, fontSize: 15, padding: "8px 10px", borderRadius: 10 }}>
                  {code}
                </div>
                <div style={{ flex: 1, color: "#0f172a", fontSize: 17, fontWeight: 800, lineHeight: 1.25 }}>
                  {desc}
                </div>
                <div style={{ color: "#64748b", fontSize: 15, fontWeight: 800 }}>{unit}</div>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const EQ_MATCHES: readonly [string, string][] = [
  ["E311210100", "EXCAVACIÓN EN TIERRA CON EQUIPO RETROEXCAVADOR"],
  ["E313110200", "EXCAVACIÓN PARA ZANJAS DE FUNDACIÓN CON EQUIPO"],
  ["E315000100", "REMOCIÓN Y CARGA DE TIERRA CON MAQUINARIA"],
];

const EquipmentSearchScene: React.FC = () => {
  const frame = useSceneFrame();
  const press = interpolate(frame, [72, 78, 88], [1, 0.96, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ marginBottom: 44 }}>
          <div style={{ ...reveal(frame, 0, 18), color: GREEN, fontSize: 19, fontWeight: 900, letterSpacing: 1.6, marginBottom: 12 }}>
            EQUIPOS, MANO DE OBRA O VISOR DE RECURSOS
          </div>
          <div style={{ ...reveal(frame, 6, 18), color: "#ffffff", fontFamily: DISPLAY_FONT, fontSize: 68, fontWeight: 900, lineHeight: 0.98 }}>
            UN CLIC EN EL RECURSO.
            <br />
            <span style={{ color: GREEN }}>VES DÓNDE INCIDE.</span>
          </div>
        </div>

        <div
          style={{
            ...reveal(frame, 18, 20, 30),
            borderRadius: 24,
            background: "#f8fafc",
            padding: 28,
            boxShadow: "0 25px 75px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 18,
              padding: "20px 22px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              marginBottom: 20,
            }}
          >
            <div>
              <div style={{ color: "#64748b", fontSize: 13, fontWeight: 800, letterSpacing: 1 }}>
                RECURSO · EQUIPO
              </div>
              <div style={{ color: "#0f172a", fontSize: 22, fontWeight: 900, marginTop: 4 }}>
                RETROEXCAVADORA SOBRE NEUMÁTICOS
              </div>
            </div>
            <div
              style={{
                transform: `scale(${press})`,
                background: BLUE,
                color: "#ffffff",
                borderRadius: 12,
                padding: "12px 18px",
                fontSize: 16,
                fontWeight: 900,
                whiteSpace: "nowrap",
              }}
            >
              Ver Partidas
            </div>
          </div>

          <div style={{ color: "#0f172a", fontSize: 17, fontWeight: 900, marginBottom: 14 }}>
            Partidas que utilizan este recurso:
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {EQ_MATCHES.map(([code, desc], i) => (
              <div
                key={code}
                style={{
                  ...reveal(frame, 88 + i * 14, 14, 18),
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "18px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div style={{ background: "#ecfdf5", color: "#047857", fontFamily: "monospace", fontWeight: 900, fontSize: 15, padding: "8px 10px", borderRadius: 10 }}>
                  {code}
                </div>
                <div style={{ flex: 1, color: "#0f172a", fontSize: 17, fontWeight: 800, lineHeight: 1.25 }}>
                  {desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </DarkScene>
  );
};

const BENEFITS: readonly [React.ReactNode, string, string][] = [
  [
    <ArrowRightLeft size={28} color={AMBER} />,
    "Cero búsqueda a ciegas",
    "Olvídate de abrir APU por APU para saber dónde se usa un insumo.",
  ],
  [
    <TrendingUp size={28} color={GREEN} />,
    "Control de impacto en costos",
    "Detecta al instante qué partidas cambian si varía el precio de un material o equipo.",
  ],
  [
    <Database size={28} color="#60a5fa" />,
    "Sobre las 16.859 partidas",
    "Consulta cruzada en todo el catálogo unificado de Kostos360.",
  ],
];

const BenefitsScene: React.FC = () => {
  const frame = useSceneFrame();
  return (
    <DarkScene>
      <AbsoluteFill
        style={{
          padding: "130px 80px",
          fontFamily: BODY_FONT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ marginBottom: 44 }}>
          <div style={{ ...reveal(frame, 0, 18), color: BLUE, fontSize: 20, fontWeight: 800, letterSpacing: 1.8, marginBottom: 12 }}>
            ¿POR QUÉ TE AHORRA HORAS?
          </div>
          <div style={{ ...reveal(frame, 6, 18), color: "#ffffff", fontFamily: DISPLAY_FONT, fontSize: 70, fontWeight: 900, lineHeight: 0.98 }}>
            MÁS CONTROL.
            <br />
            <span style={{ color: AMBER }}>MENOS TIEMPO PERDIDO.</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
          {BENEFITS.map(([icon, title, detail], i) => (
            <div
              key={title}
              style={{
                ...reveal(frame, 22 + i * 26, 18, 24),
                display: "flex",
                alignItems: "center",
                gap: 20,
                padding: "28px 26px",
                borderRadius: 20,
                background: "rgba(15,23,42,0.88)",
                border: "1px solid rgba(96,165,250,0.35)",
              }}
            >
              <div style={{ width: 58, height: 58, borderRadius: 16, background: "rgba(30,41,59,0.95)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                {icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ color: "#f8fafc", fontSize: 25, fontWeight: 800 }}>{title}</div>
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

export const BusquedaInversaVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#020617" }}>
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={D_LOGO} name="Logo Kostos360">
        <LogoScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_HOOK} name="Gancho Búsqueda Inversa">
        <HookScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_MATERIAL} name="Filtro por Material">
        <MaterialSearchScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_EQUIPMENT} name="Filtro por Equipo">
        <EquipmentSearchScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_BENEFITS} name="Ventajas">
        <BenefitsScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={reelTransitionTiming} />

      <TransitionSeries.Sequence durationInFrames={D_OUTRO} name="Cierre CTA">
        <ReelOutro footnote="Búsqueda inversa + 16.859 partidas" />
      </TransitionSeries.Sequence>
    </TransitionSeries>

    <ReelAudio
      musicVolume={0.22}
      narrations={[
        { name: "Narración 01 Logo", src: "audio/narration-inversa/01_logo.mp3", from: 15, durationInFrames: 65 },
        { name: "Narración 02 Gancho", src: "audio/narration-inversa/02_hook.mp3", from: 112, durationInFrames: 242 },
        { name: "Narración 03 Material", src: "audio/narration-inversa/03_material.mp3", from: 372, durationInFrames: 228 },
        { name: "Narración 04 Equipo", src: "audio/narration-inversa/04_equipment.mp3", from: 626, durationInFrames: 196 },
        { name: "Narración 05 Ventajas", src: "audio/narration-inversa/05_benefits.mp3", from: 850, durationInFrames: 228 },
        { name: "Narración 06 Cierre", src: "audio/narration-inversa/06_outro.mp3", from: 1100, durationInFrames: 132 },
      ]}
      chimes={[
        { name: "Chime Gancho", src: "sfx-chime.wav", from: 130, durationInFrames: 18, volume: 0.3 },
        { name: "Chime Material", src: "sfx-chime.wav", from: 490, durationInFrames: 18, volume: 0.34 },
        { name: "Chime Equipo", src: "sfx-chime.wav", from: 730, durationInFrames: 18, volume: 0.34 },
        { name: "Chime CTA", src: "sfx-chime.wav", from: 1153, durationInFrames: 18, volume: 0.38 },
      ]}
    />
  </AbsoluteFill>
);
