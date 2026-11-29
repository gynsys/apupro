import React from 'react';
import { isPerimeterBlockExtension } from './cantileverWallCalculation.js';

/**
 * Corte transversal paramétrico SVG del Muro en Cantilíver con sus 3 alturas acotadas:
 *  H1: Excavación / Fundación
 *  H2: Zona que resiste empuje (pantalla)
 *  H3: Zona superior desde la corona al borde (pared perimetral con machones o muro macizo)
 */
export default function CantileverWallDiagram({ form, geometry }) {
  const {
    excavationDepth = 1.2,
    retainingHeight = 2.5,
    topExtensionHeight = 1.5,
    footingWidth = 2.05,
    toeWidth = 0.6,
    heelWidth = 1.1,
    stemBaseThickness = 0.35,
    stemTopThickness = 0.25,
    foundationThickness = 0.45,
  } = geometry || {};

  const topMode = form?.topExtensionType || 'none';
  const isBlockWall = isPerimeterBlockExtension(topMode);
  const showTop = topMode !== 'none' && topExtensionHeight > 0;
  const topThick =
    topMode === 'solid_wall'
      ? Number(form?.solidWallThickness) || stemTopThickness
      : Math.min(stemTopThickness, 0.2);

  // Escalado proporcional dentro del viewBox (460 x 260)
  const totalH = Math.max(1, excavationDepth + retainingHeight + (showTop ? topExtensionHeight : 0));
  const totalW = Math.max(1.2, footingWidth + 0.8);
  const availH = 205;
  const availW = 240;
  const scale = Math.min(availH / totalH, availW / totalW);

  const px = (meters) => Math.max(0, meters * scale);
  const originX = 115;
  const baseY = 232; // fondo de zapata (sobre concreto pobre si aplica)

  const fW = px(footingWidth);
  const fH = Math.max(10, px(foundationThickness));
  const excH = Math.max(fH, px(excavationDepth));
  const retH = Math.max(16, px(retainingHeight));
  const topH = showTop ? Math.max(12, px(topExtensionHeight)) : 0;

  const toePx = px(toeWidth);
  const stemBasePx = Math.max(8, px(stemBaseThickness));
  const stemTopPx = Math.max(6, px(stemTopThickness));
  const heelPx = px(heelWidth);

  // Cara vertical en el lado izquierdo (intradós/puntera) y talud en trasdós (talón) o simétrico
  const stemLeftX = originX + toePx;
  const footingTopY = baseY - fH;
  const crownY = footingTopY - retH;
  const topEdgeY = crownY - topH;
  const groundLeftY = baseY - excH;

  // Polígono de la pantalla (cara frontal vertical en stemLeftX, cara trasdós inclinada)
  const stemPoints = [
    `${stemLeftX},${footingTopY}`,
    `${stemLeftX + stemBasePx},${footingTopY}`,
    `${stemLeftX + stemTopPx},${crownY}`,
    `${stemLeftX},${crownY}`,
  ].join(' ');

  // Coronamiento centrado sobre la corona de la pantalla
  const topPx = Math.max(5, px(topThick));
  const topX = stemLeftX + Math.max(0, (stemTopPx - topPx) / 2);

  // Dentellón
  const shearKeyPxW = form?.includeShearKey ? Math.max(6, px(Number(form.shearKeyWidth) || 0.35)) : 0;
  const shearKeyPxH = form?.includeShearKey ? Math.max(6, px(Number(form.shearKeyDepth) || 0.4)) : 0;

  // Grava drenante en trasdós
  const drainPxW = form?.includeDrainageGravel ? Math.max(8, px(Number(form.drainageWidth) || 0.4)) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-900/95 p-3 text-white shadow-inner">
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-bold tracking-wide text-amber-300 uppercase">
          Sección Transversal · 3 Alturas
        </span>
        <span className="font-mono text-slate-300">
          H total: {(excavationDepth + retainingHeight + (showTop ? topExtensionHeight : 0)).toFixed(2)} m · Zapata: {footingWidth.toFixed(2)} m
        </span>
      </div>

      <svg viewBox="0 0 460 258" className="h-52 w-full select-none">
        <defs>
          <pattern id="soilHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#92400e" strokeWidth="1.2" strokeOpacity="0.45" />
          </pattern>
          <pattern id="blockHatch" width="10" height="6" patternUnits="userSpaceOnUse">
            <rect width="10" height="6" fill="#fed7aa" fillOpacity="0.22" stroke="#fb923c" strokeWidth="0.6" />
          </pattern>
        </defs>

        {/* Suelo retenido en trasdós (derecha de pantalla hasta corona) */}
        <rect
          x={stemLeftX + stemTopPx}
          y={crownY}
          width={Math.max(40, originX + fW + 55 - (stemLeftX + stemTopPx))}
          height={footingTopY - crownY}
          fill="url(#soilHatch)"
        />
        <line
          x1={stemLeftX + stemTopPx}
          y1={crownY}
          x2={originX + fW + 55}
          y2={crownY}
          stroke="#d97706"
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
        <text x={originX + fW + 8} y={crownY - 4} fill="#fbbf24" fontSize="8.5" fontWeight="700">
          Empuje suelo
        </text>

        {/* Grava drenante trasdós */}
        {drainPxW > 0 && (
          <rect
            x={stemLeftX + stemBasePx}
            y={crownY + 4}
            width={Math.min(drainPxW, Math.max(8, heelPx))}
            height={Math.max(4, footingTopY - crownY - 4)}
            fill="#38bdf8"
            fillOpacity="0.22"
            stroke="#38bdf8"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
        )}

        {/* Nivel terreno natural izquierda (puntera) */}
        <line
          x1={originX - 28}
          y1={groundLeftY}
          x2={stemLeftX}
          y2={groundLeftY}
          stroke="#22c55e"
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
        <text x={originX - 28} y={groundLeftY - 4} fill="#4ade80" fontSize="8">
          Terreno nat.
        </text>

        {/* Sello de concreto pobre */}
        {form?.includeLeanConcrete && (
          <rect
            x={originX - 3}
            y={baseY}
            width={fW + 6}
            height={3}
            fill="#94a3b8"
          />
        )}

        {/* Zapata corrida */}
        <rect
          x={originX}
          y={footingTopY}
          width={fW}
          height={fH}
          fill="#cbd5e1"
          stroke="#475569"
          strokeWidth="1.5"
        />

        {/* Dentellón */}
        {shearKeyPxW > 0 && (
          <rect
            x={stemLeftX}
            y={baseY}
            width={shearKeyPxW}
            height={shearKeyPxH}
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth="1.2"
          />
        )}

        {/* Pantalla (Zona 2) */}
        <polygon
          points={stemPoints}
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="1.5"
        />

        {/* Lloraderos */}
        {form?.includeWeepHoles && (
          <>
            <line
              x1={stemLeftX - 3}
              y1={footingTopY - retH * 0.25}
              x2={stemLeftX + stemBasePx + 3}
              y2={footingTopY - retH * 0.25}
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <line
              x1={stemLeftX - 3}
              y1={footingTopY - retH * 0.6}
              x2={stemLeftX + stemTopPx + 4}
              y2={footingTopY - retH * 0.6}
              stroke="#38bdf8"
              strokeWidth="2"
            />
          </>
        )}

        {/* Coronamiento (Zona 3) */}
        {showTop && (
          <>
            <rect
              x={topX}
              y={topEdgeY}
              width={topPx}
              height={topH}
              fill={isBlockWall ? 'url(#blockHatch)' : '#cbd5e1'}
              stroke={topMode === 'clay_block_wall' ? '#ea580c' : isBlockWall ? '#fb923c' : '#334155'}
              strokeWidth="1.5"
            />
            {isBlockWall && form?.includeTopBeam && (
              <rect
                x={topX - 1}
                y={topEdgeY}
                width={topPx + 2}
                height={Math.min(topH * 0.35, Math.max(5, px(Number(form.topBeamHeight) || 0.2)))}
                fill="#94a3b8"
                stroke="#f59e0b"
                strokeWidth="1"
              />
            )}
            {(form?.includeConcertina || form?.includeElectricFence) && (
              <circle
                cx={topX + topPx / 2}
                cy={topEdgeY - 5}
                r="4"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.3"
              />
            )}
          </>
        )}

        {/* COTA ALTURA 1: Excavación */}
        <g>
          <line x1={62} y1={groundLeftY} x2={62} y2={baseY} stroke="#34d399" strokeWidth="1.5" />
          <line x1={57} y1={groundLeftY} x2={67} y2={groundLeftY} stroke="#34d399" strokeWidth="1.5" />
          <line x1={57} y1={baseY} x2={67} y2={baseY} stroke="#34d399" strokeWidth="1.5" />
          <text x={8} y={(groundLeftY + baseY) / 2 + 3} fill="#34d399" fontSize="9" fontWeight="700">
            H1: {excavationDepth.toFixed(2)}m
          </text>
        </g>

        {/* COTA ALTURA 2: Empuje */}
        <g>
          <line x1={90} y1={crownY} x2={90} y2={footingTopY} stroke="#60a5fa" strokeWidth="1.5" />
          <line x1={85} y1={crownY} x2={95} y2={crownY} stroke="#60a5fa" strokeWidth="1.5" />
          <line x1={85} y1={footingTopY} x2={95} y2={footingTopY} stroke="#60a5fa" strokeWidth="1.5" />
          <text x={8} y={(crownY + footingTopY) / 2 + 3} fill="#60a5fa" fontSize="9" fontWeight="700">
            H2: {retainingHeight.toFixed(2)}m
          </text>
        </g>

        {/* COTA ALTURA 3: Coronamiento */}
        {showTop && (
          <g>
            <line x1={90} y1={topEdgeY} x2={90} y2={crownY} stroke="#fbbf24" strokeWidth="1.5" />
            <line x1={85} y1={topEdgeY} x2={95} y2={topEdgeY} stroke="#fbbf24" strokeWidth="1.5" />
            <text x={8} y={(topEdgeY + crownY) / 2 + 3} fill="#fbbf24" fontSize="9" fontWeight="700">
              H3: {topExtensionHeight.toFixed(2)}m
            </text>
          </g>
        )}

        {/* Leyenda derecha */}
        <g transform="translate(300, 16)" fontSize="9">
          <rect x="0" y="0" width="152" height="106" rx="8" fill="#1e293b" stroke="#334155" />
          <text x="10" y="16" fill="#34d399" fontWeight="700">H1 Excavación: {excavationDepth.toFixed(2)} m</text>
          <text x="10" y="30" fill="#94a3b8">Zapata: {footingWidth.toFixed(2)} × {foundationThickness.toFixed(2)} m</text>
          <text x="10" y="48" fill="#60a5fa" fontWeight="700">H2 Empuje: {retainingHeight.toFixed(2)} m</text>
          <text x="10" y="62" fill="#94a3b8">Pantalla: {stemBaseThickness.toFixed(2)} → {stemTopThickness.toFixed(2)} m</text>
          <text x="10" y="80" fill="#fbbf24" fontWeight="700">
            H3 Corona+: {showTop ? `${topExtensionHeight.toFixed(2)} m` : '0.00 m'}
          </text>
          <text x="10" y="94" fill="#cbd5e1">
            {!showTop
              ? 'Sin pared sobre corona'
              : isBlockWall
                ? `${topMode === 'clay_block_wall' ? 'Arcilla' : 'Concreto'} + ${geometry?.machonCount || 0} mach.`
                : `Muro macizo e=${Number(form?.solidWallThickness || 0.2).toFixed(2)}m`}
          </text>
        </g>
      </svg>
    </div>
  );
}
