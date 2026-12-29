import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Database,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useDatabaseContext } from '../../contexts/DatabaseContext';
import { budgetService } from '../../services/budgetService';
import DecimalInput from '../DecimalInput';

export default function AiScopeBudgetPanel({
  mode = 'create',
  budgetId = null,
  budgetSettings = {},
  onBudgetNameSuggested,
  onSuccess,
  onCancel,
}) {
  const { databases = [], activeDatabase } = useDatabaseContext() || {};
  const catalogDatabases = useMemo(() => {
    const filtered = databases.filter(
      (db) => db && db.id !== 'compartidos' && db.id !== 'personalizada'
    );
    if (filtered.length > 0) return filtered;
    return [{ id: 'master', name: 'Base Maestra (Defecto)', is_master: true }];
  }, [databases]);

  const defaultDbId =
    activeDatabase?.id && activeDatabase.id !== 'personalizada' && activeDatabase.id !== 'compartidos'
      ? activeDatabase.id
      : catalogDatabases[0]?.id || 'master';

  const [step, setStep] = useState('prompt'); // 'prompt' | 'preview'
  const [prompt, setPrompt] = useState('');
  const [databaseId, setDatabaseId] = useState(defaultDbId);
  const [workType, setWorkType] = useState('auto'); // 'auto' | 'rehab' | 'new'
  const [includeComplementary, setIncludeComplementary] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [items, setItems] = useState([]);
  const [projectTitle, setProjectTitle] = useState(budgetSettings?.name || '');

  const stats = useMemo(() => {
    const partItems = items.filter((it) => !it.is_chapter && it.included);
    let dbCount = 0;
    let rmCount = 0;
    let eCount = 0;
    let llmCount = 0;

    for (const it of partItems) {
      if (it.selected_cod_par) {
        dbCount += 1;
        if (it.match_source === 'db_rm' || it.match_source === 'db_rm_fallback') {
          rmCount += 1;
        } else {
          eCount += 1;
        }
      } else {
        llmCount += 1;
      }
    }

    return {
      totalSelected: partItems.length,
      dbCount,
      rmCount,
      eCount,
      llmCount,
    };
  }, [items]);

  const quota = previewData?.quota || { is_unlimited: true, remaining: null };
  const exceedsQuota =
    !quota.is_unlimited && quota.remaining !== null && stats.llmCount > quota.remaining;

  const handleAnalyze = async () => {
    if (!prompt.trim() || prompt.trim().length < 10) {
      toast.error('Describe con más detalle las actividades de la obra');
      return;
    }

    try {
      setAnalyzing(true);
      const data = await budgetService.previewAiScopeBudget({
        prompt: prompt.trim(),
        work_type: workType,
        database_id: databaseId || 'master',
        include_complementary: includeComplementary,
      });

      setPreviewData(data);
      setItems(data.items || []);
      if (!budgetSettings?.name?.trim() && data.suggested_budget_name) {
        setProjectTitle(data.suggested_budget_name);
        if (onBudgetNameSuggested) onBudgetNameSuggested(data.suggested_budget_name);
      } else if (budgetSettings?.name?.trim()) {
        setProjectTitle(budgetSettings.name.trim());
      }
      setStep('preview');
    } catch (error) {
      toast.error(error?.message || 'Error al analizar la descripción de la obra');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleToggleItem = (row) => {
    setItems((prev) =>
      prev.map((it) => (it.row === row ? { ...it, included: !it.included } : it))
    );
  };

  const handleQuantityChange = (row, val) => {
    const qty = Math.max(0, Number(val) || 0);
    setItems((prev) =>
      prev.map((it) => (it.row === row ? { ...it, quantity: qty, quantity_estimated: false } : it))
    );
  };

  const handleCandidateChange = (row, codParValue) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.row !== row) return it;
        if (!codParValue) {
          return {
            ...it,
            selected_cod_par: null,
            code: 'S/C',
            cov_par: 'S/C',
            description: it.original_prompt_description || it.description,
            unit_price: 0,
            match_source: 'ai_v4',
            consumes_llm: true,
          };
        }
        const cand = (it.candidates || []).find((c) => c.cod_par === codParValue);
        if (!cand) return it;
        const prefix = (cand.prefix_type || '').toUpperCase();
        const isRm = prefix === 'R' || prefix === 'M';
        return {
          ...it,
          selected_cod_par: cand.cod_par,
          code: cand.cod_par,
          cov_par: cand.cov_par || cand.cod_par,
          description: cand.description,
          unit: cand.unit || it.unit,
          unit_price: Number(cand.unit_price || 0),
          performance: Number(cand.performance || 1),
          match_source: isRm ? 'db_rm' : 'db_e_fallback',
          consumes_llm: false,
        };
      })
    );
  };

  const handleCommit = async () => {
    if (stats.totalSelected === 0) {
      toast.error('Selecciona al menos una partida');
      return;
    }
    if (exceedsQuota) {
      toast.error(
        `Necesitas ${stats.llmCount} APUs con IA y solo tienes ${quota.remaining} disponibles.`
      );
      return;
    }

    const finalName =
      (projectTitle || '').trim() ||
      (budgetSettings?.name || '').trim() ||
      previewData?.suggested_budget_name ||
      'Presupuesto Generado con IA';

    try {
      setCommitting(true);
      const res = await budgetService.commitAiScopeBudget({
        mode,
        budget_id: budgetId,
        budget_name: finalName,
        project_name: finalName,
        client_name: budgetSettings?.client_name || null,
        company_name: budgetSettings?.company_name || null,
        company_rif: budgetSettings?.company_rif || null,
        currency: budgetSettings?.currency || 'USD',
        exchange_rate: Number(budgetSettings?.exchange_rate || 1),
        fcas_percent: Number(budgetSettings?.fcas_percent ?? 417),
        labor_bonus: Number(budgetSettings?.labor_bonus ?? 0),
        admin_percent: Number(budgetSettings?.admin_percent ?? 15),
        profit_percent: Number(budgetSettings?.profit_percent ?? 10),
        iva_percent: Number(budgetSettings?.iva_percent ?? 16),
        work_type: previewData?.effective_work_type || 'rehab',
        database_id: databaseId || 'master',
        items: items.map((it) => ({
          row: it.row,
          is_chapter: Boolean(it.is_chapter),
          included: Boolean(it.included),
          code: it.code || '',
          cov_par: it.cov_par || '',
          description: it.description,
          unit: it.unit || 'und',
          quantity: Number(it.quantity || 0),
          performance: Number(it.performance || 1),
          selected_cod_par: it.selected_cod_par || null,
        })),
      });

      toast.success(res.message || 'Presupuesto creado con éxito');
      if (onSuccess) {
        onSuccess({ id: res.budget_id, ...res });
      }
    } catch (error) {
      toast.error(error?.message || 'No se pudo guardar el presupuesto');
    } finally {
      setCommitting(false);
    }
  };

  if (step === 'prompt') {
    return (
      <div className="flex flex-col gap-3.5 flex-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-bold text-amber-900 flex items-center gap-1.5">
              <Database size={14} className="text-sky-700" />
              Base de Datos para Matching
            </label>
            <select
              value={databaseId}
              onChange={(e) => setDatabaseId(e.target.value)}
              className="px-3 py-2 border border-sky-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15"
            >
              {catalogDatabases.map((db) => (
                <option key={db.id} value={db.id}>
                  {db.name || db.id}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-bold text-amber-900 flex items-center gap-1.5">
              <Sparkles size={14} className="text-violet-600" />
              Tipo de Obra (Prioridad R/M vs E)
            </label>
            <select
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              className="px-3 py-2 border border-sky-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15"
            >
              <option value="auto">Auto-detectar según descripción</option>
              <option value="rehab">Rehabilitación / Mantenimiento (R/M → fallback E)</option>
              <option value="new">Obra Nueva (Prioriza E)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-amber-900">
            Describe la obra y sus actividades <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ej.: Quiero un presupuesto para la rehabilitación de un apartamento de 75 m2 donde se pintarán paredes interiores en caucho y techo, se demolerá piso de cerámica para colocar porcelanato y se dividirá una habitación con pared de drywall..."
            className="w-full px-3.5 py-2.5 border border-sky-200 rounded-xl text-sm text-slate-800 bg-white outline-none transition-all focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10 resize-y"
          />
          <p className="text-[11px] text-amber-800/80">
            Este análisis no consume cuota de APUs. Primero te mostraremos cuáles existen en la base elegida y cuántas consumirán Motor V4.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeComplementary}
            onChange={(e) => setIncludeComplementary(e.target.checked)}
            className="rounded border-amber-400 text-sky-600 focus:ring-sky-500"
          />
          Sugerir partidas complementarias (ej. bote de escombros, fondo antialcalino, limpieza)
        </label>

        <div className="flex items-center justify-end gap-3 mt-auto pt-3 border-t border-amber-600/15">
          <button
            type="button"
            onClick={onCancel}
            className="bg-transparent border-none text-amber-700 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-white/40 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-md transition-all disabled:opacity-60 cursor-pointer"
          >
            {analyzing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>{analyzing ? 'Analizando y cruzando...' : 'Analizar y Cruzar con BD'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0">
      {/* Nombre editable del presupuesto si está en modo creación */}
      {mode === 'create' && (
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center bg-white/70 p-2.5 rounded-xl border border-amber-300/70">
          <label className="text-xs font-bold text-amber-900 shrink-0">Nombre del Proyecto:</label>
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="flex-1 px-2.5 py-1.5 border border-sky-200 rounded-lg text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:border-sky-500"
          />
        </div>
      )}

      {/* Resumen transparente de consumo LLM vs BD */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
        <div className="bg-white/85 rounded-xl p-2.5 border border-slate-200">
          <span className="block text-[10px] font-bold uppercase text-slate-500">Partidas Activas</span>
          <span className="text-base font-extrabold text-slate-800">{stats.totalSelected}</span>
        </div>

        <div className="bg-emerald-50 rounded-xl p-2.5 border border-emerald-200">
          <span className="block text-[10px] font-bold uppercase text-emerald-700">Desde Base Datos (0 IA)</span>
          <span className="text-base font-extrabold text-emerald-800">
            {stats.dbCount}{' '}
            <span className="text-[10px] font-semibold text-emerald-700">
              ({stats.rmCount} R/M · {stats.eCount} E)
            </span>
          </span>
        </div>

        <div
          className={`rounded-xl p-2.5 border ${
            exceedsQuota
              ? 'bg-rose-50 border-rose-300'
              : stats.llmCount > 0
              ? 'bg-violet-50 border-violet-300'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <span className="block text-[10px] font-bold uppercase text-violet-800 flex items-center gap-1">
            <Cpu size={11} />
            Consumirán LLM (V4)
          </span>
          <span className="text-base font-extrabold text-violet-900">
            {stats.llmCount} {stats.llmCount === 1 ? 'APU' : 'APUs'}
          </span>
        </div>

        <div className="bg-sky-50 rounded-xl p-2.5 border border-sky-200">
          <span className="block text-[10px] font-bold uppercase text-sky-700">Tu Cuota IA</span>
          <span className="text-xs sm:text-sm font-bold text-sky-900 block mt-0.5">
            {quota.is_unlimited
              ? 'Ilimitada (Admin)'
              : `${quota.remaining ?? 0} de ${quota.limit ?? 0} disp.`}
          </span>
        </div>
      </div>

      {exceedsQuota && (
        <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-800 text-xs p-2.5 rounded-xl">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>
            Seleccionaste <strong>{stats.llmCount}</strong> partidas que requieren Motor V4, pero tu cuenta dispone de{' '}
            <strong>{quota.remaining}</strong> APUs IA restantes. Desmarca algunas o selecciona una candidata de la base de datos.
          </span>
        </div>
      )}

      {/* Lista editable por capítulos */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-white/90 rounded-xl border border-amber-300/70 divide-y divide-slate-100">
        {items.map((it) => {
          if (it.is_chapter) {
            return (
              <div key={it.row} className="px-3 py-2 bg-slate-100/90 text-xs font-extrabold text-slate-800 uppercase tracking-wide sticky top-0 z-10">
                {it.description}
              </div>
            );
          }

          const isLlm = it.included && !it.selected_cod_par;
          return (
            <div
              key={it.row}
              className={`px-3 py-2.5 flex flex-col gap-1.5 transition-colors ${
                !it.included
                  ? 'opacity-50 bg-slate-50'
                  : isLlm
                  ? 'bg-violet-50/45 border-l-4 border-l-violet-500'
                  : 'bg-white border-l-4 border-l-emerald-500'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(it.included)}
                  onChange={() => handleToggleItem(it.row)}
                  className="mt-1 rounded border-slate-300 text-sky-600 cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    {isLlm ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 text-[10px] font-bold">
                        <Cpu size={10} />
                        Consumirá LLM V4 · S/C
                      </span>
                    ) : it.selected_cod_par ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          it.match_source === 'db_rm' || it.match_source === 'db_rm_fallback'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-sky-100 text-sky-800 border-sky-200'
                        }`}
                      >
                        <CheckCircle2 size={10} />
                        BD · {it.cov_par || it.selected_cod_par}
                        {it.match_source === 'db_e_fallback' ? ' (Fallback E)' : ''}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        Excluida
                      </span>
                    )}

                    {it.is_complementary && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                        Complementaria sugerida
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-semibold text-slate-800 leading-snug">{it.description}</p>
                  {it.reason && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{it.reason}</p>
                  )}

                  {it.included && (it.candidates?.length > 0) && (
                    <select
                      value={it.selected_cod_par || ''}
                      onChange={(e) => handleCandidateChange(it.row, e.target.value)}
                      className="mt-1.5 w-full px-2 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 bg-slate-50 focus:outline-none focus:border-sky-500"
                    >
                      <option value="">🤖 Generar APU nuevo con IA (Motor V4 - Consume 1 APU)</option>
                      {it.candidates.map((cand) => (
                        <option key={cand.cod_par} value={cand.cod_par}>
                          [{cand.cov_par || cand.cod_par}] {cand.description} ({cand.unit || 'und'})
                          {cand.unit_price ? ` — $${Number(cand.unit_price).toFixed(2)}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0 w-24">
                  <div className="flex items-center gap-1 w-full">
                    <DecimalInput
                      value={it.quantity}
                      onChange={(val) => handleQuantityChange(it.row, val)}
                      className={`w-full px-1.5 py-1 border rounded-lg text-xs font-bold text-right bg-white focus:outline-none focus:border-sky-500 ${
                        it.quantity_estimated ? 'border-amber-400 bg-amber-50/40' : 'border-slate-300'
                      }`}
                    />
                    <span className="text-[10px] font-bold text-slate-500 uppercase shrink-0">
                      {it.unit}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500">
                    {it.selected_cod_par && it.unit_price > 0
                      ? `$ ${Number(it.unit_price).toFixed(2)} c/u`
                      : isLlm
                      ? 'P.U. vía IA'
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Acciones */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-600/15 shrink-0">
        <button
          type="button"
          onClick={() => setStep('prompt')}
          disabled={committing}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-800 hover:bg-white/50 cursor-pointer"
        >
          <ArrowLeft size={14} />
          Editar descripción
        </button>

        <button
          type="button"
          onClick={handleCommit}
          disabled={committing || exceedsQuota || stats.totalSelected === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
        >
          {committing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          <span>
            {committing
              ? 'Generando APUs y guardando...'
              : `Crear Presupuesto (${stats.dbCount} BD + ${stats.llmCount} IA)`}
          </span>
        </button>
      </div>
    </div>
  );
}
