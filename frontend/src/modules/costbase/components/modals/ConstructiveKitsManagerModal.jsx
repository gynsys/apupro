import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Save,
  Trash2,
  Play,
  Search,
  Layers,
  CheckCircle2,
  Sparkles,
  Loader2,
  Database,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { budgetService } from '../../../../services/budgetService';
import { costbaseDatabaseService } from '../../../../services/costbaseDatabaseService';
import { useCostbaseSearch } from '../../hooks/useCostbaseSearch';
import BudgetSearchModal from '../../../../pages/admin/budget_worksheet/BudgetSearchModal';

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

const CATEGORIES = [
  'Todos',
  'Estructura',
  'Albañilería y Acabados',
  'Hidrosanitaria',
  'Eléctrica y Clima',
  'Vialidad y Drenajes',
  'Preliminares',
  'Patología Estructural',
];

const EMPTY_RULE = {
  chapter_code: 'E4',
  chapter_title: 'OBRAS ARQUITECTONICAS',
  description: '',
  unit: 'm2',
  qty_formula: 'net_area',
  calc_template: '{area_src} = {qty:.2f}',
  reason: '',
  preferred_codes: [],
  condition: 'always',
  is_complementary: false,
  quantity_estimated_if_default: true,
};

function inferChapterCode(item) {
  const code = String(item?.CovPar || item?.CodPar || '').trim().toUpperCase();
  const raw = String(item?.CodPar || '').trim().toUpperCase();
  const desc = String(item?.Descri || '').toUpperCase();
  if (desc.includes('TRANSPORTE') || desc.includes('BOTE DE ESCOMBROS') || code.startsWith('E9') || raw.startsWith('CPT') || raw.startsWith('V27E22') || raw === 'EOP245') return 'E9';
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

function buildRuleFromCatalogItem(item) {
  const chapterCode = inferChapterCode(item);
  const u = String(item?.UniPar || 'und').trim();
  const uLow = u.toLowerCase();
  let qty_formula = '1.0';
  let calc_template = `{qty:.2f} ${u}`;
  if (uLow === 'm2') { qty_formula = 'net_area'; calc_template = '{area_src} = {qty:.2f} m²'; }
  else if (uLow === 'm3') { qty_formula = 'net_area * 0.15'; calc_template = '{net_area:.2f} m² × 0.15m = {qty:.2f} m³'; }
  else if (uLow === 'm3xkm' || uLow === 'm3.km') { qty_formula = 'net_area * 0.15 * 1.30 * 15.0'; calc_template = 'Vol suelto × 15 km = {qty:.2f} m3xkm'; }
  else if (uLow === 'm') { qty_formula = 'perimeter'; calc_template = 'Long. = {qty:.2f} ml'; }
  else if (uLow === 'kgf') { qty_formula = 'net_area * 3.0'; calc_template = '{net_area:.2f} m² × 3.0 kgf/m² = {qty:.2f} kgf'; }
  else if (uLow === 'vje') { qty_formula = 'max(1.0, round(net_area / 45.0))'; calc_template = 'Viajes estimados = {qty:.0f} vje'; }
  else if (['und', 'pza', 'pto', 'sg', 'jgo'].includes(uLow)) { qty_formula = 'count'; calc_template = `{qty:.0f} ${uLow}`; }
  return {
    chapter_code: chapterCode,
    chapter_title: CHAPTER_TITLES[chapterCode] || 'OBRAS COMPLEMENTARIAS',
    description: String(item?.Descri || '').toUpperCase().trim(),
    unit: u,
    qty_formula,
    calc_template,
    reason: `Partida vinculada desde BD (${item?.CodPar})`,
    preferred_codes: [String(item?.CodPar || '').trim()].filter(Boolean),
    condition: 'always',
    is_complementary: false,
    quantity_estimated_if_default: true,
  };
}

export default function ConstructiveKitsManagerModal({ isOpen, onClose }) {
  const [kits, setKits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todos');
  const [selectedId, setSelectedId] = useState(null);
  const [isNewMode, setIsNewMode] = useState(false);
  const [draft, setDraft] = useState(null);
  const [paramsText, setParamsText] = useState('{}');
  const [testResult, setTestResult] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTargetRuleIdx, setPickerTargetRuleIdx] = useState(null);
  const [databases, setDatabases] = useState([{ id: 'master', name: 'Base Maestra' }]);
  const [activeSearchDb, setActiveSearchDb] = useState({ id: 'master', name: 'Base Maestra' });

  const catalogSearch = useCostbaseSearch({
    databaseId: activeSearchDb?.id || 'master',
    limit: 30,
    autoSearch: pickerOpen,
    debounceMs: 280,
  });

  const selectKit = (kit, newFlag = false) => {
    setIsNewMode(newFlag);
    setSelectedId(kit.kit_id);
    setDraft(JSON.parse(JSON.stringify(kit)));
    setParamsText(JSON.stringify(kit.default_params || {}, null, 2));
    setTestResult(null);
    setPickerTargetRuleIdx(null);
  };

  const loadKits = async (keepSelectedId = null) => {
    try {
      setLoading(true);
      const data = await budgetService.listConstructiveKits();
      const rows = data.kits || [];
      setKits(rows);
      const targetId = keepSelectedId || selectedId || (rows[0]?.kit_id ?? null);
      const found = rows.find((k) => k.kit_id === targetId) || rows[0];
      if (found) {
        selectKit(found, false);
      }
    } catch (err) {
      toast.error(err.message || 'No se pudieron cargar los kits');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    loadKits();
    costbaseDatabaseService.getAll().then((res) => {
      const rows = Array.isArray(res?.databases) ? res.databases : [];
      const list = rows.some((d) => d.id === 'master')
        ? rows
        : [{ id: 'master', name: 'Base Maestra' }, ...rows];
      setDatabases(list);
    }).catch(() => {});
  }, [isOpen]);

  const handleStartNew = () => {
    const newKit = {
      kit_id: 'nuevo_kit_' + String(kits.length + 1),
      name: 'Nuevo Elemento Constructivo',
      category: 'Estructura',
      sheet_name: `Kit_${kits.length + 1}`,
      description: '',
      is_active: true,
      sort_order: kits.length + 1,
      default_params: { area_m2: 20.0 },
      items_template: [{ ...EMPTY_RULE }],
    };
    selectKit(newKit, true);
  };

  const filteredKits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return kits.filter((k) => {
      if (categoryFilter !== 'Todos' && k.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        k.name.toLowerCase().includes(q) ||
        k.kit_id.toLowerCase().includes(q) ||
        (k.category || '').toLowerCase().includes(q)
      );
    });
  }, [kits, searchTerm, categoryFilter]);

  const handleCatalogPick = (item) => {
    const code = String(item?.CodPar || '').trim();
    if (!code) return;
    if (pickerTargetRuleIdx !== null && pickerTargetRuleIdx >= 0) {
      setDraft((prev) => {
        const items = [...(prev.items_template || [])];
        const current = items[pickerTargetRuleIdx];
        if (!current) return prev;
        const existing = Array.isArray(current.preferred_codes)
          ? current.preferred_codes
          : String(current.preferred_codes || '').split(',').map((s) => s.trim()).filter(Boolean);
        const nextCodes = existing.includes(code) ? existing : [code, ...existing];
        const nextRule = { ...current, preferred_codes: nextCodes };
        if (!current.description?.trim()) {
          const ch = inferChapterCode(item);
          nextRule.chapter_code = ch;
          nextRule.chapter_title = CHAPTER_TITLES[ch] || nextRule.chapter_title;
          nextRule.description = String(item.Descri || '').toUpperCase().trim();
          nextRule.unit = String(item.UniPar || current.unit).trim();
        }
        items[pickerTargetRuleIdx] = nextRule;
        return { ...prev, items_template: items };
      });
      toast.success(`Código ${code} vinculado a Partida #${pickerTargetRuleIdx + 1}`);
      setPickerOpen(false);
      setPickerTargetRuleIdx(null);
      return;
    }

    setDraft((prev) => ({
      ...prev,
      items_template: [...(prev.items_template || []), buildRuleFromCatalogItem(item)],
    }));
    toast.success(`Partida "${code}" agregada al kit (recuerda Guardar Kit)`);
  };

  const handleRuleChange = (idx, field, value) => {
    setDraft((prev) => {
      const next = { ...prev, items_template: [...(prev.items_template || [])] };
      const updated = { ...next.items_template[idx], [field]: value };
      if (field === 'chapter_code') {
        updated.chapter_title = CHAPTER_TITLES[value] || updated.chapter_title;
      }
      next.items_template[idx] = updated;
      return next;
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    let parsedParams = {};
    try {
      parsedParams = JSON.parse(paramsText || '{}');
    } catch {
      toast.error('El JSON de Parámetros por Defecto tiene un error de sintaxis');
      return;
    }

    const payload = {
      ...(isNewMode ? { kit_id: draft.kit_id.trim().toLowerCase() } : {}),
      name: draft.name,
      category: draft.category,
      sheet_name: (draft.sheet_name || draft.kit_id).slice(0, 31),
      description: draft.description || '',
      is_active: Boolean(draft.is_active),
      sort_order: Number(draft.sort_order || 100),
      default_params: parsedParams,
      items_template: (draft.items_template || []).map((r) => ({
        ...r,
        preferred_codes: Array.isArray(r.preferred_codes)
          ? r.preferred_codes
          : String(r.preferred_codes || '')
              .split(',')
              .map((c) => c.trim())
              .filter(Boolean),
      })),
    };

    try {
      setSaving(true);
      await budgetService.saveConstructiveKit(draft.kit_id, payload, isNewMode);
      toast.success(isNewMode ? 'Kit creado correctamente' : 'Kit actualizado');
      await loadKits(draft.kit_id);
    } catch (err) {
      toast.error(err.message || 'Error al guardar kit');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft || isNewMode) return;
    if (!window.confirm(`¿Eliminar el kit "${draft.name}" (${draft.kit_id})?`)) return;
    try {
      setSaving(true);
      await budgetService.deleteConstructiveKit(draft.kit_id);
      toast.success('Kit eliminado');
      await loadKits(null);
    } catch (err) {
      toast.error(err.message || 'Error al eliminar kit');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!draft || isNewMode) {
      toast('Guarda el kit primero para probarlo contra la BD', { icon: 'ℹ️' });
      return;
    }
    let parsedParams = {};
    try {
      parsedParams = JSON.parse(paramsText || '{}');
    } catch {
      toast.error('JSON de parámetros inválido');
      return;
    }
    try {
      setTesting(true);
      const res = await budgetService.testConstructiveKit(draft.kit_id, {
        params: parsedParams,
        work_type: 'rehab',
        include_complementary: true,
        database_id: 'master',
      });
      setTestResult(res.items || []);
    } catch (err) {
      toast.error(err.message || 'Error al probar kit');
    } finally {
      setTesting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
      <div className="w-full max-w-6xl h-[92dvh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-violet-500/20 text-violet-300 border border-violet-400/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                Catálogo de Kits Constructivos COVENIN
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-600/40 text-violet-200">
                  {kits.length} kits
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Edita partidas acopladas, fórmulas de metrado y códigos preferidos de Base Maestra (0 deploys)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Sidebar list */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50 flex flex-col shrink-0 max-h-60 md:max-h-none">
            <div className="p-3 space-y-2 border-b border-slate-200">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar kit..."
                    className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-violet-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Nuevo
                </button>
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full text-xs bg-white border border-slate-300 rounded-lg px-2 py-1.5"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70">
              {loading && (
                <div className="p-4 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Cargando kits...
                </div>
              )}
              {filteredKits.map((k) => {
                const active = !isNewMode && selectedId === k.kit_id;
                return (
                  <button
                    key={k.kit_id}
                    type="button"
                    onClick={() => selectKit(k, false)}
                    className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer ${
                      active ? 'bg-violet-50 border-l-4 border-l-violet-600' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 truncate">{k.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                          k.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {k.is_active ? 'Activo' : 'Off'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center justify-between mt-0.5">
                      <span className="font-mono">{k.kit_id}</span>
                      <span>{(k.items_template || []).length} part.</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor panel */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white">
            {draft ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.is_active)}
                        onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
                        className="rounded border-slate-300 text-violet-600"
                      />
                      Kit Activo en IA
                    </label>
                    {!isNewMode && (
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={saving}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTest}
                      disabled={testing || isNewMode}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      Probar en Base Maestra
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Guardar Kit
                    </button>
                  </div>
                </div>

                {/* Metadata grid */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">ID Técnico</label>
                    <input
                      type="text"
                      value={draft.kit_id}
                      disabled={!isNewMode}
                      onChange={(e) => setDraft({ ...draft, kit_id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nombre Visible</label>
                    <input
                      type="text"
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Categoría</label>
                    <select
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Default params */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Parámetros Geométricos y Supuestos por Defecto (JSON)
                  </label>
                  <textarea
                    rows={3}
                    value={paramsText}
                    onChange={(e) => setParamsText(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:border-violet-500"
                  />
                </div>

                {/* Items template */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-800">
                      Partidas Acopladas del Kit ({(draft.items_template || []).length})
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPickerTargetRuleIdx(null);
                          setPickerOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 cursor-pointer"
                      >
                        <Database className="w-3.5 h-3.5" />
                        Buscar e Incluir de BD
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            items_template: [...(prev.items_template || []), { ...EMPTY_RULE }],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg border border-violet-200 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Partida Manual
                      </button>
                    </div>
                  </div>

                  <BudgetSearchModal
                    isOpen={pickerOpen}
                    onClose={() => {
                      setPickerOpen(false);
                      setPickerTargetRuleIdx(null);
                    }}
                    activeDatabase={activeSearchDb}
                    setActiveDatabase={setActiveSearchDb}
                    databases={databases}
                    showAiOption={false}
                    showSharedOption={false}
                    showBudgetSelector={false}
                    modalTitle={
                      pickerTargetRuleIdx !== null
                        ? `Vincular código BD a Partida #${pickerTargetRuleIdx + 1}`
                        : 'Buscar e Incluir Partida al Kit'
                    }
                    includeButtonLabel={
                      pickerTargetRuleIdx !== null ? 'Vincular' : 'Agregar al Kit'
                    }
                    zIndexClass="z-[100010]"
                    searchQuery={catalogSearch.searchQuery}
                    setSearchQuery={catalogSearch.setSearchQuery}
                    searchCovenin={catalogSearch.searchCovenin}
                    setSearchCovenin={catalogSearch.setSearchCovenin}
                    searchDesc={catalogSearch.searchDesc}
                    setSearchDesc={catalogSearch.setSearchDesc}
                    searchInsumos={catalogSearch.searchInsumos}
                    setSearchInsumos={catalogSearch.setSearchInsumos}
                    searching={catalogSearch.isSearching}
                    searchDatabase={catalogSearch.forceSearch}
                    totalSearchResults={catalogSearch.totalResults}
                    searchResults={catalogSearch.results}
                    hasMoreSearchResults={catalogSearch.hasMore}
                    loadMoreSearchResults={catalogSearch.loadMore}
                    onAddItem={handleCatalogPick}
                  />

                  <div className="space-y-2">
                    {(draft.items_template || []).map((rule, idx) => (
                      <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-2">
                            <select
                              value={rule.chapter_code}
                              onChange={(e) => handleRuleChange(idx, 'chapter_code', e.target.value)}
                              className="w-full px-2 py-1 text-xs font-semibold border border-slate-300 rounded bg-white"
                            >
                              {Object.keys(CHAPTER_TITLES).map((cc) => (
                                <option key={cc} value={cc}>{cc}</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-span-8">
                            <input
                              type="text"
                              value={rule.description}
                              onChange={(e) => handleRuleChange(idx, 'description', e.target.value)}
                              placeholder="Descripción COVENIN en MAYÚSCULAS"
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            />
                          </div>
                          <div className="col-span-2 flex items-center gap-1">
                            <input
                              type="text"
                              value={rule.unit}
                              onChange={(e) => handleRuleChange(idx, 'unit', e.target.value)}
                              placeholder="Und"
                              className="w-full px-2 py-1 text-xs text-center border border-slate-300 rounded bg-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  items_template: prev.items_template.filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                              title="Quitar partida"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500">Fórmula Cantidad</label>
                            <input
                              type="text"
                              value={rule.qty_formula}
                              onChange={(e) => handleRuleChange(idx, 'qty_formula', e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500">Códigos Preferidos BD (coma)</label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={Array.isArray(rule.preferred_codes) ? rule.preferred_codes.join(', ') : (rule.preferred_codes || '')}
                                onChange={(e) => handleRuleChange(idx, 'preferred_codes', e.target.value)}
                                placeholder="Ej: M342010113, CP0002"
                                className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setPickerTargetRuleIdx(idx);
                                  setPickerOpen(true);
                                }}
                                title="Buscar código en la Base de Datos para esta partida"
                                className="px-2 py-1 text-[10px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded shrink-0 cursor-pointer"
                              >
                                <Search className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500">Condición</label>
                            <input
                              type="text"
                              value={rule.condition || 'always'}
                              onChange={(e) => handleRuleChange(idx, 'condition', e.target.value)}
                              className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          </div>
                          <div className="flex items-end pb-1">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(rule.is_complementary)}
                                onChange={(e) => handleRuleChange(idx, 'is_complementary', e.target.checked)}
                              />
                              Complementaria
                            </label>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live DB test preview */}
                {testResult && (
                  <div className="border border-emerald-200 rounded-xl overflow-hidden">
                    <div className="bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Resultado de Prueba Directa contra Base Maestra (0 consumo IA)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-100 text-slate-600">
                          <tr>
                            <th className="p-2 text-left">Cap.</th>
                            <th className="p-2 text-left">Origen</th>
                            <th className="p-2 text-left">Código</th>
                            <th className="p-2 text-left">Descripción</th>
                            <th className="p-2 text-center">Und</th>
                            <th className="p-2 text-right">Cant.</th>
                            <th className="p-2 text-right">P.U. BD</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {testResult.map((it, i) => (
                            <tr key={i}>
                              <td className="p-2 font-mono">{it.chapter_code}</td>
                              <td className="p-2">
                                {it.origin === 'Catálogo BD' ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">BD</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-semibold">
                                    <Sparkles className="w-3 h-3" /> V4
                                  </span>
                                )}
                              </td>
                              <td className="p-2 font-mono">{it.code}</td>
                              <td className="p-2">{it.description}</td>
                              <td className="p-2 text-center">{it.unit}</td>
                              <td className="p-2 text-right font-semibold">{Number(it.quantity).toFixed(2)}</td>
                              <td className="p-2 text-right">${Number(it.unit_price || 0).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Selecciona un kit de la lista para editarlo o probarlo.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
