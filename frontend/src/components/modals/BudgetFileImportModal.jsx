import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { budgetService } from '../../services/budgetService';

const ACCEPTED_EXTENSIONS = '.xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp';

const CURRENCIES = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'VES', label: 'VES (Bs.)' },
];

function matchLabel(score = 0) {
  if (score >= 0.75) return 'Alta';
  if (score >= 0.5) return 'Media';
  return 'Baja';
}

function fileIcon(filename = '') {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return <FileText size={26} className="text-red-500" />;
  if (/\.(png|jpe?g|webp)$/.test(lower)) return <ImageIcon size={26} className="text-violet-500" />;
  return <FileSpreadsheet size={26} className="text-emerald-600" />;
}

function fileSize(bytes = 0) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isLaborOnlyActivity(desc = '') {
  if (!desc) return false;
  const d = desc.trim().toLowerCase();
  const starts = /^(demolici[oó]n|demoler|desmantelamiento|desmantelar|desmonte|desmontar|retiro|retirar|remoci[oó]n|remover|picado|picoteo|picar|raspado|raspar|ranurado|ranurar|desinstalaci[oó]n|desinstalar|excavaci[oó]n|excavar|acarreo|acarrear|carga|descarga|transporte y bote|bote de|compactaci[oó]n|compactar|perfilado|perfilar|trazado|replanteo|supervisi[oó]n|prueba de|limpieza general|limpieza de la obra|limpieza final|lijado|pulido|resanado)/i;
  const supply = /(suministro|s\/i|s\/c|construcci[oó]n|colocaci[oó]n de|aplicaci[oó]n de pintura|encamisado|impermeabilizaci[oó]n)/i;
  return starts.test(d) && !supply.test(d);
}

export default function BudgetFileImportModal({ isOpen, file, onClose, onCreated, onShowPlans, initialMode = 'budget' }) {
  const [currentFile, setCurrentFile] = useState(null);
  const [importMode, setImportMode] = useState(initialMode || 'budget');
  const [importStrategy, setImportStrategy] = useState('match_and_ai');
  const [preview, setPreview] = useState(null);
  const [items, setItems] = useState([]);
  const [header, setHeader] = useState({ budget_name: '', project_name: '', client_name: '', currency: 'USD' });
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [autoGenerating, setAutoGenerating] = useState(false);
  const [autoGenProgress, setAutoGenProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState(null);
  const [limitReached, setLimitReached] = useState(false);
  const [expandedApuIndex, setExpandedApuIndex] = useState(null);
  const fileInputRef = useRef(null);
  const autoGenCancelledRef = useRef(false);
  const activeRequestIdRef = useRef(0);

  const loadFilePreview = async (fileToLoad, mode) => {
    if (!fileToLoad) return;
    const requestId = ++activeRequestIdRef.current;

    autoGenCancelledRef.current = true;
    setAutoGenerating(false);
    setLoading(true);
    setError(null);
    setLimitReached(false);
    setPreview(null);
    setItems([]);

    try {
      const data = await budgetService.previewImport(fileToLoad, mode);
      if (activeRequestIdRef.current !== requestId) return;

      setPreview(data);
      if (data.source_type === 'excel_apu') {
        setImportMode('apu_workbook');
      }

      const fallbackName = (fileToLoad?.name ? fileToLoad.name.replace(/\.[^/.]+$/, '') : '').trim();
      const detectedName = (data.header?.budget_name || fallbackName || 'Presupuesto Importado').trim();
      const detectedProject = (data.header?.project_name || '').trim();
      const rawIva = data.header?.iva_percent;
      const finalIva = (rawIva !== undefined && rawIva !== null && Number(rawIva) >= 1) ? Number(rawIva) : 16.0;
      setHeader({
        budget_name: detectedName,
        project_name: detectedProject,
        client_name: data.header?.client_name || '',
        currency: data.header?.currency || 'USD',
        exchange_rate: data.header?.suggested_exchange_rate || 1.0,
        suggested_exchange_rate: data.header?.suggested_exchange_rate || null,
        fcas_percent: data.header?.fcas_percent,
        admin_percent: data.header?.admin_percent,
        profit_percent: data.header?.profit_percent,
        iva_percent: finalIva,
      });

      const parsedItems = (data.items || []).map((item) => ({
        ...item,
        description: item.description || '',
        include: true,
        quantity: item.quantity ?? 0,
        unit_price: Number(item.unit_price) || 0,
        unit: item.unit || 'und',
        code: item.code || '',
        performance: (item.performance !== undefined && item.performance !== null) ? Number(item.performance) : null,
        selected: item.is_chapter ? '' : (item.selected_cod_par || ''),
        has_covenin_code_match: Boolean(item.has_covenin_code_match),
        apu_source: item.apu_source || null,
        materials: item.materials || [],
        equipments: item.equipments || [],
        labors: item.labors || [],
      }));
      setItems(parsedItems);
    } catch (err) {
      if (activeRequestIdRef.current !== requestId) return;
      setError(err.message || 'No se pudo analizar el archivo.');
      setLimitReached(err.status === 403);
    } finally {
      if (activeRequestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!isOpen) {
      activeRequestIdRef.current += 1;
      autoGenCancelledRef.current = true;
      setAutoGenerating(false);
      setCurrentFile(null);
      setImportMode(initialMode || 'budget');
      setImportStrategy('match_and_ai');
      setPreview(null);
      setItems([]);
      setError(null);
      setLimitReached(false);
      setLoading(false);
      setCreating(false);
      setExpandedApuIndex(null);
      return;
    }

    if (file) {
      setCurrentFile(file);
      const targetMode = initialMode || 'budget';
      setImportMode(targetMode);
      loadFilePreview(file, targetMode);
    }
  }, [isOpen, file, initialMode]);

  const triggerAutoGeneration = async (list) => {
    const toGenerate = (list || []).filter(
      (item) => !item.is_chapter && !item.selected && !item.has_covenin_code_match && item.include && !item.generated_data && item.apu_source !== 'excel_apu' && !(item.materials?.length || item.equipments?.length || item.labors?.length)
    );
    if (!toGenerate.length) return;

    setAutoGenerating(true);
    autoGenCancelledRef.current = false;
    setAutoGenProgress({ current: 0, total: toGenerate.length });

    let completed = 0;
    for (let i = 0; i < toGenerate.length; i++) {
      if (autoGenCancelledRef.current) break;
      const target = toGenerate[i];
      setAutoGenProgress({ current: i + 1, total: toGenerate.length });

      setItems((prev) =>
        prev.map((it) => (it.row === target.row ? { ...it, generating: true } : it))
      );

      try {
        const result = await budgetService.generateImportApu({
          description: target.description,
          unit: target.unit || 'und',
          code: target.code || null,
          target_unit_price: Number(target.unit_price) > 0 ? Number(target.unit_price) : null,
          currency: header.currency || 'USD',
          exchange_rate: importStrategy === 'direct' ? 1.0 : (Number(header.exchange_rate) || 1.0),
          fcas_percent: header.fcas_percent ?? null,
          admin_percent: header.admin_percent ?? null,
          profit_percent: header.profit_percent ?? null,
        });

        if (autoGenCancelledRef.current) break;

        const partida = result.partida || {};
        const suppliedCode = String(target.code || '').trim();
        const finalCode = suppliedCode || String(partida.cod_par || `GEN-${target.row}`).trim();
        const generatedPerf = Number(partida.rendimiento || partida.performance) || null;

        const generatedCandidate = {
          cod_par: finalCode,
          cov_par: suppliedCode || partida.cov_par || finalCode,
          description: partida.description || target.description,
          unit: partida.unit || target.unit || 'und',
          score: 1,
          match_type: 'ai_generated',
        };

        setItems((prev) =>
          prev.map((it) => {
            if (it.row !== target.row) return it;
            return {
              ...it,
              generating: false,
              generated_data: result,
              generated_code: finalCode,
              selected: finalCode,
              performance: generatedPerf || it.performance || null,
              cov_par: generatedCandidate.cov_par,
              candidates: [
                generatedCandidate,
                ...(it.candidates || []).filter((c) => c.cod_par !== finalCode),
              ],
            };
          })
        );
        completed++;
      } catch (err) {
        if (autoGenCancelledRef.current) break;
        setItems((prev) =>
          prev.map((it) => (it.row === target.row ? { ...it, generating: false } : it))
        );
        console.warn(`Error en generación de APU para fila ${target.row}:`, err);
      }
    }

    setAutoGenerating(false);
    if (!autoGenCancelledRef.current && completed > 0) {
      toast.success(`${completed} APU(s) generados automáticamente con IA usando su código original.`);
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !creating) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, creating, onClose]);

  const updateItem = (index, patch) => {
    setItems((previous) => previous.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...patch } : item
    )));
  };

  const handleModeChange = (newMode) => {
    if (newMode === importMode) return;
    setImportMode(newMode);
    if (currentFile) {
      loadFilePreview(currentFile, newMode);
    }
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (selectedFile) {
      setCurrentFile(selectedFile);
      loadFilePreview(selectedFile, importMode);
    }
  };

  const handleGenerateApu = async (index) => {
    const item = items[index];
    if (!item || item.generating) return;

    updateItem(index, { generating: true });
    try {
      const result = await budgetService.generateImportApu({
        description: item.description,
        unit: item.unit || 'und',
        code: item.code || null,
        target_unit_price: Number(item.unit_price) > 0 ? Number(item.unit_price) : null,
        currency: header.currency || 'USD',
        exchange_rate: importStrategy === 'direct' ? 1.0 : (Number(header.exchange_rate) || 1.0),
        fcas_percent: header.fcas_percent ?? null,
        admin_percent: header.admin_percent ?? null,
        profit_percent: header.profit_percent ?? null,
      });
      const partida = result.partida || {};
      const suppliedCode = String(item.code || '').trim();
      const finalCode = suppliedCode || String(partida.cod_par || `GEN-${item.row}`).trim();
      const generatedCandidate = {
        cod_par: finalCode,
        cov_par: suppliedCode || partida.cov_par || finalCode,
        description: partida.description || item.description,
        unit: partida.unit || item.unit || 'und',
        score: 1,
        match_type: 'ai_generated',
      };
      updateItem(index, {
        generating: false,
        generated_data: result,
        generated_code: finalCode,
        selected: finalCode,
        cov_par: generatedCandidate.cov_par,
        candidates: [
          generatedCandidate,
          ...(item.candidates || []).filter((candidate) => candidate.cod_par !== finalCode),
        ],
      });
      toast.success(`APU generado con IA (código: ${finalCode}).`);
    } catch (err) {
      updateItem(index, { generating: false });
      toast.error(err.message || 'No se pudo generar el APU.');
    }
  };

  const includedItems = items.filter((item) => item.include && (item.description || '').trim());
  const selectedCount = items.filter((item) => !item.is_chapter && (item.selected || item.apu_source === 'excel_apu' || item.materials?.length || item.equipments?.length || item.labors?.length)).length;
  const pendingCount = items.filter(
    (item) => !item.is_chapter && !item.selected && !item.has_covenin_code_match && item.apu_source !== 'excel_apu' && !(item.materials?.length || item.equipments?.length || item.labors?.length),
  ).length;
  const noMatchCount = items.filter(
    (item) => !item.is_chapter && !item.selected && (item.candidates || []).length === 0,
  ).length;

  const handleCreate = async () => {
    if (!header.budget_name.trim()) {
      toast.error('Escribe un nombre para el presupuesto.');
      return;
    }
    if (!includedItems.length) {
      toast.error('Selecciona al menos una partida para crear el presupuesto.');
      return;
    }

    // Cancelar cualquier generación automática de fondo si el usuario decide crear
    autoGenCancelledRef.current = true;
    setAutoGenerating(false);

    setCreating(true);
    setError(null);
    setLimitReached(false);

    try {
      const finalName = (header.budget_name || '').trim();
      if (!finalName) {
        setError('El nombre del presupuesto es obligatorio.');
        setCreating(false);
        return;
      }
      const finalProject = (header.project_name || '').trim() || finalName;

      const result = await budgetService.commitImport({
        name: finalName,
        project_name: finalProject,
        client_name: header.client_name?.trim() || null,
        currency: header.currency,
        exchange_rate: importStrategy === 'direct' ? 1.0 : (Number(header.exchange_rate) || 1.0),
        fcas_percent: header.fcas_percent || null,
        admin_percent: header.admin_percent || null,
        profit_percent: header.profit_percent || null,
        iva_percent: (header.iva_percent !== undefined && header.iva_percent !== null && header.iva_percent !== '')
          ? Number(header.iva_percent)
          : 16.0,
        source_filename: currentFile?.name || preview?.filename || null,
        source_type: preview?.source_type || importMode || 'budget',
        import_strategy: importStrategy,
        items: includedItems.map((item) => {
          const generated = item.generated_data;
          const suppliedCode = (item.code || '').trim();
          const generatedCode = item.generated_code || generated?.partida?.cod_par || suppliedCode || '';
          const isDirect = importStrategy === 'direct';
          const useGenerated = !isDirect && Boolean(generated && item.selected === generatedCode);
          const hasExcelApu = item.apu_source === 'excel_apu' || Boolean(item.materials?.length || item.equipments?.length || item.labors?.length);

          const finalPerformance = (useGenerated ? (Number(generated?.partida?.performance || generated?.partida?.rendimiento) || null) : null)
            || (item.performance ? Number(item.performance) : null)
            || null;

          return {
            description: item.description.trim(),
            unit: (item.unit || 'und').trim() || 'und',
            quantity: Number(item.quantity) || 0,
            unit_price: Number(item.unit_price) || 0,
            performance: finalPerformance,
            is_chapter: Boolean(item.is_chapter),
            cod_par: (item.is_chapter || isDirect) ? null : (item.selected || suppliedCode || null),
            cov_par: suppliedCode || (useGenerated ? (generated?.partida?.cov_par || generatedCode) : (item.cov_par || null)),
            code: suppliedCode || null,
            apu_source: item.apu_source || (hasExcelApu ? 'excel_apu' : null),
            materials: hasExcelApu ? (item.materials || []) : ((!isDirect && useGenerated && !isLaborOnlyActivity(item.description)) ? (generated.materials || []) : []),
            equipments: hasExcelApu ? (item.equipments || []) : ((!isDirect && useGenerated) ? (generated.equipments || []) : []),
            labors: hasExcelApu ? (item.labors || []) : ((!isDirect && useGenerated) ? (generated.labors || []) : []),
          };
        }),
      });
      toast.success(result.message || 'Presupuesto creado correctamente.');
      if (onCreated) onCreated(result.budget_id);
    } catch (err) {
      toast.error(err.message || 'No se pudo crear el presupuesto.');
      setError(err.message || 'No se pudo crear el presupuesto.');
      if (err.status === 403) setLimitReached(true);
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-full sm:h-auto sm:max-h-[92dvh] sm:max-w-4xl bg-amber-100 rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border sm:border-amber-600/15 overflow-hidden font-sans flex flex-col">

        {/* Encabezado */}
        <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 sm:py-4 pt-safe bg-white/40 border-b border-amber-600/15 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <UploadCloud className="text-sky-600 shrink-0" size={24} />
            <div className="min-w-0">
              <h2 className="m-0 text-lg sm:text-xl font-bold text-amber-900 leading-tight truncate">
                Crear Presupuesto desde Archivo
              </h2>
              <p className="text-xs text-amber-800/80 m-0 truncate">
                Excel, CSV, PDF o imagen · las partidas se cruzan con la base maestra
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-amber-700 hover:text-amber-900 p-2 touch-target flex items-center justify-center rounded-xl hover:bg-amber-200/50 transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="px-4 sm:px-6 py-4 flex-1 overflow-y-auto flex flex-col gap-4">

          {/* Modo de importación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleModeChange('budget')}
              className={`text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                importMode === 'budget'
                  ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-sm'
                  : 'border-amber-600/15 bg-white/70 text-amber-900 hover:bg-white'
              }`}
            >
              <span className="block text-xs font-bold">Presupuesto existente</span>
              <span className="block text-[10px] opacity-75 mt-0.5">Excel, CSV, PDF o imagen con partidas</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('apu_workbook')}
              className={`text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                importMode === 'apu_workbook'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm'
                  : 'border-amber-600/15 bg-white/70 text-amber-900 hover:bg-white'
              }`}
            >
              <span className="block text-xs font-bold flex items-center gap-1.5">
                <FileSpreadsheet size={13} className="text-emerald-600 shrink-0" />
                Libro de APUs (Excel)
              </span>
              <span className="block text-[10px] opacity-75 mt-0.5">Hojas con APUs (Materiales, Equipos, M.O.)</span>
            </button>
          </div>

          {/* Archivo actual */}
          {currentFile && (
            <div className="flex items-center gap-3 bg-white/70 border border-amber-600/15 rounded-xl px-3 py-2.5 shadow-sm">
              {fileIcon(currentFile.name)}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-amber-950 truncate m-0">{currentFile.name}</p>
                <p className="text-[10px] text-amber-800/70 m-0">{fileSize(currentFile.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || creating}
                className="text-[11px] font-semibold text-sky-700 hover:text-sky-800 px-2.5 py-1.5 rounded-lg hover:bg-sky-50 transition-colors disabled:opacity-50 flex items-center gap-1"
              >
                <RefreshCw size={13} />
                Cambiar archivo
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          )}

          {/* Cargando */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
              <Loader2 size={38} className="animate-spin text-sky-600" />
              <p className="text-sm font-bold text-amber-900 m-0">Analizando el archivo...</p>
              <p className="text-xs text-amber-800/70 m-0 max-w-sm">
                Detectando partidas y cruzando cada una con la base maestra.
                Las imágenes y PDFs escaneados se procesan con OCR; puede tardar unos segundos.
              </p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className={`border rounded-xl p-3 text-xs flex items-start gap-2 ${
              limitReached ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              <AlertCircle size={16} className={`shrink-0 mt-0.5 ${limitReached ? 'text-amber-500' : 'text-red-500'}`} />
              <div className="flex-1">
                <p className="m-0">{error}</p>
                {limitReached && onShowPlans && (
                  <button
                    type="button"
                    onClick={() => { onShowPlans(); onClose(); }}
                    className="mt-2 text-[11px] font-bold text-amber-900 underline hover:no-underline"
                  >
                    Ver planes y beneficios
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Vista previa */}
          {!loading && preview && (
            <>
              {/* Selector de 3 modos de importación */}
              {preview.source_type !== 'excel_apu' && (
                <div className="bg-white/85 border border-sky-200 rounded-xl p-2.5 flex flex-col gap-2">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                    Modo de importación del presupuesto
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImportStrategy('direct');
                        setItems((prev) => prev.map((it) => ({ ...it, selected: '', has_covenin_code_match: false })));
                      }}
                      className={`text-left p-2 rounded-lg border text-xs transition-all cursor-pointer ${
                        importStrategy === 'direct'
                          ? 'bg-sky-50 border-sky-500 text-sky-950 ring-1 ring-sky-500/30 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold">1. Sin cruzar con BD</div>
                      <div className="text-[10px] opacity-80 mt-0.5">Importa tal cual con los precios unitarios del archivo.</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const wasDirect = importStrategy === 'direct';
                        setImportStrategy('match_only');
                        if (wasDirect && currentFile) loadFilePreview(currentFile, 'budget');
                      }}
                      className={`text-left p-2 rounded-lg border text-xs transition-all cursor-pointer ${
                        importStrategy === 'match_only'
                          ? 'bg-sky-50 border-sky-500 text-sky-950 ring-1 ring-sky-500/30 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold">2. Cruzar con BD</div>
                      <div className="text-[10px] opacity-80 mt-0.5">Asocia partidas de la Base Maestra; sin generar IA.</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const wasDirect = importStrategy === 'direct';
                        setImportStrategy('match_and_ai');
                        if (wasDirect && currentFile) loadFilePreview(currentFile, 'budget');
                      }}
                      className={`text-left p-2 rounded-lg border text-xs transition-all cursor-pointer ${
                        importStrategy === 'match_and_ai'
                          ? 'bg-sky-50 border-sky-500 text-sky-950 ring-1 ring-sky-500/30 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold">3. Cruzar + IA</div>
                      <div className="text-[10px] opacity-80 mt-0.5">Cruza con BD y genera APUs no codificados con IA.</div>
                    </button>
                  </div>
                </div>
              )}

              {/* Datos del presupuesto */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">Nombre del presupuesto *</span>
                  <input
                    type="text"
                    value={header.budget_name}
                    onChange={(event) => setHeader({ ...header, budget_name: event.target.value })}
                    className="px-3 py-2 border border-sky-200 rounded-xl text-xs text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10"
                  />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">Proyecto / Obra</span>
                  <input
                    type="text"
                    value={header.project_name}
                    onChange={(event) => setHeader({ ...header, project_name: event.target.value })}
                    className="px-3 py-2 border border-sky-200 rounded-xl text-xs text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:col-span-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">Cliente</span>
                    <input
                      type="text"
                      value={header.client_name}
                      onChange={(event) => setHeader({ ...header, client_name: event.target.value })}
                      className="px-3 py-2 border border-sky-200 rounded-xl text-xs text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">Moneda</span>
                    <select
                      value={header.currency}
                      onChange={(event) => setHeader({ ...header, currency: event.target.value })}
                      className="px-3 py-2 border border-sky-200 rounded-xl text-xs text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10"
                    >
                      {CURRENCIES.map((currency) => (
                        <option key={currency.value} value={currency.value}>{currency.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">I.V.A. (%) *</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={header.iva_percent !== undefined && header.iva_percent !== null ? header.iva_percent : 16.0}
                      onChange={(event) => setHeader({ ...header, iva_percent: event.target.value === '' ? '' : (parseFloat(event.target.value) || 0) })}
                      className="px-3 py-2 border border-sky-200 rounded-xl text-xs text-slate-800 bg-white outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-700/10"
                    />
                  </label>
                </div>
                {header.currency === 'VES' && importStrategy !== 'direct' && (
                  <div className="sm:col-span-2 bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs text-amber-950">
                      <div className="font-bold">Tasa de cambio (Bs. / USD)</div>
                      <div className="text-[11px] text-amber-800">
                        {header.suggested_exchange_rate
                          ? `Tasa implícita calculada del archivo: ${header.suggested_exchange_rate} Bs./USD (puedes editarla).`
                          : 'Ingresa la tasa Bs./USD para convertir los precios de la Base Maestra (USD) a Bolívares.'}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={header.exchange_rate ?? 1}
                      onChange={(event) => setHeader({ ...header, exchange_rate: event.target.value === '' ? '' : (parseFloat(event.target.value) || 0) })}
                      className="w-32 px-3 py-1.5 border border-amber-300 rounded-xl text-xs font-bold text-amber-950 bg-white outline-none focus:border-sky-600"
                    />
                  </div>
                )}
              </div>

              {/* Métricas y Acciones Rápidas */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/80 border border-amber-600/15 text-amber-950">
                  {preview.stats?.total || items.length} filas
                </span>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 size={12} /> {selectedCount} con APU
                </span>
                {pendingCount > 0 && (
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 border border-sky-300 text-sky-800 flex items-center gap-1">
                    <Sparkles size={12} className="text-sky-600" /> {pendingCount} pendientes IA
                  </span>
                )}
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/70 border border-amber-600/15 text-amber-800">
                  {preview.stats?.chapters || 0} capítulos
                </span>
                {importStrategy === 'match_and_ai' && pendingCount > 0 && !autoGenerating && (
                  <button
                    type="button"
                    onClick={() => {
                      const pending = items.filter(
                        (it) => !it.is_chapter && !it.has_covenin_code_match && it.include && !it.generated_data
                      );
                      triggerAutoGeneration(pending);
                    }}
                    className="ml-auto text-[11px] font-bold px-3 py-1 rounded-full bg-sky-600 hover:bg-sky-700 text-white transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Sparkles size={12} />
                    Generar {pendingCount} pendientes con IA
                  </button>
                )}
                <span className={`text-[10px] text-amber-800/60 ${importStrategy === 'match_and_ai' && pendingCount > 0 && !autoGenerating ? '' : 'ml-auto'}`}>
                  {preview.source_type === 'pdf_ocr' ? 'PDF escaneado (OCR)' :
                    preview.source_type === 'image' ? 'Imagen (OCR)' :
                      preview.source_type === 'excel' ? 'Excel' :
                        preview.source_type === 'excel_apu' ? 'Libro de APUs (Excel)' :
                          preview.source_type === 'csv' ? 'CSV' : preview.source_type}
                </span>
              </div>

              {/* Banner de Generación Automática con IA */}
              {autoGenerating && (
                <div className="bg-gradient-to-r from-sky-50 via-sky-50 to-blue-50 border border-sky-200 rounded-xl p-3 shadow-sm flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Loader2 size={16} className="animate-spin text-sky-600 shrink-0" />
                      <span className="text-xs font-bold text-sky-950 truncate">
                        Generando APUs con IA ({autoGenProgress.current} de {autoGenProgress.total})...
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        autoGenCancelledRef.current = true;
                        setAutoGenerating(false);
                      }}
                      className="text-[11px] font-semibold text-rose-700 hover:text-rose-900 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
                    >
                      Detener
                    </button>
                  </div>
                  <div className="w-full bg-sky-200/60 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-sky-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${autoGenProgress.total > 0 ? (autoGenProgress.current / autoGenProgress.total) * 100 : 0}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-sky-800/80 m-0">
                    Conservando y asignando el código original de cada partida leída del archivo.
                  </p>
                </div>
              )}

              {/* Advertencias */}
              {preview.warnings?.length > 0 && (
                <div className="bg-amber-50/80 border border-amber-300/60 rounded-xl p-3 text-[11px] text-amber-900 space-y-1">
                  {preview.warnings.map((warning, index) => (
                    <p key={index} className="m-0 flex items-start gap-1.5">
                      <Sparkles size={12} className="shrink-0 mt-0.5" />
                      <span>{warning}</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Lista editable */}
              <div className="space-y-2">
                {(() => {
                  let partNumberCounter = 0;
                  return items.map((item, index) => {
                  const partNumber = item.is_chapter ? null : ++partNumberCounter;
                  const selectedCandidate = (item.candidates || []).find((candidate) => candidate.cod_par === item.selected);
                  const isGenerated = Boolean(item.generated_data || selectedCandidate?.match_type === 'ai_generated');
                  const isCoveninExact = item.has_covenin_code_match;
                  const hasExcelApu = item.apu_source === 'excel_apu' || Boolean(item.materials?.length || item.equipments?.length || item.labors?.length);
                  const isExpanded = expandedApuIndex === index;

                  return (
                    <div
                      key={`${item.row}-${index}`}
                      className={`rounded-xl border p-3 transition-colors ${
                        item.include
                          ? 'bg-white/80 border-amber-600/15 shadow-sm'
                          : 'bg-white/30 border-slate-200 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={item.include}
                          onChange={(event) => updateItem(index, { include: event.target.checked })}
                          className="mt-1 w-4 h-4 accent-sky-600 cursor-pointer shrink-0"
                          aria-label={item.is_chapter ? `Incluir capítulo ${item.description}` : `Incluir partida ${partNumber}`}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            {!item.is_chapter && (
                              <span className="text-[10px] font-bold text-amber-900/60">#{partNumber}</span>
                            )}
                            {item.is_chapter ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase tracking-wide">
                                Capítulo
                              </span>
                            ) : hasExcelApu ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 uppercase tracking-wide flex items-center gap-1">
                                <CheckCircle2 size={11} className="text-emerald-600" /> APU importado de Excel ({item.materials?.length || 0} mat, {item.equipments?.length || 0} eq, {item.labors?.length || 0} mo)
                              </span>
                            ) : isGenerated ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 uppercase tracking-wide flex items-center gap-1">
                                <Sparkles size={10} /> APU generado {item.code ? `(${item.code})` : ''}
                              </span>
                            ) : isCoveninExact ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wide flex items-center gap-1">
                                <CheckCircle2 size={10} /> Match COVENIN {item.code ? `(${item.code})` : ''}
                              </span>
                            ) : selectedCandidate ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wide">
                                APU asignado
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wide">
                                Pendiente APU con IA
                              </span>
                            )}
                            {item.code && (
                              <span className="text-[10px] font-mono font-bold text-sky-900 bg-sky-50 border border-sky-200 px-1.5 py-0.2 rounded">
                                Código: {item.code}
                              </span>
                            )}
                          </div>

                          <input
                            type="text"
                            value={item.description}
                            onChange={(event) => updateItem(index, { description: event.target.value })}
                            className="w-full px-2 py-1.5 border border-transparent hover:border-slate-200 focus:border-sky-400 focus:bg-white rounded-lg text-xs font-medium text-slate-800 bg-transparent outline-none transition-colors"
                          />

                          {(item.calculation || item.confidence) && (
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-500">
                              {item.calculation && (
                                <span className="bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5">
                                  Cómputo: <strong className="text-slate-700">{item.calculation}</strong>
                                </span>
                              )}
                              {item.confidence && (
                                <span className={`rounded px-1.5 py-0.5 border ${
                                  item.confidence === 'alta'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-amber-50 border-amber-200 text-amber-700'
                                }`}>
                                  Confianza: {item.confidence}
                                </span>
                              )}
                            </div>
                          )}

                          {!item.is_chapter ? (
                            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mt-2">
                              <label className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Código</span>
                                <input
                                  type="text"
                                  value={item.code || ''}
                                  placeholder="Ej. 18.A.01"
                                  onChange={(event) => updateItem(index, { code: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] font-mono font-bold text-slate-800 bg-white outline-none focus:border-sky-400"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Unidad</span>
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(event) => updateItem(index, { unit: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 bg-white outline-none focus:border-sky-400"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Cantidad</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.quantity}
                                  onChange={(event) => updateItem(index, { quantity: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 bg-white outline-none focus:border-sky-400"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Rendimiento</span>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  value={item.performance || 1}
                                  onChange={(event) => updateItem(index, { performance: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 bg-white outline-none focus:border-sky-400"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5 col-span-2">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Partida / Base Maestra</span>
                                <select
                                  value={item.selected || ''}
                                  onChange={(event) => updateItem(index, { selected: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 bg-white outline-none focus:border-sky-400 truncate"
                                >
                                  {hasExcelApu && (
                                    <option value={item.code || item.selected}>
                                      ✓ Usar APU del Excel ({item.code || 'Propio'})
                                    </option>
                                  )}
                                  <option value="">— {item.has_covenin_code_match ? 'Sin APU' : 'Generar APU con IA'} —</option>
                                  {(item.candidates || []).map((candidate) => (
                                    <option key={candidate.cod_par} value={candidate.cod_par}>
                                      {candidate.cod_par} · {(candidate.description || '').slice(0, 70)} ({candidate.unit || 'und'})
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 mt-2">
                              <label className="flex items-center gap-1.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase">Código:</span>
                                <input
                                  type="text"
                                  value={item.code || ''}
                                  placeholder="Ej. CAP. I"
                                  onChange={(event) => updateItem(index, { code: event.target.value })}
                                  className="px-2 py-1 border border-slate-200 rounded-lg text-[11px] font-mono font-bold text-slate-800 bg-white outline-none focus:border-sky-400 w-36"
                                />
                              </label>
                            </div>
                          )}

                          {hasExcelApu && (
                            <div className="mt-2.5">
                              <button
                                type="button"
                                onClick={() => setExpandedApuIndex(isExpanded ? null : index)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer"
                              >
                                <FileSpreadsheet size={13} className="text-emerald-600" />
                                {isExpanded ? 'Ocultar análisis de insumos' : `Ver insumos del APU (${item.materials?.length || 0} mat, ${item.equipments?.length || 0} eq, ${item.labors?.length || 0} mo)`}
                              </button>

                              {isExpanded && (
                                <div className="mt-2 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3 text-[11px]">
                                  {item.materials?.length > 0 && (
                                    <div>
                                      <p className="font-bold text-amber-950 text-xs mb-1">📦 Materiales ({item.materials.length}):</p>
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                          <thead>
                                            <tr className="border-b border-slate-200 text-[10px] text-slate-500 font-semibold">
                                              <th className="py-1 px-1.5">Código</th>
                                              <th className="py-1 px-1.5">Descripción</th>
                                              <th className="py-1 px-1.5">Und.</th>
                                              <th className="py-1 px-1.5 text-right">Cant.</th>
                                              <th className="py-1 px-1.5 text-right">Desp %</th>
                                              <th className="py-1 px-1.5 text-right">Precio</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {item.materials.map((m, mIdx) => (
                                              <tr key={mIdx} className="border-b border-slate-100 text-slate-700">
                                                <td className="py-1 px-1.5 font-mono text-[10px]">{m.codigo || '-'}</td>
                                                <td className="py-1 px-1.5 font-medium">{m.descripcion}</td>
                                                <td className="py-1 px-1.5">{m.unidad}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{m.cantidad}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{m.desperdicio}%</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{m.precio_unitario}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}

                                  {item.equipments?.length > 0 && (
                                    <div>
                                      <p className="font-bold text-amber-950 text-xs mb-1">🚜 Equipos ({item.equipments.length}):</p>
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                          <thead>
                                            <tr className="border-b border-slate-200 text-[10px] text-slate-500 font-semibold">
                                              <th className="py-1 px-1.5">Código</th>
                                              <th className="py-1 px-1.5">Descripción</th>
                                              <th className="py-1 px-1.5 text-right">Cant.</th>
                                              <th className="py-1 px-1.5 text-right">Cop/Dep</th>
                                              <th className="py-1 px-1.5 text-right">Precio</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {item.equipments.map((e, eIdx) => (
                                              <tr key={eIdx} className="border-b border-slate-100 text-slate-700">
                                                <td className="py-1 px-1.5 font-mono text-[10px]">{e.codigo || '-'}</td>
                                                <td className="py-1 px-1.5 font-medium">{e.descripcion}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{e.cantidad}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{e.depreciacion}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{e.precio_unitario}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}

                                  {item.labors?.length > 0 && (
                                    <div>
                                      <p className="font-bold text-amber-950 text-xs mb-1">👷 Mano de Obra ({item.labors.length}):</p>
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                          <thead>
                                            <tr className="border-b border-slate-200 text-[10px] text-slate-500 font-semibold">
                                              <th className="py-1 px-1.5">Código</th>
                                              <th className="py-1 px-1.5">Cargo / Descripción</th>
                                              <th className="py-1 px-1.5 text-right">Cant.</th>
                                              <th className="py-1 px-1.5 text-right">Jornal</th>
                                              <th className="py-1 px-1.5 text-right">Bono</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {item.labors.map((l, lIdx) => (
                                              <tr key={lIdx} className="border-b border-slate-100 text-slate-700">
                                                <td className="py-1 px-1.5 font-mono text-[10px]">{l.codigo || '-'}</td>
                                                <td className="py-1 px-1.5 font-medium">{l.descripcion}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{l.cantidad}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{l.jornal}</td>
                                                <td className="py-1 px-1.5 text-right font-mono">{l.bono}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {!item.is_chapter && !isCoveninExact && !isGenerated && !hasExcelApu && (
                            <button
                              type="button"
                              onClick={() => handleGenerateApu(index)}
                              disabled={item.generating || autoGenerating}
                              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-sky-100 transition-colors disabled:opacity-60 disabled:cursor-wait"
                            >
                              {item.generating ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Sparkles size={13} />
                              )}
                              {item.generating ? 'Generando APU con IA...' : (item.code ? `Generar APU con IA (${item.code})` : 'Generar APU con IA')}
                            </button>
                          )}

                          {selectedCandidate && (
                            <p className="text-[10px] text-slate-500 mt-1.5 m-0 truncate">
                              APU: <span className="font-mono font-semibold">{selectedCandidate.cov_par || selectedCandidate.cod_par}</span>
                              {' · '}{selectedCandidate.description}
                              {' · '}und: {selectedCandidate.unit || 'und'}
                              {' · '}coincidencia: {matchLabel(selectedCandidate.score)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                });
                })()}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {!loading && preview && (
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white/40 border-t border-amber-600/15 shrink-0 pb-safe">
            <span className="text-[11px] text-amber-800/70">
              {includedItems.length} de {items.length} filas seleccionadas
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={creating}
                className="bg-transparent border-none text-amber-700 text-xs font-semibold px-4 py-2.5 touch-target flex items-center justify-center cursor-pointer rounded-xl hover:bg-white/40 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating || !includedItems.length || !header.budget_name.trim()}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 shadow-[0_4px_6px_rgba(2,132,199,0.2)] hover:-translate-y-[1px] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              >
                {creating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Creando presupuesto...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    Crear presupuesto
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
