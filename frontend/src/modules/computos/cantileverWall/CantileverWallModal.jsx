import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Layers, Plus, RefreshCw, Ruler, ShieldAlert, Sparkles, X } from 'lucide-react';
import { fetchItems } from '../../costbase/services/costbaseService.js';
import CantileverWallDiagram from './CantileverWallDiagram.jsx';
import {
  calculateCantileverWall,
  isPerimeterBlockExtension,
  predimensionCantileverWall,
} from './cantileverWallCalculation.js';
import {
  CANTILEVER_BLOCK_TYPES,
  CANTILEVER_WALL_TEMPLATE,
  DEFAULT_CANTILEVER_INPUT,
  REBAR_DIAMETER_OPTIONS,
  SOIL_PUSH_PROFILES,
  TOP_EXTENSION_MODES,
} from './cantileverWallConstants.js';

function NumInput({ label, value, onChange, step = 0.01, min = 0 }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-700">{label}</span>
      <input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
      />
    </label>
  );
}

function DiameterSelect({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold text-slate-700">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
      >
        {REBAR_DIAMETER_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-blue-600"
      />
      <span>{label}</span>
    </label>
  );
}

function normalizeUnitForMatch(unit) {
  const u = String(unit || '').trim().toUpperCase();
  if (u === 'KGF') return 'KG';
  if (u === 'M²') return 'M2';
  if (u === 'M³') return 'M3';
  if (u === 'ML') return 'M';
  if (u === 'PZA' || u === 'U') return 'UND';
  return u;
}

async function resolveCatalogMatch(row) {
  const queries = [row.searchHint, row.description].filter(Boolean);
  const targetUnit = normalizeUnitForMatch(row.unit);
  for (const query of queries) {
    const result = await fetchItems(0, 8, query, '', 'master');
    const items = Array.isArray(result) ? result : (result?.items || []);
    const validItems = items.filter((item) => item && (item.CodPar || item.cod_par));
    if (!validItems.length) continue;

    const unitMatched = validItems.find(
      (item) => normalizeUnitForMatch(item.UniPar || item.unit) === targetUnit
    );
    if (unitMatched) return unitMatched;
  }
  return null;
}

export default function CantileverWallModal({
  isOpen,
  onClose,
  onApply,
  initialInput = null,
  instanceId = null,
}) {
  const [form, setForm] = useState(DEFAULT_CANTILEVER_INPUT);
  const [activeZoneTab, setActiveZoneTab] = useState('zone1');
  const [resolving, setResolving] = useState(false);
  const [overrides, setOverrides] = useState({});

  useEffect(() => {
    if (isOpen) {
      setForm({ ...DEFAULT_CANTILEVER_INPUT, ...(initialInput || {}) });
      setOverrides({});
      setActiveZoneTab('zone1');
    }
  }, [isOpen, initialInput, instanceId]);

  const preview = useMemo(() => calculateCantileverWall(form), [form]);
  const rows = useMemo(
    () => preview.rows.map((row) => ({ ...row, ...(overrides[row.key] || {}) })),
    [preview.rows, overrides]
  );

  if (!isOpen) return null;

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const applyPredimensionToForm = (nextBase) => {
    const predim = predimensionCantileverWall(nextBase.retainingHeight, {
      soilType: nextBase.soilType,
      topExtensionType: nextBase.topExtensionType,
      topExtensionHeight: nextBase.topExtensionHeight,
      blockType: nextBase.blockType,
      solidWallThickness: nextBase.solidWallThickness,
    });
    return { ...nextBase, ...predim };
  };

  const handleRetainingHeightChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, retainingHeight: value };
      if (prev.autoPredimension && Number(value) > 0) {
        return applyPredimensionToForm(next);
      }
      return next;
    });
  };

  const handleSoilTypeChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, soilType: value };
      if (prev.autoPredimension) {
        return applyPredimensionToForm(next);
      }
      return next;
    });
  };

  const handleToggleAutoPredimension = (enabled) => {
    setForm((prev) => {
      const next = { ...prev, autoPredimension: enabled };
      return enabled ? applyPredimensionToForm(next) : next;
    });
  };

  const handleRunPredimensionNow = () => {
    setForm((prev) => applyPredimensionToForm(prev));
  };

  const handleTopModeChange = (mode) => {
    setForm((prev) => {
      const next = { ...prev, topExtensionType: mode };
      if (mode === 'none') {
        next.topExtensionHeight = 0;
      } else {
        if (!prev.topExtensionHeight || Number(prev.topExtensionHeight) <= 0) {
          next.topExtensionHeight = 1.5;
        }
        if (mode === 'concrete_block_wall' && !String(prev.blockType || '').startsWith('concreto_')) {
          next.blockType = 'concreto_15';
        } else if (mode === 'clay_block_wall' && !String(prev.blockType || '').startsWith('arcilla_')) {
          next.blockType = 'arcilla_15';
        }
      }
      return prev.autoPredimension ? applyPredimensionToForm(next) : next;
    });
  };

  const handleTopHeightChange = (value) => {
    setForm((prev) => {
      const num = value === '' ? '' : Math.max(0, Number(value));
      const next = { ...prev, topExtensionHeight: num };
      if (num === 0) {
        next.topExtensionType = 'none';
      } else if (Number(num) > 0 && prev.topExtensionType === 'none') {
        next.topExtensionType = 'concrete_block_wall';
      }
      return prev.autoPredimension ? applyPredimensionToForm(next) : next;
    });
  };

  const setOverride = (key, field, value) => {
    setOverrides((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), [field]: value } }));
  };

  const apply = async () => {
    if (!rows.length) return;
    setResolving(true);
    try {
      const matches = await Promise.all(
        rows.map(async (row) => {
          if (overrides[row.key]?.cod_par) {
            return { ...row, match_status: 'manual' };
          }
          try {
            const match = await resolveCatalogMatch(row);
            if (!match) return { ...row, match_status: 'description_only' };
            return {
              ...row,
              cod_par: match.CodPar || match.cod_par || '',
              cov_par: match.CovPar || match.cov_par || '',
              description: match.Descri || match.description || row.description,
              unit: match.UniPar || match.unit || row.unit,
              match_status: 'matched',
            };
          } catch (_err) {
            return { ...row, match_status: 'description_only' };
          }
        })
      );
      onApply(matches, {
        instanceId,
        templateId: CANTILEVER_WALL_TEMPLATE.id,
        input: form,
      });
      onClose();
    } finally {
      setResolving(false);
    }
  };

  const zoneTabs = [
    { id: 'zone1', label: '1. Excavación / Zapata', badge: 'H1' },
    { id: 'zone2', label: '2. Empuje / Pantalla', badge: 'H2' },
    { id: 'zone3', label: '3. Corona / Pared', badge: 'H3' },
  ];

  return (
    <div className="absolute inset-0 z-[140] flex items-center justify-center bg-slate-950/50 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border-2 border-blue-300 bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-4 py-3 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                Calculadora Avanzada: {CANTILEVER_WALL_TEMPLATE.name}
              </h3>
              <p className="text-xs text-blue-200">
                3 alturas definidas (Fundación · Empuje · Pared perimetral con machones o Muro macizo)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Cerrar calculadora de muro en cantilíver"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[410px_1fr] sm:p-5">
          {/* PANEL IZQUIERDO: PARÁMETROS */}
          <section className="flex flex-col gap-3">
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-blue-950">
                  <Ruler className="h-4 w-4 text-blue-700" />
                  <span>Longitud y 3 Alturas (m)</span>
                </div>
                <button
                  type="button"
                  onClick={handleRunPredimensionNow}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2 py-1 text-[10px] font-extrabold text-blue-800 hover:bg-blue-100 cursor-pointer"
                  title="Recalcular zapata, pantalla y acero según altura de empuje H2"
                >
                  <RefreshCw className="h-3 w-3" />
                  Predimensionar por H2
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                <NumInput label="Longitud muro (m)" value={form.length} onChange={(v) => set('length', v)} step={0.1} />
                <NumInput label="H1 Excavación (m)" value={form.excavationDepth} onChange={(v) => set('excavationDepth', v)} />
                <NumInput label="H2 Empuje (m)" value={form.retainingHeight} onChange={handleRetainingHeightChange} />
                <NumInput
                  label="H3 Corona+ (0 = sin pared)"
                  value={form.topExtensionType === 'none' ? 0 : form.topExtensionHeight}
                  onChange={handleTopHeightChange}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 pt-1 border-t border-blue-200/70">
                <div className="flex items-center justify-between gap-2">
                  <Toggle
                    label="Predimensionado automático según H2"
                    checked={form.autoPredimension}
                    onChange={handleToggleAutoPredimension}
                  />
                  <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                </div>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold text-slate-600">Perfil de empuje del suelo</span>
                  <select
                    value={form.soilType || 'normal'}
                    onChange={(e) => handleSoilTypeChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {Object.values(SOIL_PUSH_PROFILES).map((prof) => (
                      <option key={prof.id} value={prof.id}>
                        {prof.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold text-slate-600">Tipo de pared sobre el muro (H3)</span>
                  <select
                    value={Number(form.topExtensionHeight) <= 0 ? 'none' : form.topExtensionType}
                    onChange={(e) => handleTopModeChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {Object.values(TOP_EXTENSION_MODES).map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Navegación por Zonas */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {zoneTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveZoneTab(tab.id)}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-bold transition-all cursor-pointer ${
                    activeZoneTab === tab.id
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="rounded bg-blue-100 px-1 text-[9px] font-black text-blue-800">{tab.badge}</span>
                  <span className="truncate">{tab.label.replace(/^\d\.\s*/, '')}</span>
                </button>
              ))}
            </div>

            {/* ZONA 1: EXCAVACIÓN Y ZAPATA */}
            {activeZoneTab === 'zone1' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-xs font-extrabold text-emerald-800 uppercase">
                  Zona 1 · Excavación y Zapata en Cantilíver
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <NumInput label="Prof. excavación H1 (m)" value={form.excavationDepth} onChange={(v) => set('excavationDepth', v)} />
                  <NumInput label="Sobreancho excav. (m/lado)" value={form.excavationOverwidth} onChange={(v) => set('excavationOverwidth', v)} />
                  <NumInput label="Puntera (m)" value={form.toeWidth} onChange={(v) => set('toeWidth', v)} />
                  <NumInput label="Talón (m)" value={form.heelWidth} onChange={(v) => set('heelWidth', v)} />
                  <NumInput label="Espesor zapata (m)" value={form.foundationThickness} onChange={(v) => set('foundationThickness', v)} />
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-[10px] font-semibold text-emerald-900">
                    Ancho total zapata:
                    <div className="text-sm font-black">{preview.geometry.footingWidth.toFixed(2)} m</div>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                  <Toggle label="Sello de concreto pobre / nivelación" checked={form.includeLeanConcrete} onChange={(v) => set('includeLeanConcrete', v)} />
                  {form.includeLeanConcrete && (
                    <NumInput label="Espesor sello (m)" value={form.leanConcreteThickness} onChange={(v) => set('leanConcreteThickness', v)} />
                  )}
                  <Toggle label="Dentellón / llave de corte bajo zapata" checked={form.includeShearKey} onChange={(v) => set('includeShearKey', v)} />
                  {form.includeShearKey && (
                    <div className="grid grid-cols-2 gap-2">
                      <NumInput label="Ancho dentellón (m)" value={form.shearKeyWidth} onChange={(v) => set('shearKeyWidth', v)} />
                      <NumInput label="Prof. dentellón (m)" value={form.shearKeyDepth} onChange={(v) => set('shearKeyDepth', v)} />
                    </div>
                  )}
                  <Toggle label="Incluir relleno compactado trasdós/puntera" checked={form.includeBackfill} onChange={(v) => set('includeBackfill', v)} />
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                  <Toggle label="Acero de refuerzo en zapata y pantalla" checked={form.includeCantileverRebar} onChange={(v) => set('includeCantileverRebar', v)} />
                  {form.includeCantileverRebar && (
                    <>
                      <Toggle label="Doble malla en zapata (sup. e inf.)" checked={form.footingDoubleMesh} onChange={(v) => set('footingDoubleMesh', v)} />
                      <div className="grid grid-cols-2 gap-2">
                        <DiameterSelect label="Ø principal zapata" value={form.footingMainDiameter} onChange={(v) => set('footingMainDiameter', v)} />
                        <NumInput label="Sep. principal (m)" value={form.footingMainSpacing} onChange={(v) => set('footingMainSpacing', v)} step={0.05} min={0.08} />
                        <DiameterSelect label="Ø repartición zapata" value={form.footingDistDiameter} onChange={(v) => set('footingDistDiameter', v)} />
                        <NumInput label="Sep. repartición (m)" value={form.footingDistSpacing} onChange={(v) => set('footingDistSpacing', v)} step={0.05} min={0.08} />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ZONA 2: PANTALLA QUE RESISTE EMPUJE */}
            {activeZoneTab === 'zone2' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-xs font-extrabold text-blue-800 uppercase">
                  Zona 2 · Pantalla de Contención (Resiste Empuje)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <NumInput label="Altura H2 (m)" value={form.retainingHeight} onChange={handleRetainingHeightChange} />
                  <NumInput label="Esp. base (m)" value={form.stemBaseThickness} onChange={(v) => set('stemBaseThickness', v)} />
                  <NumInput label="Esp. corona (m)" value={form.stemTopThickness} onChange={(v) => set('stemTopThickness', v)} />
                </div>

                {form.includeCantileverRebar && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[11px] font-extrabold text-slate-700">Acero estructural en pantalla</p>
                    <div className="grid grid-cols-2 gap-2">
                      <DiameterSelect label="Ø vert. trasdós (empuje)" value={form.stemRearDiameter} onChange={(v) => set('stemRearDiameter', v)} />
                      <NumInput label="Sep. trasdós (m)" value={form.stemRearSpacing} onChange={(v) => set('stemRearSpacing', v)} step={0.05} min={0.08} />
                      <DiameterSelect label="Ø vert. intradós" value={form.stemFrontDiameter} onChange={(v) => set('stemFrontDiameter', v)} />
                      <NumInput label="Sep. intradós (m)" value={form.stemFrontSpacing} onChange={(v) => set('stemFrontSpacing', v)} step={0.05} min={0.08} />
                      <DiameterSelect label="Ø horiz. repartición" value={form.stemHorizDiameter} onChange={(v) => set('stemHorizDiameter', v)} />
                      <NumInput label="Sep. horizontal (m)" value={form.stemHorizSpacing} onChange={(v) => set('stemHorizSpacing', v)} step={0.05} min={0.08} />
                    </div>
                    <NumInput label="Longitud anclaje en zapata (m)" value={form.stemAnchorageLength} onChange={(v) => set('stemAnchorageLength', v)} step={0.05} />
                  </div>
                )}

                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                  <p className="text-[11px] font-extrabold text-slate-700">Drenaje e impermeabilización del trasdós</p>
                  <Toggle label="Lloraderos / drenes PVC" checked={form.includeWeepHoles} onChange={(v) => set('includeWeepHoles', v)} />
                  {form.includeWeepHoles && (
                    <div className="grid grid-cols-2 gap-2">
                      <NumInput label="Sep. horizontal (m)" value={form.weepHoleSpacingX} onChange={(v) => set('weepHoleSpacingX', v)} step={0.5} min={0.5} />
                      <NumInput label="Filas en altura" value={form.weepHoleRowsY} onChange={(v) => set('weepHoleRowsY', v)} step={1} min={1} />
                    </div>
                  )}
                  <Toggle label="Filtro de grava / piedra picada trasdós" checked={form.includeDrainageGravel} onChange={(v) => set('includeDrainageGravel', v)} />
                  {form.includeDrainageGravel && (
                    <div className="grid grid-cols-2 gap-2">
                      <NumInput label="Espesor filtro (m)" value={form.drainageWidth} onChange={(v) => set('drainageWidth', v)} step={0.05} />
                      <div className="flex items-end pb-1">
                        <Toggle label="Geotextil" checked={form.includeGeotextile} onChange={(v) => set('includeGeotextile', v)} />
                      </div>
                    </div>
                  )}
                  <Toggle label="Impermeabilización asfáltica en trasdós" checked={form.includeWaterproofing} onChange={(v) => set('includeWaterproofing', v)} />
                </div>
              </div>
            )}

            {/* ZONA 3: CORONAMIENTO SOBRE EL MURO */}
            {activeZoneTab === 'zone3' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-xs font-extrabold text-amber-800 uppercase">
                  Zona 3 · Remate desde la Corona hasta el Borde Superior
                </p>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-700">Tipo de remate sobre corona</span>
                  <select
                    value={Number(form.topExtensionHeight) <= 0 ? 'none' : form.topExtensionType}
                    onChange={(e) => handleTopModeChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {Object.values(TOP_EXTENSION_MODES).map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </label>

                {form.topExtensionType !== 'none' && Number(form.topExtensionHeight) > 0 ? (
                  <>
                    <NumInput
                      label="Altura H3 sobre corona del muro (m)"
                      value={form.topExtensionHeight}
                      onChange={handleTopHeightChange}
                    />

                    {isPerimeterBlockExtension(form.topExtensionType) ? (
                      <div className="space-y-2.5 rounded-xl border border-amber-200 bg-white p-2.5">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-bold text-slate-700">Espesor / bloque</span>
                          <select
                            value={form.blockType}
                            onChange={(e) => {
                              const nextBlk = e.target.value;
                              setForm((prev) => ({
                                ...prev,
                                blockType: nextBlk,
                                topExtensionType: nextBlk.startsWith('arcilla_')
                                  ? 'clay_block_wall'
                                  : 'concrete_block_wall',
                              }));
                            }}
                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          >
                            {Object.entries(CANTILEVER_BLOCK_TYPES).map(([id, blk]) => (
                              <option key={id} value={id}>
                                {blk.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <NumInput label="Sep. machones X (m)" value={form.machonSpacing} onChange={(v) => set('machonSpacing', v)} step={0.25} min={0.5} />
                          <NumInput label="Ancho machón (m)" value={form.machonWidth} onChange={(v) => set('machonWidth', v)} />
                          <NumInput label="Espesor machón (m)" value={form.machonDepth} onChange={(v) => set('machonDepth', v)} />
                        </div>
                        <Toggle label="Acero en machones y viga de corona" checked={form.includeMachonRebar} onChange={(v) => set('includeMachonRebar', v)} />
                        {form.includeMachonRebar && (
                          <div className="grid grid-cols-2 gap-2">
                            <NumInput label="Cabillas/machón" value={form.machonBarCount} onChange={(v) => set('machonBarCount', v)} step={1} min={2} />
                            <DiameterSelect label="Ø cabilla machón" value={form.machonBarDiameter} onChange={(v) => set('machonBarDiameter', v)} />
                          </div>
                        )}
                        <Toggle label="Incluir viga de corona superior" checked={form.includeTopBeam} onChange={(v) => set('includeTopBeam', v)} />
                        {form.includeTopBeam && (
                          <div className="grid grid-cols-2 gap-2">
                            <NumInput label="Alto viga corona (m)" value={form.topBeamHeight} onChange={(v) => set('topBeamHeight', v)} />
                            <NumInput label="Ancho viga corona (m)" value={form.topBeamWidth} onChange={(v) => set('topBeamWidth', v)} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5 rounded-xl border border-blue-200 bg-white p-2.5">
                        <NumInput label="Espesor muro macizo superior (m)" value={form.solidWallThickness} onChange={(v) => set('solidWallThickness', v)} />
                        <Toggle label="Acero de refuerzo en muro macizo" checked={form.includeSolidWallRebar} onChange={(v) => set('includeSolidWallRebar', v)} />
                        {form.includeSolidWallRebar && (
                          <>
                            <Toggle label="Doble malla (2 caras)" checked={form.solidWallDoubleMesh} onChange={(v) => set('solidWallDoubleMesh', v)} />
                            <div className="grid grid-cols-2 gap-2">
                              <DiameterSelect label="Ø vertical" value={form.solidWallVertDiameter} onChange={(v) => set('solidWallVertDiameter', v)} />
                              <NumInput label="Sep. vertical (m)" value={form.solidWallVertSpacing} onChange={(v) => set('solidWallVertSpacing', v)} step={0.05} />
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Huecos y acabados */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold text-slate-700">Friso en coronamiento</span>
                        <select
                          value={form.frisoSides}
                          onChange={(e) => set('frisoSides', Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                        >
                          <option value={0}>Sin friso</option>
                          <option value={1}>1 cara</option>
                          <option value={2}>2 caras</option>
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <Toggle label="Pintura" checked={form.includePaint} onChange={(v) => set('includePaint', v)} />
                        <Toggle label="Concertina" checked={form.includeConcertina} onChange={(v) => set('includeConcertina', v)} />
                        <Toggle label="Cerco eléctrico" checked={form.includeElectricFence} onChange={(v) => set('includeElectricFence', v)} />
                        <Toggle label="Portón en muro" checked={form.includeGate} onChange={(v) => set('includeGate', v)} />
                      </div>
                      {form.includeGate && (
                        <div className="grid grid-cols-3 gap-2">
                          <NumInput label="Portones" value={form.gateCount} onChange={(v) => set('gateCount', v)} step={1} />
                          <NumInput label="Ancho (m)" value={form.gateWidth} onChange={(v) => set('gateWidth', v)} />
                          <NumInput label="Alto (m)" value={form.gateHeight} onChange={(v) => set('gateHeight', v)} />
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                    Altura H3 = <strong>0 m</strong>: el muro llega hasta su corona estructural sin pared ni muro superior. Cambia el selector o ingresa una altura H3 mayor a 0 para agregar pared de bloques con machones o muro macizo.
                  </div>
                )}
              </div>
            )}
          </section>

          {/* PANEL DERECHO: DIAGRAMA SVG + CÓMPUTO EN CASCADA */}
          <section className="flex min-h-0 flex-col gap-3">
            <CantileverWallDiagram form={form} geometry={preview.geometry} />

            {/* KPIs */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Excavación</div>
                <div className="text-sm font-black text-emerald-950">{preview.totals.excavationM3} m³</div>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2">
                <div className="text-[10px] font-bold text-blue-700 uppercase">Concreto Total</div>
                <div className="text-sm font-black text-blue-950">{preview.totals.concreteM3} m³</div>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2">
                <div className="text-[10px] font-bold text-indigo-700 uppercase">Encofrado</div>
                <div className="text-sm font-black text-indigo-950">{preview.totals.formworkM2} m²</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2">
                <div className="text-[10px] font-bold text-slate-600 uppercase">Acero Total</div>
                <div className="text-sm font-black text-slate-900">{preview.totals.rebarKg} kg</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                <div className="text-[10px] font-bold text-amber-700 uppercase">
                  {isPerimeterBlockExtension(form.topExtensionType) && Number(form.topExtensionHeight) > 0
                    ? 'Bloques / Mach.'
                    : 'Relleno'}
                </div>
                <div className="text-sm font-black text-amber-950">
                  {isPerimeterBlockExtension(form.topExtensionType) && Number(form.topExtensionHeight) > 0
                    ? `${Math.ceil(preview.totals.blocksCount)} und / ${preview.totals.machonCount}m`
                    : `${preview.totals.backfillM3} m³`}
                </div>
              </div>
            </div>

            {preview.diagnostics?.warnings?.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                {preview.diagnostics.warnings.map((warn) => (
                  <div key={warn} className="font-semibold">
                    ⚠ {warn}
                  </div>
                ))}
              </div>
            )}

            {/* Tabla de partidas generadas */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-extrabold text-slate-800">
                    Cómputo Métrico Detallado ({rows.length} partidas aplicables)
                  </span>
                </div>
                <span className="text-[10px] font-medium text-slate-500">
                  Puedes editar código APU, descripción y unidad antes de incluir
                </span>
              </div>

              <div className="max-h-[42vh] overflow-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-2 py-2 text-left">Código</th>
                      <th className="px-2 py-2 text-left">Partida / Zona / Parciales</th>
                      <th className="px-2 py-2 text-right">Cantidad</th>
                      <th className="px-2 py-2 text-center">Und</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                      <tr key={row.key} className="hover:bg-blue-50/40">
                        <td className="px-2 py-2 align-top">
                          <input
                            type="text"
                            value={row.cod_par || ''}
                            onChange={(e) => setOverride(row.key, 'cod_par', e.target.value)}
                            placeholder="Auto"
                            className="w-20 rounded border border-slate-300 px-1.5 py-1 text-[10px] font-mono"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <div className="mb-0.5 text-[9px] font-extrabold tracking-wide text-blue-700 uppercase">
                            {row.subzone}
                          </div>
                          <input
                            type="text"
                            value={row.description}
                            onChange={(e) => setOverride(row.key, 'description', e.target.value)}
                            className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-900 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none"
                          />
                          <div className="px-1 text-[10px] text-slate-500">{row.formula}</div>
                          {(row.partials?.length > 0 || row.breakdown?.length > 0) && (
                            <details className="mx-1 mt-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] text-slate-700">
                              <summary className="cursor-pointer font-bold select-none">
                                Parciales y desglose ({row.partials?.length || 0})
                              </summary>
                              <div className="mt-1 space-y-0.5 font-mono">
                                {row.partials?.map((p) => (
                                  <div key={p.id}>
                                    • {p.description}: {p.formula} ={' '}
                                    <span className="font-bold">{p.partial}</span>
                                  </div>
                                ))}
                                {row.breakdown?.map((line) => (
                                  <div key={`${row.key}-${line.label}`} className="text-blue-900">
                                    ▸ <span className="font-bold">{line.label}:</span> {line.expression} ={' '}
                                    <span className="font-bold">{line.value}</span>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right align-top font-mono font-bold text-slate-900">
                          {row.quantity.toLocaleString('es-VE', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-2 text-center align-top">
                          <input
                            type="text"
                            value={row.unit}
                            onChange={(e) => setOverride(row.key, 'unit', e.target.value)}
                            className="w-12 rounded border border-slate-300 px-1 py-1 text-center text-[10px] font-bold"
                          />
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                          <ShieldAlert className="mx-auto mb-1 h-5 w-5 text-amber-500" />
                          Ingresa una longitud mayor a 0 para generar el cómputo del muro en cantilíver.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <span className="text-xs font-medium text-slate-600">
            Se generarán <strong>{rows.length}</strong> partidas detalladas listas para presupuestar en la planilla.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={!rows.length || resolving}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{resolving ? 'Buscando APUs en catálogo...' : 'Incluir en planilla'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
