import { useState, useCallback, useEffect, useContext } from 'react';
import { toast } from 'react-hot-toast';
import { AuthContext } from '../../../context/AuthContext';
import {
  generateAIApu,
  getGlobalAiEngineMode,
  setGlobalAiEngineMode
} from '../services/cost360Service';
import { saveDebugJsonFile } from '../../../utils/debugStorage';

export function useApuGenerator({ setSettings }) {
  const { checkAuth } = useContext(AuthContext) || {};
  const [loading, setLoading] = useState(false);
  const [item, setItem] = useState(null);

  // Estados de aclaratoria
  const [isClarifying, setIsClarifying] = useState(false);
  const [aiClarificationMessage, setAiClarificationMessage] = useState('');
  const [aiClarificationRecommendation, setAiClarificationRecommendation] = useState('');
  const [aiOptions, setAiOptions] = useState([]);
  const [aiQuestions, setAiQuestions] = useState([]);
  const [aiGuiaRedaccion, setAiGuiaRedaccion] = useState(null);
  const [aiClarificationCode, setAiClarificationCode] = useState(null);
  const [aiClarificationType, setAiClarificationType] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);

  // Estados de Match Exacto
  const [exactMatchCandidate, setExactMatchCandidate] = useState(null);
  const [basePrompt, setBasePrompt] = useState('');

  // Debug y suscripción
  const [debugInfo, setDebugInfo] = useState(null);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [subscriptionErrorMsg, setSubscriptionErrorMsg] = useState(null);

  // Modo de Generación: 'rag' (Modo Adaptativo) | 'inverse' (Modo Matemático)
  const [generationMode, setGenerationMode] = useState(() => {
    try {
      return localStorage.getItem('cost360_superadmin_generation_mode') || 'rag';
    } catch {
      return 'rag';
    }
  });

  // Modo Alternativo TypeSafe AI (Jev System One) para SuperAdmin
  const [useTypesafeJev, setUseTypesafeJev] = useState(() => {
    try {
      const stored = localStorage.getItem('cost360_superadmin_typesafe_jev');
      return stored !== 'false';
    } catch {
      return true;
    }
  });
  const [jevAnalysis, setJevAnalysis] = useState(null);

  useEffect(() => {
    let active = true;
    getGlobalAiEngineMode()
      .then((data) => {
        if (!active || !data?.generation_mode) return;
        setGenerationMode(data.generation_mode);
        try {
          localStorage.setItem('cost360_superadmin_generation_mode', data.generation_mode);
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {
        // Fallback to localStorage/default if offline or unauthenticated
      });
    return () => {
      active = false;
    };
  }, []);

  const updateGenerationMode = useCallback(async (mode) => {
    setGenerationMode(mode);
    try {
      localStorage.setItem('cost360_superadmin_generation_mode', mode);
    } catch (e) {
      console.warn('Could not save generation mode to localStorage', e);
    }
    try {
      const res = await setGlobalAiEngineMode(mode);
      if (res?.generation_mode) {
        setGenerationMode(res.generation_mode);
        toast.success(`Motor "${res.generation_mode}" activado para todos los usuarios`);
      }
    } catch (e) {
      console.warn('Could not persist global generation mode', e);
    }
  }, []);

  const updateUseTypesafeJev = useCallback((enabled) => {
    setUseTypesafeJev(enabled);
    try {
      localStorage.setItem('cost360_superadmin_typesafe_jev', enabled ? 'true' : 'false');
    } catch (e) {
      console.warn('Could not save typesafe jev preference to localStorage', e);
    }
  }, []);

  const dismissClarification = useCallback(() => {
    setIsClarifying(false);
    setAiClarificationMessage('');
    setAiClarificationRecommendation('');
    setAiOptions([]);
    setAiQuestions([]);
    setAiGuiaRedaccion(null);
    setAiClarificationCode(null);
    setAiClarificationType(null);
  }, []);

  const processAIResponse = useCallback((response, textToSubmit) => {
    let currentDebug = null;
    if (response.debug_matematico_trace || response.generation_engine === 'inverse') {
      currentDebug = {
        message: 'Generación determinista por Modo Matemático (Síntesis Inversa Component-First)',
        solicitud_usuario: textToSubmit,
        generation_engine: 'inverse',
        telemetria: response.debug_meta || null,
        calibrador_labor_equipos: response.debug_calibrator_trace || null,
        reconciliacion_costbase: response.debug_reconciliation_trace || null,
        debug_matematico_trace: response.debug_matematico_trace || null,
        candidate_apu: {
          partida: response.partida,
          materials: response.materials || [],
          equipments: response.equipments || [],
          labors: response.labors || [],
          notas_adaptacion: response.notas_adaptacion || [],
          advertencias: response.advertencias || [],
          conteo_materiales: (response.materials || []).length,
          conteo_equipos: (response.equipments || []).length,
          conteo_mano_obra: (response.labors || []).length
        }
      };
      setDebugInfo(currentDebug);
    } else if (
      response.generation_engine === 'v3_compound' ||
      response.generation_engine === 'v3_delta' ||
      response.telemetria_v3 ||
      response.v3_delta_plan ||
      response.debug_base_selection ||
      response.debug_rag_trace ||
      response.debug_base_apu
    ) {
      currentDebug = {
        message: response.generation_engine === 'v3_compound'
          ? 'Motor v3.0 Compuesto: Sub-Partidas Individuales + Indicaciones a Toneladas'
          : ((response.generation_engine === 'v3_delta' || response.telemetria_v3)
            ? 'Motor v3.0: Selección IA de Mejor Partida Base + Ajustes Puntuales (Delta)'
            : 'Generación asistida por RAG Híbrido y Adaptación de Partida Base'),
        solicitud_usuario: textToSubmit,
        generation_engine: response.generation_engine || (response.telemetria_v3 ? 'v3_delta' : 'rag'),
        telemetria: response.telemetria_v3 || response.debug_meta || null,
        seleccion_base: response.debug_base_selection || null,
        v3_delta_plan: response.v3_delta_plan || null,
        v3_compound_plan: response.v3_compound_plan || null,
        compound_trace: response.compound_trace || null,
        sub_partidas_soporte: response.sub_partidas_soporte || null,
        v3_applied_deltas: response.v3_applied_deltas || null,
        calibrador_labor_equipos: response.debug_calibrator_trace || null,
        poda_discordancias: response.debug_pruning_trace || null,
        reconciliacion_costbase: response.debug_reconciliation_trace || null,
        rag_trace: response.debug_rag_trace || null,
        base_apu: response.debug_base_apu || null,
        prompt_enviado_al_llm: response.prompt_enviado_al_llm || null,
        raw_response: response,
        respuesta_cruda_llm: {
          partida: response.partida,
          notas_adaptacion: response.notas_adaptacion || [],
          advertencias: response.advertencias,
          materials: response.materials || [],
          equipments: response.equipments || [],
          labors: response.labors || [],
          conteo_materiales: (response.materials || []).length,
          conteo_equipos: (response.equipments || []).length,
          conteo_mano_obra: (response.labors || []).length
        }
      };
      setDebugInfo(currentDebug);
    } else if (response.debug_preprocesamiento) {
      currentDebug = response.debug_preprocesamiento;
      setDebugInfo(currentDebug);
    } else {
      setDebugInfo(null);
    }

    // Auto-guardado de Debug JSON si está habilitado desde Utilitarios
    const shouldDownloadDebug = localStorage.getItem('auto_download_debug_json') === 'true';
    if (shouldDownloadDebug && currentDebug) {
      saveDebugJsonFile(currentDebug)
        .then((result) => {
          if (result && result.method === 'filesystem') {
            toast.success(`Debug guardado en ${result.dirName}/${result.filename}`, { icon: '📁' });
          } else {
            toast.success('Debug JSON descargado automáticamente', { icon: '📥' });
          }
        })
        .catch((err) => {
          console.error('Error al auto-guardar Debug JSON:', err);
        });
    }

    if (response.jev_analysis) {
      setJevAnalysis(response.jev_analysis);
    } else {
      setJevAnalysis(null);
    }

    if (response.status === 'exact_match_candidate') {
      setExactMatchCandidate(response.matched_item);
      setBasePrompt(textToSubmit);
      setIsClarifying(false);
      toast('Existe una partida que coincide con tu descripción', { icon: '🎯' });
      return;
    }

    if (response.status === 'clarification_needed') {
      setBasePrompt(textToSubmit);
      setChatHistory(prev => [
        ...prev,
        { role: 'user', content: textToSubmit },
        { role: 'assistant', content: response.clarification_message || 'Aclaratoria técnica requerida' }
      ]);
      setAiClarificationMessage(response.clarification_message || 'No se pudo interpretar una partida técnica válida.');
      setAiClarificationRecommendation(response.recommendation || 'Te recomendamos utilizar el Asistente Guiado para estructurar tu descripción paso a paso.');
      setAiOptions(response.options || []);
      setAiQuestions(response.questions || []);
      setAiGuiaRedaccion(response.guia_redaccion || null);
      setAiClarificationCode(response._internal_code || null);
      setAiClarificationType(response.clarification_type || null);
      setIsClarifying(true);
    } else {
      dismissClarification();
      if (typeof checkAuth === 'function') {
        checkAuth();
      }
      setChatHistory([]);
      setExactMatchCandidate(null);

      // Filtrar advertencias para la vista pública
      const rawAdvertencias = response.advertencias || [];
      const advertenciasPublicas = rawAdvertencias.filter(adv => {
        const lower = adv.toLowerCase();
        if (
          lower.includes('adaptado desde la partida base') ||
          lower.includes('apu adaptado') ||
          lower.includes('se mantuvieron rendimientos') ||
          lower.includes('se eliminaron los insumos') ||
          lower.includes('[alcance]') ||
          lower.includes('se excluye')
        ) {
          return false;
        }
        return true;
      });

      if (setSettings) {
        setSettings(prev => ({ ...prev, iva_percent: 0 }));
      }
      setItem({
        ...response.partida,
        guest_quota: response.guest_quota || null,
        description: (response.partida?.description || response.partida?.descripcion || '').trim().toUpperCase(),
        materials: response.materials || [],
        equipments: response.equipments || [],
        labors: response.labors || [],
        advertencias: advertenciasPublicas,
        supuestos_tecnicos: response.supuestos_tecnicos || [],
        sub_partidas_soporte: response.sub_partidas_soporte || null,
        compound_trace: response.compound_trace || null,
        total_tons_contrato: response.total_tons_contrato || null,
        generation_engine: response.generation_engine || null,
        source: response.source || null,
        similarity: response.similarity || null
      });
      if (response.source === 'user_semantic_cache') {
        toast.success(`⚡ APU recuperado de tus partidas guardadas (${Math.round((response.similarity || 1) * 100)}% similitud)`, {
          duration: 4500,
          icon: '⚡'
        });
      } else {
        toast.success('APU generado con éxito');
      }
    }
  }, [dismissClarification, setSettings]);

  const handleGenerate = useCallback(async (
    textToSubmit,
    onlyPreprocess = false,
    bypassSmart = false,
    bypassExactMatch = false,
    acceptExactMatchCode = null,
    entryMode = 'chat',
    unit = null,
    executionDays = null,
    bypassOntology = false
  ) => {
    if (!textToSubmit || !textToSubmit.trim()) {
      toast.error('Ingresa una descripción para generar el APU');
      return;
    }

    setBasePrompt(textToSubmit);
    setLoading(true);
    setItem(null);
    setExactMatchCandidate(null);
    setJevAnalysis(null);

    try {
      const context = 'Asistente Guiado de APU';
      const prefixToSend = '';

      if (acceptExactMatchCode) {
        const response = await generateAIApu(textToSubmit, prefixToSend, context, [], false, false, acceptExactMatchCode, unit, generationMode, executionDays, useTypesafeJev, bypassOntology);
        processAIResponse(response, textToSubmit);
        return;
      }

      const newHistory = (isClarifying || (chatHistory && chatHistory.length > 0))
        ? [...chatHistory, { role: 'user', content: textToSubmit }]
        : [{ role: 'user', content: textToSubmit }];
      const response = await generateAIApu(textToSubmit, prefixToSend, context, newHistory, onlyPreprocess, bypassExactMatch, null, unit, generationMode, executionDays, useTypesafeJev, bypassOntology);
      processAIResponse(response, textToSubmit);
    } catch (error) {
      console.error('Error en generación APU con IA:', error);
      const status = error.response?.status;
      const detail = error.response?.data?.detail;
      const detailText = typeof detail === 'object' && detail !== null
        ? (detail.message || JSON.stringify(detail))
        : detail;

      if (status === 403) {
        const errorMsg = detailText || 'No tienes una suscripción activa o permiso para utilizar el Generador de APU asistido por IA.';
        toast.error(errorMsg, { duration: 7000, icon: '🔒' });
        setSubscriptionErrorMsg(errorMsg);
        setShowSubscriptionModal(true);
      } else if (status === 401) {
        toast.error('Tu sesión ha expirado o no estás autenticado. Por favor inicia sesión nuevamente.', { duration: 5000 });
      } else {
        toast.error(detailText || 'Error al generar APU con IA. Inténtalo nuevamente.');
      }
    } finally {
      setLoading(false);
    }
  }, [chatHistory, isClarifying, processAIResponse, generationMode, useTypesafeJev]);

  const handleAcceptExactMatch = useCallback(async () => {
    if (!exactMatchCandidate) return;
    const itemCode = exactMatchCandidate.cod_par;
    const textPrompt = basePrompt;
    setExactMatchCandidate(null);
    await handleGenerate(textPrompt, false, true, false, itemCode);
  }, [exactMatchCandidate, basePrompt, handleGenerate]);

  const handleRejectExactMatch = useCallback(async () => {
    const textPrompt = basePrompt;
    setExactMatchCandidate(null);
    await handleGenerate(textPrompt, false, true, true, null);
  }, [basePrompt, handleGenerate]);

  const handleUpdateCompoundIndications = useCallback((customFactorsByTag) => {
    setItem(prevItem => {
      if (!prevItem || !Array.isArray(prevItem.sub_partidas_soporte) || prevItem.sub_partidas_soporte.length === 0) {
        return prevItem;
      }
      const subs = prevItem.sub_partidas_soporte;
      const traceByTag = {};
      (prevItem.compound_trace || []).forEach(t => {
        traceByTag[t.actividad] = t;
      });

      const factors = [];
      const rends = [];
      const newTrace = [];

      subs.forEach(s => {
        const tag = s.actividad;
        const prevT = traceByTag[tag] || {};
        const rawFactor = customFactorsByTag && customFactorsByTag[tag] !== undefined
          ? parseFloat(customFactorsByTag[tag])
          : parseFloat(prevT.f_por_ton ?? 1.0);
        const f = Number.isFinite(rawFactor) && rawFactor > 0 ? rawFactor : 0.0001;
        const r = parseFloat(s.rendimiento || prevT.rendimiento_base || 1.0) || 1.0;
        factors.push(f);
        rends.push(r);
        newTrace.push({
          actividad: tag,
          unidad: s.unidad_resultante || prevT.unidad || 'm3',
          f_por_ton: f,
          rendimiento_base: r,
          share: s.share ?? prevT.share ?? 1.0,
        });
      });

      const crewDaysPerTon = factors.reduce((acc, f, idx) => acc + (f / rends[idx]), 0);
      const baseMasterPerf = crewDaysPerTon > 0 ? (1.0 / crewDaysPerTon) : 1.0;

      // 1. Consolidar mano de obra por oficio en cantidades enteras >= 1
      const laborBuckets = {};
      let targetMoPerTon = 0;

      subs.forEach((s, idx) => {
        const f = factors[idx];
        const r = rends[idx];
        const d_i = f / r;
        const subApu = s.apu || {};

        (subApu.labors || []).forEach(l => {
          const qty = Math.max(1, Math.round(parseFloat(l.cantidad) || 1));
          const jornal = parseFloat(l.jornal) || 0;
          const bono = parseFloat(l.bono) || 0;
          const rate = (jornal + bono) > 0 ? (jornal + bono) : (parseFloat(l.precio_unitario) || 0);
          targetMoPerTon += d_i * qty * rate;

          const descUp = String(l.descripcion || '').trim().toUpperCase();
          const roleKey = String(l.codigo || l.cod_ins || descUp || 'OBRERO').trim().toUpperCase();
          if (!laborBuckets[roleKey]) {
            laborBuckets[roleKey] = {
              descUp,
              template: { ...l, jornal: jornal || rate, bono },
              weightedPersonDays: d_i * qty,
              activeDays: d_i,
              maxQty: qty,
              sumQty: qty,
              tags: [s.actividad],
            };
          } else {
            laborBuckets[roleKey].weightedPersonDays += d_i * qty;
            laborBuckets[roleKey].sumQty += qty;
            if (qty > laborBuckets[roleKey].maxQty) {
              laborBuckets[roleKey].maxQty = qty;
            }
            if (!laborBuckets[roleKey].tags.includes(s.actividad)) {
              laborBuckets[roleKey].tags.push(s.actividad);
              laborBuckets[roleKey].activeDays += d_i;
            }
          }
        });
      });

      const newLabors = [];
      let masterCrewDailyCost = 0;
      Object.values(laborBuckets).forEach(bucket => {
        const activeDays = bucket.activeDays || crewDaysPerTon || 1;
        const avgWorkers = activeDays > 0 ? (bucket.weightedPersonDays / activeDays) : 1;
        let intWorkers = Math.max(1, Math.round(avgWorkers));
        if ((bucket.descUp.includes('AYUDANTE') || bucket.descUp.includes('OBRERO')) && bucket.tags.length >= 2) {
          intWorkers = Math.max(
            intWorkers,
            bucket.maxQty,
            Math.min(8, Math.round(bucket.sumQty * 0.65))
          );
        }
        const jornal = parseFloat(bucket.template.jornal) || 0;
        const bono = parseFloat(bucket.template.bono) || 0;
        const costoDia = intWorkers * (jornal + bono);
        masterCrewDailyCost += costoDia;
        newLabors.push({
          ...bucket.template,
          cantidad: intWorkers,
          costo_dia: Number(costoDia.toFixed(4)),
          actividad_origen: bucket.tags.join(', '),
        });
      });

      const masterPerf = (targetMoPerTon > 0 && masterCrewDailyCost > 0)
        ? Math.max(0.01, Number((masterCrewDailyCost / targetMoPerTon).toFixed(2)))
        : Math.max(0.01, Number(baseMasterPerf.toFixed(2)));

      newLabors.forEach(lab => {
        lab.total = Number((lab.costo_dia / masterPerf).toFixed(4));
      });

      // 2. Escalar y consolidar materiales y equipos con masterPerf
      const matBuckets = {};
      const eqBuckets = {};

      subs.forEach((s, idx) => {
        const f = factors[idx];
        const r = rends[idx];
        const dayScale = (f * masterPerf) / r;
        const subApu = s.apu || {};

        (subApu.materials || []).forEach((m, mIdx) => {
          const cant = (parseFloat(m.cantidad) || 0) * f;
          const mKey = `${String(m.codigo || m.cod_ins || '').trim().toUpperCase()}::${String(m.descripcion || mIdx).trim().toUpperCase()}`;
          if (!matBuckets[mKey]) {
            matBuckets[mKey] = { item: { ...m, cantidad: cant }, tags: [s.actividad] };
          } else {
            matBuckets[mKey].item.cantidad += cant;
            if (!matBuckets[mKey].tags.includes(s.actividad)) {
              matBuckets[mKey].tags.push(s.actividad);
            }
          }
        });

        (subApu.equipments || []).forEach((e, eIdx) => {
          const cant = (parseFloat(e.cantidad) || 0) * dayScale;
          const eKey = `${String(e.codigo || e.cod_ins || '').trim().toUpperCase()}::${String(e.descripcion || eIdx).trim().toUpperCase()}`;
          if (!eqBuckets[eKey]) {
            eqBuckets[eKey] = { item: { ...e, cantidad: cant }, tags: [s.actividad] };
          } else {
            eqBuckets[eKey].item.cantidad += cant;
            if (!eqBuckets[eKey].tags.includes(s.actividad)) {
              eqBuckets[eKey].tags.push(s.actividad);
            }
          }
        });
      });

      const newMaterials = Object.values(matBuckets).map(mb => {
        const m = mb.item;
        const cant = Number(m.cantidad.toFixed(4));
        const pu = parseFloat(m.precio_unitario) || 0;
        const desp = parseFloat(m.desperdicio) || 0;
        const factorDesp = desp > 0 ? 1.0 + (desp / 100.0) : 1.0;
        return {
          ...m,
          cantidad: cant,
          total: Number((cant * pu * factorDesp).toFixed(4)),
          actividad_origen: mb.tags.join(', '),
        };
      });

      const newEquipments = Object.values(eqBuckets).map(eb => {
        const e = eb.item;
        const cant = Math.max(0.01, Number(e.cantidad.toFixed(2)));
        const pu = parseFloat(e.precio_unitario) || 0;
        const dep = parseFloat(e.depreciacion) || 1.0;
        const costoDia = cant * pu * dep;
        return {
          ...e,
          cantidad: cant,
          costo_dia: Number(costoDia.toFixed(4)),
          total: Number((costoDia / masterPerf).toFixed(4)),
          actividad_origen: eb.tags.join(', '),
        };
      });

      toast.success('Indicaciones aplicadas al APU maestro en toneladas');
      return {
        ...prevItem,
        performance: masterPerf,
        rendimiento: masterPerf,
        materials: newMaterials,
        equipments: newEquipments,
        labors: newLabors,
        compound_trace: newTrace,
      };
    });
  }, []);

  return {
    loading,
    item,
    setItem,
    generationMode,
    setGenerationMode: updateGenerationMode,
    useTypesafeJev,
    setUseTypesafeJev: updateUseTypesafeJev,
    jevAnalysis,
    isClarifying,
    setIsClarifying,
    aiClarificationMessage,
    aiClarificationRecommendation,
    aiClarificationCode,
    aiClarificationType,
    aiOptions,
    aiQuestions,
    aiGuiaRedaccion,
    exactMatchCandidate,
    setExactMatchCandidate,
    basePrompt,
    setBasePrompt,
    debugInfo,
    showSubscriptionModal,
    setShowSubscriptionModal,
    subscriptionErrorMsg,
    setSubscriptionErrorMsg,
    handleGenerate,
    handleAcceptExactMatch,
    handleRejectExactMatch,
    handleUpdateCompoundIndications,
    dismissClarification
  };
}
