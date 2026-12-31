import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Calculator,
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

const ANALYZE_STAGES = [
  'Working...',
  'Descomponiendo alcance y calculando metrados (descuento de vanos)...',
  'Cruzando contra Base de Datos (prioridad R/M → E)...',
  'Calculando resumen y conteo de consumo LLM...',
];

const COMMIT_STAGES = [
  'Working...',
  'Creando estructura de capítulos y partidas...',
  'Copiando APUs reales desde la base seleccionada...',
  'Generando APUs faltantes con Motor V4 (IA)...',
];

function WorkingProgressCard({ stage, stages, subtext }) {
  if (!stage || stage <= 0) return null;
  const pct = Math.min(100, Math.max(15, (stage / stages.length) * 100));
  const label = stages[Math.min(stage - 1, stages.length - 1)] || 'Working...';

  return (
    <div className="flex items-end gap-2.5 my-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="w-8 h-8 rounded-full bg-amber-500 shrink-0 flex items-center justify-center text-white mb-0.5 shadow-sm shadow-amber-500/20">
        <Bot size={18} />
      </div>
      <div className="bg-white border border-amber-200 rounded-2xl rounded-bl-none p-3.5 shadow-sm flex-1">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5 text-amber-700 font-bold">
            <Loader2 className="animate-spin shrink-0" size={18} />
            <span className="text-xs sm:text-sm">{label}</span>
          </div>
          {subtext && <p className="text-[11px] text-slate-500 m-0">{subtext}</p>}
          <div className="w-full h-2 bg-amber-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-500 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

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
  const [analyzingStage, setAnalyzingStage] = useState(0);
  const [committingStage, setCommittingStage] = useState(0);
  const [previewData, setPreviewData] = useState(null);
  const [items, setItems] = useState([]);
  const [projectTitle, setProjectTitle] = useState(budgetSettings?.name || '');

  const analyzing = analyzingStage > 0;
  const committing = committingStage > 0;

  useEffect(() => {
    if (!analyzing) return undefined;
    const t1 = setTimeout(() => setAnalyzingStage(2), 900);
    const t2 = setTimeout(() => setAnalyzingStage(3), 2400);
    const t3 = setTimeout(() => setAnalyzingStage(4), 4500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [analyzing]);

  useEffect(() => {
    if (!committing) return undefined;
    const t1 = setTimeout(() => setCommittingStage(2), 700);
    const t2 = setTimeout(() => setCommittingStage(3), 1800);
    const t3 = setTimeout(() => setCommittingStage(4), 3200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [committing]);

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
      setAnalyzingStage(1);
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
      setAnalyzingStage(0);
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
      setCommittingStage(1);
      const res = await budgetService.commitAiScopeBudget({
        mode,
        budget_id: budgetId,
        prompt: prompt.trim() || null,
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
      setCommittingStage(0);
    }
  };

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0">
      {/* Indicador de pasos dentro del mismo modal */}
      <div className="flex items-center gap-2 text-[11px] font-bold shrink-0">
        <span
          className={`px-2.5 py-1 rounded-full border ${
            step === 'prompt'
              ? 'bg-violet-600 text-white border-violet-600'
              : 'bg-white/70 text-amber-900 border-amber-300'
          }`}
        >
          1. Alcance y Base
        </span>
        <span className="text-amber-600">→</span>
        <span
          className={`px-2.5 py-1 rounded-full border ${
            step === 'preview'
              ? 'bg-violet-600 text-white border-violet-600'
              : 'bg-white/50 text-amber-800/70 border-amber-200'
          }`}
        >
          2. Revisión, Metrados y Consumo LLM
        </span>
      </div>

      {step === 'prompt' ? (
        <div className="flex flex-col gap-3.5 flex-1 min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-bold text-amber-900 flex items-center gap-1.5">
                <Database size={14} className="text-sky-700" />
                Base de Datos para Matching
              </label>
              <select
                value={databaseId}
                onChange={(e) => setDatabaseId(e.target.value)}
                disabled={analyzing}
                className="px-3 py-2 border border-sky-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 disabled:opacity-60"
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
                disabled={analyzing}
                className="px-3 py-2 border border-sky-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 disabled:opacity-60"
              >
                <option value="auto">Auto-detectar según descripción</option>
                <option value="rehab">Rehabilitación / Mantenimiento (R/M → fallback E)</option>
                <option value="new">Obra Nueva (Prioriza E)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-h-0">
            <label className="text-[12px] font-bold text-amber-900">
              Describe la obra, actividades y medidas <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={analyzing}
              placeholder="Ej.: Rehabilitación de apartamento: pared divisoria de drywall de 3 m de ancho por 2.50 m de alto con una puerta de madera de 2.10 x 0.80 m, impermeabilización de losa de techo de 75 m2 con manto asfáltico (removiendo manto deteriorado), pintura de caucho en paredes y techo..."
              className="w-full flex-1 min-h-[120px] px-3.5 py-2.5 border border-sky-200 rounded-xl text-sm text-slate-800 bg-white outline-none transition-all focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10 resize-y disabled:opacity-70"
            />
            <p className="text-[11px] text-amber-800/80">
              Si indicas medidas (ancho × alto, m², y vanos como puertas/ventanas), el sistema calcula los metrados con descuento de vanos COVENIN. Este análisis previo no consume cuota de APUs.
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeComplementary}
              onChange={(e) => setIncludeComplementary(e.target.checked)}
              disabled={analyzing}
              className="rounded border-amber-400 text-sky-600 focus:ring-sky-500"
            />
            Sugerir partidas complementarias (ej. bote de escombros, fondo antialcalino, limpieza)
          </label>

          <WorkingProgressCard
            stage={analyzingStage}
            stages={ANALYZE_STAGES}
            subtext="Analizando descripción, metrados y cruzando contra la base de datos seleccionada."
          />

          <div className="flex items-center justify-end gap-3 mt-auto pt-3 border-t border-amber-600/15 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={analyzing}
              className="bg-transparent border-none text-amber-700 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-white/40 cursor-pointer disabled:opacity-50"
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
      ) : (
        <div className="flex flex-col gap-2.5 flex-1 min-h-0">
          {/* Nombre editable del presupuesto si está en modo creación */}
          {mode === 'create' && (
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center bg-white/75 p-2.5 rounded-xl border border-amber-300/70 shrink-0">
              <label className="text-xs font-bold text-amber-900 shrink-0">Nombre del Proyecto:</label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                disabled={committing}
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
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-800 text-xs p-2.5 rounded-xl shrink-0">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>
                Seleccionaste <strong>{stats.llmCount}</strong> partidas que requieren Motor V4, pero tu cuenta dispone de{' '}
                <strong>{quota.remaining}</strong> APUs IA restantes. Desmarca algunas o selecciona una candidata de la base de datos.
              </span>
            </div>
          )}

          <WorkingProgressCard
            stage={committingStage}
            stages={COMMIT_STAGES}
            subtext={
              stats.llmCount > 0
                ? `Generando ${stats.llmCount} APU(s) con Motor V4 y copiando ${stats.dbCount} desde la base de datos.`
                : `Copiando ${stats.dbCount} partidas desde la base de datos.`
            }
          />

          {/* Lista editable por capítulos */}
          <div className="flex-1 min-h-0 overflow-y-auto bg-white/95 rounded-xl border border-amber-300/70 divide-y divide-slate-100">
            {items.map((it) => {
              if (it.is_chapter) {
                return (
                  <div
                    key={it.row}
                    className="px-3 py-2 bg-slate-100/95 text-xs font-extrabold text-slate-800 uppercase tracking-wide sticky top-0 z-10"
                  >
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
                      disabled={committing}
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
                      {it.calculation && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-800 bg-sky-50 border border-sky-200/80 px-2 py-0.5 rounded-md mt-1">
                          <Calculator size={11} className="shrink-0" />
                          <span>{it.calculation}</span>
                        </p>
                      )}
                      {it.reason && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{it.reason}</p>
                      )}

                      {it.included && it.candidates?.length > 0 && (
                        <select
                          value={it.selected_cod_par || ''}
                          disabled={committing}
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
                        {it.quantity_estimated && Number(it.quantity) === 0 ? (
                          <span className="text-amber-700 font-bold">Por medir</span>
                        ) : it.selected_cod_par && it.unit_price > 0 ? (
                          `$ ${Number(it.unit_price).toFixed(2)} c/u`
                        ) : isLlm ? (
                          'P.U. vía IA'
                        ) : (
                          '—'
                        )}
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-800 hover:bg-white/50 cursor-pointer disabled:opacity-50"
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
                  ? 'Creando presupuesto...'
                  : `Crear Presupuesto (${stats.dbCount} BD + ${stats.llmCount} IA)`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
