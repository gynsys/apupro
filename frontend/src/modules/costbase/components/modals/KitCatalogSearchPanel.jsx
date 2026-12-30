import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Search,
  Database,
  Plus,
  Link2,
  X,
  Loader2,
  Check,
  Replace,
} from 'lucide-react';
import { budgetService } from '../../../../services/budgetService';
import { costbaseDatabaseService } from '../../../../services/costbaseDatabaseService';

const CHAPTER_CHIPS = [
  { label: 'Todos', value: '' },
  { label: 'E1 Prelim.', value: 'E1' },
  { label: 'E2 Tierra', value: 'E2' },
  { label: 'E3 Estruct.', value: 'E3' },
  { label: 'E4 Arq.', value: 'E4' },
  { label: 'E5 Eléct.', value: 'E5' },
  { label: 'E6 Sanit.', value: 'E6' },
  { label: 'E8 Vialidad', value: 'E8' },
  { label: 'E9 Transp.', value: 'E9' },
];

const CHAPTER_TITLES = {
  E1: 'OBRAS PRELIMINARES',
  E2: 'MOVIMIENTO DE TIERRA',
  E3: 'ESTRUCTURAS',
  E4: 'OBRAS ARQUITECTONICAS',
  E5: 'INSTALACIONES ELECTRICAS',
  E6: 'INSTALACIONES SANITARIAS',
  E8: 'VIALIDAD Y OBRAS EXTERIORES',
  E9: 'TRANSPORTES',
};

/**
 * Infiere el capítulo COVENIN (E1..E9) a partir del código y descripción de BD.
 */
export function inferChapterCode(item) {
  const code = String(item?.CovPar || item?.CodPar || '').trim().toUpperCase();
  const raw = String(item?.CodPar || '').trim().toUpperCase();
  const desc = String(item?.Descri || '').toUpperCase();

  if (desc.includes('TRANSPORTE') || desc.includes('BOTE DE ESCOMBROS') || code.startsWith('E9') || raw.startsWith('CPT') || raw.startsWith('V27E22') || raw === 'EOP245') {
    return 'E9';
  }
  const direct = code.match(/^E([1-9])/);
  if (direct) return `E${direct[1]}`;

  const mMatch = code.match(/^M([1-9])/);
  if (mMatch) {
    if (code.startsWith('M319') || code.startsWith('M801') || code.startsWith('M803')) return 'E8';
    if (code.startsWith('M31')) return 'E2';
    if (code.startsWith('M802')) return 'E3';
    return `E${mMatch[1]}`;
  }

  if (raw.startsWith('CMT') || desc.includes('EXCAVACION') || desc.includes('COMPACTACION') || desc.includes('PRESTAMO')) return 'E2';
  if (raw.startsWith('CBA') || raw.startsWith('CPA') || raw.startsWith('EP1') || raw.startsWith('C')) return 'E8';
  if (raw.startsWith('EIA') || raw.startsWith('EIL') || raw.startsWith('EIP') || raw.startsWith('EII')) return 'E5';
  if (raw.startsWith('EST') || raw.startsWith('ESA') || raw.startsWith('EIN')) return 'E6';
  if (raw.startsWith('EOP')) return 'E1';
  return 'E4';
}

/**
 * Sugiere una fórmula y plantilla de cómputo válida para el evaluador AST del kit según unidad BD.
 */
export function inferFormulaForUnit(unit) {
  const u = String(unit || '').trim().toLowerCase();
  if (u === 'm2') {
    return { qty_formula: 'net_area', calc_template: '{area_src} = {qty:.2f} m²' };
  }
  if (u === 'm3') {
    return { qty_formula: 'net_area * 0.15', calc_template: '{net_area:.2f} m² × 0.15m = {qty:.2f} m³' };
  }
  if (u === 'm3xkm' || u === 'm3.km') {
    return { qty_formula: 'net_area * 0.15 * 1.30 * 15.0', calc_template: 'Vol suelto × 15 km = {qty:.2f} m3xkm' };
  }
  if (u === 'm') {
    return { qty_formula: 'perimeter', calc_template: 'Long. = {qty:.2f} ml' };
  }
  if (u === 'kgf') {
    return { qty_formula: 'net_area * 3.0', calc_template: '{net_area:.2f} m² × 3.0 kgf/m² = {qty:.2f} kgf' };
  }
  if (u === 'vje') {
    return { qty_formula: 'max(1.0, round(net_area / 45.0))', calc_template: 'Viajes estimados = {qty:.0f} vje' };
  }
  if (['und', 'pza', 'pto', 'sg', 'jgo'].includes(u)) {
    return { qty_formula: 'count', calc_template: '{qty:.0f} ' + u };
  }
  return { qty_formula: '1.0', calc_template: '{qty:.2f} ' + (unit || 'und') };
}

export default function KitCatalogSearchPanel({
  isOpen,
  onClose,
  targetRuleIndex = null,
  targetRuleDescription = '',
  existingCodes,
  onAddPartida,
  onLinkCode,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [coveninFilter, setCoveninFilter] = useState('');
  const [databaseId, setDatabaseId] = useState('master');
  const [databases, setDatabases] = useState([{ id: 'master', name: 'Base Maestra' }]);
  const [onlyCoded, setOnlyCoded] = useState(false);
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    let active = true;
    costbaseDatabaseService
      .getAll()
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.databases) ? res.databases : [];
        const hasMaster = rows.some((d) => d.id === 'master');
        const list = hasMaster ? rows : [{ id: 'master', name: 'Base Maestra' }, ...rows];
        setDatabases(list);
      })
      .catch(() => {
        // Fallback silencioso a Base Maestra
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (targetRuleIndex !== null && targetRuleDescription) {
      // Pre-cargar primeras palabras clave si se abrió desde una regla específica
      const cleaned = targetRuleDescription
        .replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 4)
        .join(' ');
      if (cleaned) setSearchQuery(cleaned);
    }
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [isOpen, targetRuleIndex]);

  const executeSearch = useCallback(
    async (qText, covText, dbId, codedOnly) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError('');
      try {
        const data = await budgetService.searchCatalogPartidas({
          search: qText,
          covenin: covText,
          databaseId: dbId,
          onlyCoded: codedOnly,
          limit: 30,
          signal: controller.signal,
        });
        setResults(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.total || 0));
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Error consultando la base de datos');
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => {
      executeSearch(searchQuery, coveninFilter, databaseId, onlyCoded);
    }, 260);
    return () => clearTimeout(timer);
  }, [isOpen, searchQuery, coveninFilter, databaseId, onlyCoded, executeSearch]);

  if (!isOpen) return null;

  const isLinkMode = targetRuleIndex !== null && targetRuleIndex >= 0;

  const buildSuggestedRule = (item) => {
    const chCode = inferChapterCode(item);
    const { qty_formula, calc_template } = inferFormulaForUnit(item.UniPar);
    return {
      chapter_code: chCode,
      chapter_title: CHAPTER_TITLES[chCode] || 'OBRAS COMPLEMENTARIAS',
      description: String(item.Descri || '').toUpperCase().trim(),
      unit: String(item.UniPar || 'und').trim(),
      qty_formula,
      calc_template,
      reason: `Partida vinculada desde BD (${item.CodPar})`,
      preferred_codes: [String(item.CodPar || '').trim()].filter(Boolean),
      condition: 'always',
      is_complementary: false,
      quantity_estimated_if_default: true,
    };
  };

  return (
    <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-3.5 space-y-3 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-600 text-white">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-indigo-950">
              {isLinkMode
                ? `Vincular código de BD a Partida #${targetRuleIndex + 1}`
                : 'Buscador Directo de Partidas en Base de Datos'}
            </h4>
            <p className="text-[11px] text-indigo-700">
              {isLinkMode
                ? 'Haz clic en "Vincular código" para añadir el código BD sin salir del editor.'
                : 'Busca por descripción o código (ej: piedra picada, préstamo, transporte, compactación) e inclúyelas con 1 clic.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg border border-slate-200 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Cerrar buscador
        </button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-6 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Descripción o código (ej: piedra picada, préstamo, transporte...)"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="sm:col-span-3">
          <input
            type="text"
            value={coveninFilter}
            onChange={(e) => setCoveninFilter(e.target.value)}
            placeholder="Prefijo Cód. (ej: M319, E8)"
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={databaseId}
            onChange={(e) => setDatabaseId(e.target.value)}
            className="w-full px-2 py-1.5 text-xs bg-white border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500"
          >
            {databases.map((db) => (
              <option key={db.id} value={db.id}>
                {db.name || db.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Chapter quick chips & coded filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {CHAPTER_CHIPS.map((chip) => {
            const active = coveninFilter.toUpperCase() === chip.value;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setCoveninFilter(chip.value)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyCoded}
            onChange={(e) => setOnlyCoded(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Solo codificadas
        </label>
      </div>

      {/* Results list */}
      <div className="bg-white border border-indigo-100 rounded-lg overflow-hidden">
        <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {loading
              ? 'Buscando en catálogo...'
              : `${results.length} mostradas de ${total.toLocaleString('es-VE')} coincidencias`}
          </span>
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />}
        </div>

        {error && (
          <div className="p-3 text-xs text-rose-600 bg-rose-50">{error}</div>
        )}

        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
          {!loading && results.length === 0 && !error && (
            <div className="p-4 text-center text-xs text-slate-400">
              No se encontraron partidas con ese criterio. Prueba con otras palabras o quita el filtro de capítulo.
            </div>
          )}

          {results.map((item) => {
            const cod = String(item.CodPar || '').trim();
            const cov = String(item.CovPar || '').trim();
            const pu = Number(item.PreUni || 0);
            const alreadyInKit = existingCodes?.has(cod);

            return (
              <div
                key={cod}
                className="px-3 py-2 hover:bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-slate-900 text-white rounded">
                      {cod}
                    </span>
                    {cov && cov !== cod && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200 rounded">
                        {cov}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-700 rounded">
                      {item.UniPar || 'und'}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                        pu > 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      PU: ${pu.toFixed(2)}
                    </span>
                    {alreadyInKit && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded">
                        <Check className="w-3 h-3" /> En el kit
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-800 leading-snug">
                    {item.Descri}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isLinkMode ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onLinkCode?.(targetRuleIndex, item, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer"
                        title="Agrega este código a Códigos Preferidos BD sin cambiar tu fórmula"
                      >
                        <Link2 className="w-3 h-3" /> Vincular código
                      </button>
                      <button
                        type="button"
                        onClick={() => onLinkCode?.(targetRuleIndex, item, true)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                        title="Vincula el código y reemplaza descripción, capítulo y unidad de la fila"
                      >
                        <Replace className="w-3 h-3" /> Usar Desc+Cód
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddPartida?.(item, buildSuggestedRule(item))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar al Kit
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
