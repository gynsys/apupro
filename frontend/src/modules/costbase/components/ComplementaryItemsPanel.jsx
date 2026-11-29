import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Database, Layers, Loader2, PlusCircle, RefreshCw, Square, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import { getComplementarySummary, syncComplementaryItems } from '../services/costbaseService';

export default function ComplementaryItemsPanel({
  targetDatabaseId,
  targetDatabaseName,
  onSyncCompleted,
}) {
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [selectedCategories, setSelectedCategories] = useState(new Set());
  const [tagAsComplementary, setTagAsComplementary] = useState(true);
  const [customCategoryName, setCustomCategoryName] = useState('COMPLEMENTARIOS');

  const isMasterTarget = !targetDatabaseId || targetDatabaseId === 'master' || targetDatabaseId === 'personalizada' || targetDatabaseId === 'compartidos';

  const loadSummary = async () => {
    if (isMasterTarget) {
      setSummary(null);
      return;
    }
    setLoading(true);
    try {
      const data = await getComplementarySummary(targetDatabaseId);
      setSummary(data);
      const allCats = new Set((data?.categories || []).map((c) => c.category));
      setSelectedCategories(allCats);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'No se pudo analizar el diferencial de partidas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetDatabaseId]);

  const categories = summary?.categories || [];

  const selectedCount = useMemo(() => {
    return categories
      .filter((c) => selectedCategories.has(c.category))
      .reduce((acc, c) => acc + Number(c.count || 0), 0);
  }, [categories, selectedCategories]);

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedCategories.size === categories.length) {
      setSelectedCategories(new Set());
    } else {
      setSelectedCategories(new Set(categories.map((c) => c.category)));
    }
  };

  const handleSync = async () => {
    if (isMasterTarget || selectedCount === 0) return;
    setSyncing(true);
    try {
      const res = await syncComplementaryItems({
        target_database_id: targetDatabaseId,
        categories: Array.from(selectedCategories),
        assign_category_name: tagAsComplementary ? (customCategoryName.trim() || 'COMPLEMENTARIOS') : null,
      });
      toast.success(
        `✓ ${Number(res.inserted_items || 0).toLocaleString('es-VE')} partidas complementarias incorporadas sin duplicados (total actual: ${Number(res.target_total || 0).toLocaleString('es-VE')}).`
      );
      await loadSummary();
      if (typeof onSyncCompleted === 'function') {
        onSyncCompleted(res);
      }
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Error al incorporar partidas complementarias.');
    } finally {
      setSyncing(false);
    }
  };

  if (isMasterTarget) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center max-w-2xl mx-auto my-6">
        <Database className="mx-auto text-amber-600 mb-3" size={32} />
        <h3 className="text-base font-bold text-slate-800">Selecciona una Base de Datos Destino</h3>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Actualmente tienes seleccionada <strong>Base Maestra</strong>. Cambia el selector superior a la base que deseas completar
          (por ejemplo, <strong>Noviembre</strong>, <strong>Base Agosto</strong> o cualquier base clonada) para analizar qué partidas le faltan
          e incorporarlas sin duplicar.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            Partidas Complementarias — {targetDatabaseName || targetDatabaseId}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Compara <strong>Base Maestra</strong> contra <strong>{targetDatabaseName || targetDatabaseId}</strong> e incorpora
            únicamente las partidas faltantes (validado por código interno y COVENIN para evitar duplicados) junto con sus APUs e insumos.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSummary}
          disabled={loading || syncing}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Reanalizar diferencial
        </button>
      </div>

      {loading && !summary ? (
        <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
          <Loader2 className="animate-spin text-indigo-600" size={20} />
          Analizando diferencial entre Base Maestra y {targetDatabaseName || targetDatabaseId}...
        </div>
      ) : summary ? (
        <>
          {/* Tarjetas KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">Base Maestra (Origen)</div>
              <div className="text-2xl font-extrabold text-slate-800 mt-1 tabular-nums">
                {Number(summary.master_total || 0).toLocaleString('es-VE')}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">partidas totales</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">{targetDatabaseName || targetDatabaseId} (Actual)</div>
              <div className="text-2xl font-extrabold text-blue-700 mt-1 tabular-nums">
                {Number(summary.target_total || 0).toLocaleString('es-VE')}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">partidas cargadas</div>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="text-[11px] font-bold uppercase text-indigo-700">Diferencial Complementario</div>
              <div className="text-2xl font-extrabold text-indigo-700 mt-1 tabular-nums">
                +{Number(summary.complementary_total || 0).toLocaleString('es-VE')}
              </div>
              <div className="text-xs text-indigo-600 mt-0.5">partidas no presentes en esta base</div>
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-800 text-sm font-semibold">
              ¡Esta base ya cuenta con todas las partidas de la Base Maestra! No hay diferencial pendiente por incorporar.
            </div>
          ) : (
            <>
              {/* Barra de opciones y botón de incorporación */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tagAsComplementary}
                      onChange={(e) => setTagAsComplementary(e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                    />
                    <Tag size={14} className="text-indigo-600" />
                    <span>Asignar categoría al incorporar:</span>
                  </label>
                  {tagAsComplementary && (
                    <input
                      type="text"
                      value={customCategoryName}
                      onChange={(e) => setCustomCategoryName(e.target.value.toUpperCase())}
                      className="px-2.5 py-1 text-xs font-bold border border-indigo-300 rounded-lg bg-white text-indigo-800 w-44 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="COMPLEMENTARIOS"
                    />
                  )}
                  {!tagAsComplementary && (
                    <span className="text-xs text-slate-500 italic">(Se conservará la categoría original de cada partida)</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSync}
                  disabled={syncing || selectedCount === 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all cursor-pointer shrink-0"
                >
                  {syncing ? <Loader2 size={16} className="animate-spin" /> : <PlusCircle size={16} />}
                  <span>
                    {syncing
                      ? 'Incorporando partidas y APUs...'
                      : `Incorporar ${selectedCount.toLocaleString('es-VE')} Partidas (Sin Duplicar)`}
                  </span>
                </button>
              </div>

              {/* Tabla de categorías diferenciales */}
              <div className="rounded-xl border border-slate-200 overflow-x-auto bg-white">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3 w-10 text-center">
                        <button
                          type="button"
                          onClick={toggleAll}
                          className="text-indigo-600 hover:text-indigo-800 cursor-pointer"
                          title="Seleccionar / deseleccionar todas"
                        >
                          {selectedCategories.size === categories.length ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                      </th>
                      <th className="p-3">Categoría Origen</th>
                      <th className="p-3 text-right">Faltantes</th>
                      <th className="p-3 text-right">Codificadas</th>
                      <th className="p-3 text-right">Sin Código (S/C)</th>
                      <th className="p-3">Ejemplos del diferencial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categories.map((cat) => {
                      const checked = selectedCategories.has(cat.category);
                      return (
                        <tr
                          key={cat.category}
                          onClick={() => toggleCategory(cat.category)}
                          className={`cursor-pointer transition-colors ${checked ? 'bg-indigo-50/40 hover:bg-indigo-50/70' : 'hover:bg-slate-50 opacity-65'}`}
                        >
                          <td className="p-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="w-4 h-4 accent-indigo-600 rounded pointer-events-none"
                            />
                          </td>
                          <td className="p-3 font-bold text-slate-800 whitespace-nowrap">{cat.category}</td>
                          <td className="p-3 text-right font-mono font-extrabold text-indigo-700">{cat.count.toLocaleString('es-VE')}</td>
                          <td className="p-3 text-right font-mono text-slate-600">{cat.coded_count.toLocaleString('es-VE')}</td>
                          <td className="p-3 text-right font-mono text-slate-500">{cat.uncoded_count.toLocaleString('es-VE')}</td>
                          <td className="p-3 text-slate-600 max-w-md">
                            <div className="flex flex-wrap gap-1.5">
                              {(cat.samples || []).map((s, idx) => (
                                <span
                                  key={`${s.cod_par}-${idx}`}
                                  className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-mono truncate max-w-[260px]"
                                  title={`${s.cov_par}: ${s.descri}`}
                                >
                                  {s.cov_par}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
