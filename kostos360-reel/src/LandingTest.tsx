import React from "react";
import {
  AbsoluteFill,
  Img,
  Series,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";

const TEAL = "#10b981";
const NAVY = "#020617";

const BrowserFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: "#e2e8f0", alignItems: "center", justifyContent: "center" }}>
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: "#ffffff",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        fontFamily: BODY_FONT,
      }}
    >
      <div
        style={{
          height: 38,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 16px",
          backgroundColor: "#0f172a",
          color: "#94a3b8",
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: "#ef4444" }} />
          <span style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: "#f59e0b" }} />
          <span style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: "#22c55e" }} />
        </div>
        <div
          style={{
            margin: "0 auto",
            minWidth: 220,
            maxWidth: 360,
            borderRadius: 6,
            backgroundColor: "#1e293b",
            padding: "4px 18px",
            textAlign: "center",
            fontSize: 11,
            color: "#cbd5e1",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          kostos360.com
        </div>
        <div style={{ width: 36 }} />
      </div>
      <div style={{ position: "relative", flex: 1, overflow: "hidden" }}>{children}</div>
    </div>
  </AbsoluteFill>
);

const Caption: React.FC<{ eyebrow: string; title: string; accent?: string }> = ({
  eyebrow,
  title,
  accent = "#60a5fa",
}) => (
  <div
    style={{
      position: "absolute",
      left: 28,
      bottom: 24,
      display: "flex",
      flexDirection: "column",
      gap: 3,
      padding: "10px 14px",
      borderRadius: 12,
      backgroundColor: "rgba(2,6,23,0.82)",
      border: "1px solid rgba(255,255,255,0.14)",
      boxShadow: "0 10px 30px rgba(2,6,23,0.35)",
      color: "#f8fafc",
      fontFamily: BODY_FONT,
    }}
  >
    <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: 1.5, color: accent }}>
      {eyebrow}
    </span>
    <span style={{ fontFamily: DISPLAY_FONT, fontSize: 22, fontWeight: 800, lineHeight: 1 }}>
      {title}
    </span>
  </div>
);

const BudgetHomeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.015, 1.06], {
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, durationInFrames], [0, -18], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#f0f4fd" }}>
      <Img
        src={staticFile("landing-preview/budgets.png")}
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          transform: `translateY(${y}px) scale(${scale})`,
          transformOrigin: "top center",
        }}
      />
      <Caption eyebrow="GESTOR DE PRESUPUESTOS" title="Todo tu proyecto, en un solo lugar" />
    </AbsoluteFill>
  );
};

const BudgetDetailScene: React.FC<{ scrolled?: boolean; showCaption?: boolean }> = ({
  scrolled = false,
  showCaption = true,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const y = interpolate(
    frame,
    [0, durationInFrames],
    [0, scrolled ? -205 : -42],
    { extrapolateRight: "clamp" }
  );
  const scale = interpolate(frame, [0, durationInFrames], [1.02, 1.025], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#f0f4fd" }}>
      <Img
        src={staticFile("landing-preview/budget-detail.png")}
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          transform: `translateY(${y}px) scale(${scale})`,
          transformOrigin: "top center",
        }}
      />
      {showCaption && (
        <Caption eyebrow="DETALLE DEL PRESUPUESTO" title="Controla cada partida y su APU" accent="#34d399" />
      )}
    </AbsoluteFill>
  );
};

const Cursor: React.FC<{ x: number; y: number; click?: boolean }> = ({ x, y, click = false }) => (
  <div
    style={{
      position: "absolute",
      left: `${x}%`,
      top: `${y}%`,
      width: 28,
      height: 32,
      zIndex: 20,
      filter: "drop-shadow(0 5px 8px rgba(15,23,42,0.35))",
      transform: "translate(-2px, -2px)",
    }}
  >
    <svg width="28" height="32" viewBox="0 0 26 30" fill="none">
      <path d="M2.6 2.1L22.4 14.4L13.2 15.8L9.1 24.6L2.6 2.1Z" fill="#fff" stroke="#0f172a" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
    {click && (
      <span
        style={{
          position: "absolute",
          left: -13,
          top: -12,
          width: 38,
          height: 38,
          borderRadius: 99,
          border: "2px solid #3b82f6",
          opacity: 0.75,
        }}
      />
    )}
  </div>
);

const ExportModalScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [durationInFrames * 0.55, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const clicked = frame > durationInFrames * 0.55;

  return (
    <AbsoluteFill>
      <BudgetDetailScene scrolled showCaption={false} />
      <AbsoluteFill
        style={{
          backgroundColor: "rgba(2,6,23,0.48)",
          backdropFilter: "blur(3px)",
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 430,
            borderRadius: 16,
            backgroundColor: "#fff",
            padding: 20,
            boxShadow: "0 25px 70px rgba(2,6,23,0.45)",
            fontFamily: BODY_FONT,
            position: "relative",
            zIndex: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <div style={{ background: "#ecfdf5", color: TEAL, padding: 8, borderRadius: 10, fontSize: 17 }}>▦</div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>Exportar a Excel</div>
              <div style={{ fontSize: 10, color: "#94a3b8" }}>Presupuesto de ejemplo Kostos360</div>
            </div>
          </div>
          <div style={{ border: "1px solid #d1fae5", background: "#f0fdf4", borderRadius: 10, padding: "9px 10px", display: "flex", gap: 8, alignItems: "center", marginBottom: 7 }}>
            <span style={{ width: 9, height: 9, borderRadius: 99, border: `3px solid ${TEAL}`, backgroundColor: "#fff" }} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#334155" }}>APU completo</div>
              <div style={{ fontSize: 9, color: "#64748b" }}>Materiales, equipos y mano de obra</div>
            </div>
          </div>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "9px 10px", display: "flex", gap: 8, alignItems: "center", opacity: 0.55 }}>
            <span style={{ width: 9, height: 9, borderRadius: 99, border: "1px solid #94a3b8", backgroundColor: "#fff" }} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#334155" }}>Presupuesto completo</div>
              <div style={{ fontSize: 9, color: "#64748b" }}>Todas las partidas del presupuesto</div>
            </div>
          </div>
          {clicked && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, fontWeight: 800, color: "#047857", marginBottom: 4 }}>
                <span>Generando archivo Excel...</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <div style={{ height: 6, background: "#d1fae5", borderRadius: 99, overflow: "hidden" }}>
                <div style={{ width: `${progress * 100}%`, height: "100%", background: TEAL, borderRadius: 99 }} />
              </div>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
            <span style={{ padding: "7px 12px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 10, color: "#64748b" }}>Cancelar</span>
            <span style={{ padding: "7px 12px", borderRadius: 8, backgroundColor: TEAL, color: "#fff", fontSize: 10, fontWeight: 800, boxShadow: clicked ? "0 0 0 4px rgba(16,185,129,0.2)" : undefined }}>
              {clicked ? "Exportando..." : "Exportar"}
            </span>
          </div>
          {clicked && <Cursor x={72} y={76} click />}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const DownloadScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const done = frame > durationInFrames * 0.42;

  return (
    <AbsoluteFill>
      <BudgetDetailScene scrolled showCaption={false} />
      <AbsoluteFill style={{ backgroundColor: "rgba(2,6,23,0.16)", zIndex: 10 }} />
      <div
        style={{
          position: "absolute",
          right: 24,
          bottom: 22,
          width: 292,
          borderRadius: 12,
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          boxShadow: "0 18px 50px rgba(2,6,23,0.3)",
          fontFamily: BODY_FONT,
          overflow: "hidden",
          zIndex: 12,
        }}
      >
        <div style={{ display: "flex", gap: 9, padding: "12px 13px" }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "#ecfdf5", color: TEAL, display: "grid", placeItems: "center", fontSize: 17 }}>▦</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Presupuesto_Ejemplo_Kostos360.xlsx</div>
            <div style={{ fontSize: 9, color: "#64748b", marginTop: 2 }}>{done ? "Archivo creado correctamente" : "Generando archivo Excel..."}</div>
          </div>
          <span style={{ color: TEAL, fontWeight: 900 }}>{done ? "✓" : "↓"}</span>
        </div>
        <div style={{ height: 4, background: "#f1f5f9" }}>
          <div style={{ width: done ? "100%" : "74%", height: "100%", background: TEAL }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const ExcelWindow: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 20], [0.94, 1], { extrapolateRight: "clamp" });
  const rows = [
    ["E12140000", "DEFORESTACIÓN LIVIANA Y LIMPIEZA PARA TERRACEO", "ha", "1", "1.062,31"],
    ["E21120000", "EXCAVACIÓN PARA BANQUEOS INCLUYENDO CARGA", "m3", "1", "12,47"],
    ["E22100000", "CONSTRUCCIÓN DE TERRAPLENES", "m3", "1", "13,22"],
    ["A41321000", "CARGA CON EQUIPO LIVIANO DE MATERIAL", "m3", "100", "155,00"],
  ];

  return (
    <AbsoluteFill style={{ background: "#0f172a", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: BODY_FONT }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 20%, #334155 0%, #0f172a 58%)" }} />
      <div style={{ width: 820, transform: `scale(${scale})`, position: "relative", borderRadius: 12, overflow: "hidden", boxShadow: "0 30px 90px rgba(0,0,0,0.55)", border: "1px solid #475569", background: "#fff" }}>
        <div style={{ height: 36, background: "#217346", color: "#fff", display: "flex", alignItems: "center", padding: "0 12px", gap: 8 }}>
          <span style={{ fontSize: 15 }}>▦</span>
          <span style={{ fontSize: 11, fontWeight: 700 }}>Presupuesto_Ejemplo_Kostos360.xlsx - Excel</span>
          <span style={{ marginLeft: "auto", fontSize: 12, letterSpacing: 6 }}>− □ ×</span>
        </div>
        <div style={{ height: 28, borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: 18, padding: "0 12px", fontSize: 9, color: "#64748b", background: "#f8fafc" }}>
          <strong style={{ color: "#217346" }}>Archivo</strong><span>Inicio</span><span>Insertar</span><span>Disposición</span><span>Fórmulas</span><span>Datos</span>
        </div>
        <div style={{ height: 26, display: "flex", alignItems: "center", gap: 8, padding: "0 8px", borderBottom: "1px solid #e2e8f0", fontSize: 9, color: "#64748b" }}>
          <span style={{ border: "1px solid #cbd5e1", borderRadius: 3, padding: "1px 6px", fontStyle: "italic", color: "#475569" }}>fx</span>
          <span style={{ flex: 1, border: "1px solid #e2e8f0", padding: "2px 7px", background: "#fff" }}>SUMA(F2:F5)</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "28px 95px 1fr 46px 42px 80px 70px", background: "#f1f5f9", borderBottom: "1px solid #cbd5e1", fontSize: 8, color: "#64748b", fontWeight: 700 }}>
          <span style={{ borderRight: "1px solid #cbd5e1", padding: 4 }} />
          {["A", "B", "C", "D", "E", "F"].map((col) => <span key={col} style={{ borderRight: "1px solid #cbd5e1", padding: 4, textAlign: "center" }}>{col}</span>)}
        </div>
        {rows.map((row, index) => (
          <div key={index} style={{ display: "grid", gridTemplateColumns: "28px 95px 1fr 46px 42px 80px 70px", borderBottom: "1px solid #e2e8f0", fontSize: 9, color: "#475569" }}>
            <span style={{ padding: 5, background: "#f8fafc", color: "#94a3b8", borderRight: "1px solid #e2e8f0" }}>{index + 1}</span>
            <span style={{ padding: 5, borderRight: "1px solid #e2e8f0", fontFamily: "monospace" }}>{row[0]}</span>
            <span style={{ padding: 5, borderRight: "1px solid #e2e8f0", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{row[1]}</span>
            <span style={{ padding: 5, borderRight: "1px solid #e2e8f0", textAlign: "center" }}>{row[2]}</span>
            <span style={{ padding: 5, borderRight: "1px solid #e2e8f0", textAlign: "right" }}>{row[3]}</span>
            <span style={{ padding: 5, borderRight: "1px solid #e2e8f0", textAlign: "right" }}>{row[4]}</span>
            <span style={{ padding: 5, textAlign: "right" }}>{row[5]}</span>
          </div>
        ))}
        <div style={{ display: "grid", gridTemplateColumns: "28px 95px 1fr 46px 42px 80px 70px", fontSize: 9, color: "#0f172a", fontWeight: 800, background: "#ecfdf5", borderBottom: "1px solid #a7f3d0" }}>
          <span style={{ padding: 5 }} /><span style={{ padding: 5 }} /><span style={{ padding: 5 }}>TOTAL</span><span /><span /><span /><span style={{ padding: 5, textAlign: "right" }}>1.568,62</span>
        </div>
        <div style={{ height: 28, display: "flex", alignItems: "center", padding: "0 12px", gap: 12, background: "#f1f5f9", fontSize: 9, color: "#64748b" }}>
          <span style={{ padding: "4px 10px", background: "#fff", borderBottom: `2px solid #217346`, color: "#217346", fontWeight: 700 }}>Hoja1</span>
          <span style={{ marginLeft: "auto", color: "#047857", fontWeight: 700 }}>✓ Archivo listo</span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 30, bottom: 22, color: "#94a3b8", fontSize: 10, fontWeight: 600, letterSpacing: 1.2 }}>
        EXPORTACIÓN COMPLETADA · KOSTOS360
      </div>
    </AbsoluteFill>
  );
};

export const LandingTest: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: NAVY }}>
      <BrowserFrame>
        <Series>
          <Series.Sequence durationInFrames={120} name="Presupuestos">
            <BudgetHomeScene />
          </Series.Sequence>
          <Series.Sequence durationInFrames={150} name="Detalle">
            <BudgetDetailScene />
          </Series.Sequence>
          <Series.Sequence durationInFrames={80} name="Seleccionar exportación">
            <BudgetDetailScene scrolled />
          </Series.Sequence>
          <Series.Sequence durationInFrames={90} name="Modal de exportación">
            <ExportModalScene />
          </Series.Sequence>
          <Series.Sequence durationInFrames={65} name="Archivo creado">
            <DownloadScene />
          </Series.Sequence>
          <Series.Sequence durationInFrames={150} name="Excel abierto">
            <ExcelWindow />
          </Series.Sequence>
        </Series>
      </BrowserFrame>
    </AbsoluteFill>
  );
};
