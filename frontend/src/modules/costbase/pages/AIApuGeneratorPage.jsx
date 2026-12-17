import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Loader, Save, Printer, Zap, CheckCircle2, AlertCircle, AlertTriangle, FileCode, BarChart3, X } from 'lucide-react';
import { toast } from 'react-hot-toast';

import { AuthContext } from '../../../context/AuthContext';
import { useUserCostos } from '../../../context/UserCostosContext';
import { saveCustomApu, fetchApuDetails } from '../services/cost360Service';
import { getGuestAiQuota, getAiApuStats } from '../services/costbaseService';
import { cost360DatabaseService } from '../../../services/cost360DatabaseService';
import { useCost360Search } from '../hooks/useCost360Search';
import { saveDebugJsonFile } from '../../../utils/debugStorage';

import ApuEditorUI from '../../../components/ApuEditorUI';
import ExportApuExcelButton from '../components/ExportApuExcelButton';
import PrintAPUModal from '../../../components/PrintAPUModal';
import PrintAPULayout from '../../../components/PrintAPULayout';
import SubscriptionRequestModal from '../../../components/SubscriptionRequestModal';

import ApuGeneratorHeader from '../components/ai-generator/ApuGeneratorHeader';
import ExactMatchCard from '../components/ai-generator/ExactMatchCard';
import ClarificationAlertCard from '../components/ai-generator/ClarificationAlertCard';
import CompoundSubpartidasPanel from '../components/ai-generator/CompoundSubpartidasPanel';
import GuidedAssistantModal from '../components/ai-generator/GuidedAssistantModal';
import ImportFromDbPanel from '../components/ai-generator/ImportFromDbPanel';

import { useGuidedAssistant } from '../hooks/useGuidedAssistant';
import { useApuGenerator } from '../hooks/useApuGenerator';

export default function AIApuGeneratorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const modeParam = searchParams.get('mode');
  const guidedParam = searchParams.get('guided');
  const basePath = location.pathname.startsWith('/catalogo')
    ? '/catalogo'
    : location.pathname.startsWith('/cost360')
    ? '/cost360'
    : '/costbase';

  const { user } = useContext(AuthContext);
  const isSuperAdmin = Boolean(
    user?.is_superadmin === true ||
    user?.email === 'admin@arko360.net' ||
    user?.role === 'superadmin'
  );
  const { costosConfig, updateCostosConfig } = useUserCostos();

  const [creationMode, setCreationMode] = useState(modeParam || 'ia');
  const [prompt, setPrompt] = useState('');
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [databases, setDatabases] = useState([]);
  const [selectedDatabase, setSelectedDatabase] = useState('master');
  const [saveAlertState, setSaveAlertState] = useState(null);
  const [isRedirectingToBot, setIsRedirectingToBot] = useState(false);
  const [guestQuota, setGuestQuota] = useState(null);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [aiStats, setAiStats] = useState(null);

  // Print state
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState(null);

  // Settings de costos
  const [settings, setSettings] = useState(() => ({
    fcas_percent: costosConfig?.fcas ?? 417,
    admin_percent: costosConfig?.porcentajeAdministracion ?? 15.0,
    profit_percent: costosConfig?.porcentajeUtilidad ?? 10.0,
    iva_percent: 0,
    labor_bonus: costosConfig?.fcasBonoInFcas ? 0 : (costosConfig?.fcasLaborBonus ?? 0),
    bono_in_fcas: costosConfig?.fcasBonoInFcas ?? false,
    currency: 'USD'
  }));

  useEffect(() => {
    if (costosConfig) {
      setSettings(prev => ({
        ...prev,
        fcas_percent: costosConfig.fcas ?? prev.fcas_percent,
        admin_percent: costosConfig.porcentajeAdministracion ?? prev.admin_percent,
        profit_percent: costosConfig.porcentajeUtilidad ?? prev.profit_percent,
        labor_bonus: costosConfig.fcasBonoInFcas ? 0 : (costosConfig.fcasLaborBonus ?? prev.labor_bonus),
        bono_in_fcas: costosConfig.fcasBonoInFcas ?? prev.bono_in_fcas,
      }));
    }
  }, [costosConfig]);

  // Hook generador de APU con IA
  const generator = useApuGenerator({ setSettings });

  useEffect(() => {
    if (user) {
      setGuestQuota(null);
      return;
    }
    let mounted = true;
    getGuestAiQuota()
      .then((q) => {
        if (mounted && q) setGuestQuota(q);
      })
      .catch(() => {
        if (mounted) setGuestQuota({ used: 0, limit: 2, remaining: 2 });
      });
    return () => {
      mounted = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user && generator.item?.guest_quota) {
      setGuestQuota(generator.item.guest_quota);
    }
  }, [user, generator.item]);

  // Hook del asistente guiado (chatbot)
  const guided = useGuidedAssistant({
    user,
    initialGuided: guidedParam !== null ? guidedParam === 'true' : true,
    onComplete: (finalPrompt, source, unit, executionDays, bypassOntology = false) => {
      setPrompt(finalPrompt);
      if (generator?.setBasePrompt) {
        generator.setBasePrompt(finalPrompt);
      }
      if (unit) setSelectedUnit(unit);
      generator.handleGenerate(finalPrompt, false, false, false, null, source, unit, executionDays, bypassOntology);
    }
  });

  // Hook de búsqueda en bases de datos para modo importación
  const searchProps = useCost360Search({
    databaseId: selectedDatabase,
    onlyCoded: true,
    limit: 50,
    autoSearch: creationMode === 'import'
  });

  // Cargar bases de datos disponibles
  useEffect(() => {
    const loadDatabases = async () => {
      try {
        const dbs = await cost360DatabaseService.getAll();
        const loadedDbs = dbs.databases || [];
        if (!loadedDbs.find(db => db.id === 'personalizada')) {
          loadedDbs.push({ id: 'personalizada', name: 'Base Personalizada', is_master: false });
        }
        setDatabases(loadedDbs);
      } catch (err) {
        console.error('Error loading databases', err);
      }
    };
    loadDatabases();
  }, []);

  // Manejo de eventos afterprint
  useEffect(() => {
    if (printOptions) {
      const handleAfterPrint = () => {
        setPrintOptions(null);
        setPrintModalOpen(false);
      };
      window.addEventListener('afterprint', handleAfterPrint);
      setTimeout(() => {
        window.print();
      }, 300);
      return () => window.removeEventListener('afterprint', handleAfterPrint);
    }
  }, [printOptions]);

  // Manejo de parámetros de URL para sincronizar modos
  useEffect(() => {
    const targetMode = modeParam || 'ia';
    setCreationMode(targetMode);

    if (targetMode === 'manual') {
      handleCreateManual();
    } else if (targetMode === 'import') {
      generator.setItem(null);
    } else if (targetMode === 'ia') {
      generator.setItem(null);
      guided.setIsGuidedMode(true);
      guided.setEntryModeSource('chat');
      guided.lastEntrySourceRef.current = 'chat';
    }
  }, [modeParam, guidedParam]);

  const handleCreateManual = () => {
    setSettings(prev => ({ ...prev, iva_percent: 0 }));
    generator.setItem({
      cod_par: 'CUST-' + Math.floor(Math.random() * 10000),
      description: 'Nueva Partida Personalizada',
      unit: 'und',
      performance: 1,
      materials: [],
      equipments: [],
      labors: [],
      advertencias: []
    });
  };

  const handleImportApu = async (itemCode) => {
    try {
      generator.setItem(null);
      const data = await fetchApuDetails(itemCode, selectedDatabase);
      guided.setIsGuidedMode(false);
      setSettings(prev => ({ ...prev, iva_percent: 0 }));
      generator.setItem({
        cod_par: data.partida.CodPar,
        description: data.partida.Descri,
        unit: data.partida.UniPar,
        performance: data.partida.RenPar || 1,
        materials: (data.materiales || []).map(m => ({
          id: m.codigo,
          codigo: m.codigo,
          descripcion: m.descripcion,
          unidad: m.unidad,
          cantidad: m.cantidad,
          precio_unitario: m.precio_unitario,
          desperdicio: m.desperdicio || 5,
          origen: 'historico'
        })),
        equipments: (data.equipos || []).map(e => ({
          id: e.codigo,
          codigo: e.codigo,
          descripcion: e.descripcion,
          unidad: 'día',
          cantidad: e.cantidad,
          precio_unitario: e.precio_unitario,
          depreciacion: e.depreciacion || 1.0,
          origen: 'historico'
        })),
        labors: (data.mano_obra || []).map(l => ({
          id: l.codigo,
          codigo: l.codigo,
          descripcion: l.descripcion,
          unidad: 'día',
          cantidad: l.cantidad,
          jornal: l.jornal,
          bono: l.bono,
          origen: 'historico'
        })),
        advertencias: []
      });
      toast.success('APU importado correctamente. Ahora puedes editarlo.');
      searchProps.setSearchQuery('');
    } catch (err) {
      console.error(err);
      toast.error('Error importando APU');
    }
  };

  const handleSave = async () => {
    if (!generator.item) return;
    if (!user) {
      toast('Regístrate gratis para guardar este APU en tu catálogo personal.');
      navigate('/register');
      return;
    }
    setSaving(true);
    try {
      const desc = generator.item.description || generator.item.descripcion || '';
      const unit = generator.item.unit || generator.item.unidad || 'und';
      const perf = parseFloat(generator.item.performance || generator.item.rendimiento || 1.0) || 1.0;

      if (!desc.trim()) {
        setSaveAlertState({
          type: 'warning',
          title: 'Descripción Requerida',
          message: 'La partida debe tener una descripción para guardarse.'
        });
        setTimeout(() => setSaveAlertState(null), 3000);
        return;
      }

      await saveCustomApu({
        description: desc.trim(),
        unit: unit.trim(),
        performance: perf,
        apu_data: JSON.stringify(generator.item)
      });

      // 1. Quitar el APU inmediatamente
      generator.setItem(null);
      setPrompt('');
      setSelectedUnit(null);

      // 2. Prevenir la apertura del chatbot mientras el alert esté visible
      setIsRedirectingToBot(true);

      // 3. Mostrar el alert centrado en pantalla con colores estándar
      setSaveAlertState({
        type: 'success',
        title: 'APU Guardado Exitosamente',
        message: 'Redirigiendo al Asistente Guiado...'
      });

      // 4. Una vez ocultado el alert, abrir la pantalla del chatbot
      setTimeout(() => {
        setSaveAlertState(null);
        setIsRedirectingToBot(false);
        guided.resetChatbot(1, '');
        guided.setIsGuidedMode(true);
        guided.setEntryModeSource('chat');
        guided.lastEntrySourceRef.current = 'chat';
        navigate(`${basePath}/ai-generator?mode=ia&guided=true`, { replace: true });
      }, 1800);

    } catch (error) {
      console.error('Error al guardar APU personalizado:', error);
      const msg = error.response?.data?.detail || error.message || 'Error al guardar APU';
      setSaveAlertState({
        type: 'error',
        title: 'Error al guardar APU',
        message: typeof msg === 'string' ? msg : 'Error al guardar APU'
      });
      setTimeout(() => setSaveAlertState(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  const handleComponentChange = (type, compId, field, value) => {
    generator.setItem(prev => {
      if (!prev) return prev;
      const updated = { ...prev };
      updated[type] = (updated[type] || []).map(c => {
        if (c.id === compId) {
          const isNumeric = ['cantidad', 'precio_unitario', 'desperdicio', 'depreciacion', 'jornal'].includes(field);
          return { ...c, [field]: isNumeric ? (parseFloat(value) || 0) : value };
        }
        return c;
      });
      return updated;
    });
  };

  const handleAddRow = (type) => {
    generator.setItem(prev => {
      if (!prev) return prev;
      const updated = { ...prev };
      const newRow = {
        id: 'NEW-' + Math.floor(Math.random() * 100000),
        codigo: '',
        descripcion: '',
        cantidad: 1,
        precio_unitario: 0,
      };

      if (type === 'materials') {
        newRow.unidad = 'und';
        newRow.desperdicio = 0;
      } else if (type === 'equipments') {
        newRow.depreciacion = 1.0;
      } else if (type === 'labors') {
        newRow.jornal = 0;
      }

      updated[type] = [...(updated[type] || []), newRow];
      return updated;
    });
  };

  const handleRemoveRow = (type, rowId) => {
    generator.setItem(prev => {
      if (!prev) return prev;
      const updated = { ...prev };
      updated[type] = (updated[type] || []).filter(c => c.id !== rowId);
      return updated;
    });
  };

  const handleSelectComponent = (type, compId, selectedData) => {
    generator.setItem(prev => {
      if (!prev) return prev;
      const updated = { ...prev };
      if (compId) {
        updated[type] = (updated[type] || []).map(c => {
          if (c.id === compId) {
            return {
              ...c,
              codigo: selectedData.codigo || c.codigo,
              descripcion: selectedData.descripcion || c.descripcion,
              precio_unitario: selectedData.precio_unitario != null ? selectedData.precio_unitario : c.precio_unitario,
              ...(type === 'materials' ? {
                unidad: selectedData.unidad || c.unidad,
                desperdicio: selectedData.desperdicio != null ? selectedData.desperdicio : (c.desperdicio ?? 5.0)
              } : {}),
              ...(type === 'equipments' ? {
                depreciacion: selectedData.depreciacion != null ? selectedData.depreciacion : (c.depreciacion ?? 1.0)
              } : {}),
              ...(type === 'labors' ? {
                jornal: selectedData.jornal != null ? selectedData.jornal : c.jornal,
                bono: selectedData.bono != null ? selectedData.bono : c.bono
              } : {})
            };
          }
          return c;
        });
      } else {
        const newRow = {
          id: 'SEL-' + Math.floor(Math.random() * 100000),
          codigo: selectedData.codigo || '',
          descripcion: selectedData.descripcion || '',
          cantidad: 1,
          precio_unitario: selectedData.precio_unitario || 0,
        };
        if (type === 'materials') {
          newRow.unidad = selectedData.unidad || 'und';
          newRow.desperdicio = selectedData.desperdicio != null ? selectedData.desperdicio : 5;
        } else if (type === 'equipments') {
          newRow.unidad = selectedData.unidad || 'Día';
          newRow.depreciacion = selectedData.depreciacion != null ? selectedData.depreciacion : 1.0;
        } else if (type === 'labors') {
          newRow.unidad = selectedData.unidad || 'Día';
          newRow.jornal = selectedData.jornal || 0;
          newRow.bono = selectedData.bono || 0;
        }
        updated[type] = [...(updated[type] || []), newRow];
      }
      return updated;
    });
  };

  // Limpiar temporizadores de carga en cuanto se genera el APU
  useEffect(() => {
    if (generator.item) {
      if (guided?.clearLoadingTimeouts) {
        guided.clearLoadingTimeouts();
      }
      if (guided?.setChatbotLoadingStage) {
        guided.setChatbotLoadingStage(0);
      }
    }
  }, [generator.item]);

  // Sincronizar aclaratoria técnica de la IA directamente en el flujo del Chatbot Guiado
  useEffect(() => {
    if (generator.isClarifying && generator.aiClarificationMessage) {
      if (guided?.injectClarification) {
        const currentBase = (prompt && prompt.trim())
          || (generator.basePrompt && generator.basePrompt.trim())
          || '';
        guided.injectClarification({
          message: generator.aiClarificationMessage,
          options: generator.aiOptions || [],
          prompt: currentBase,
          unit: selectedUnit
        });
        generator.dismissClarification();
      }
    }
  }, [generator.isClarifying, generator.aiClarificationMessage, generator.aiOptions, prompt, selectedUnit, generator.basePrompt]);

  const handleBackNavigation = () => {
    if (generator.item) {
      generator.setItem(null);
      setSelectedUnit(null);
      setPrompt('');
      if (generator?.dismissClarification) {
        generator.dismissClarification();
      }
      if (guided?.clearLoadingTimeouts) {
        guided.clearLoadingTimeouts();
      }
      if (guided?.resetChatbot) {
        guided.resetChatbot(0, '');
      }
      if (guided?.setChatInputValue) {
        guided.setChatInputValue('');
      }
      if (creationMode === 'import') {
        navigate(`${basePath}/ai-generator?mode=import`);
      } else if (creationMode === 'manual') {
        navigate(basePath);
      } else if (creationMode === 'ia') {
        guided.setIsGuidedMode(true);
        guided.setEntryModeSource('chat');
        guided.lastEntrySourceRef.current = 'chat';
        navigate(`${basePath}/ai-generator?mode=ia`);
      }
    } else {
      navigate(basePath);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24">
      {/* CABECERA Y TOOLBAR */}
      <ApuGeneratorHeader
        creationMode={creationMode}
        item={generator.item}
        onBack={handleBackNavigation}
        generationMode={generator.generationMode}
        setGenerationMode={generator.updateGenerationMode || generator.setGenerationMode}
        useTypesafeJev={generator.useTypesafeJev}
        setUseTypesafeJev={generator.updateUseTypesafeJev || generator.setUseTypesafeJev}
        isSuperAdmin={isSuperAdmin}
      />

      {/* BANNER CUOTA GRATUITA PARA INVITADOS */}
      {!user && guestQuota && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
          <span>
            <strong>Prueba gratuita sin registro:</strong> te quedan{' '}
            <span className="font-bold text-sky-700">{guestQuota.remaining} de {guestQuota.limit}</span>{' '}
            APUs con IA.
          </span>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer transition-colors"
          >
            Registrarse gratis
          </button>
        </div>
      )}

      {/* BOTÓN ESTADÍSTICAS IA (SOLO SUPERADMIN) */}
      {isSuperAdmin && (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={async () => {
              setStatsModalOpen(true);
              setStatsLoading(true);
              try {
                const data = await getAiApuStats();
                setAiStats(data);
              } catch (err) {
                toast.error(err?.response?.data?.detail || 'No se pudieron cargar las estadísticas de IA');
              } finally {
                setStatsLoading(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <BarChart3 size={14} />
            Estadísticas IA
          </button>
        </div>
      )}

      {/* PANEL DE IMPORTACIÓN DESDE BD */}
      {creationMode === 'import' && !generator.item && (
        <ImportFromDbPanel
          selectedDatabase={selectedDatabase}
          setSelectedDatabase={setSelectedDatabase}
          databases={databases}
          searchProps={searchProps}
          totalMatches={searchProps.totalResults}
          searchResults={searchProps.results}
          onImportApu={handleImportApu}
        />
      )}

      {/* GENERADOR CON IA */}
      {creationMode === 'ia' && !generator.item && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8 animate-in fade-in slide-in-from-top-2 duration-300">
          
          {/* TARJETA MATCH EXACTO */}
          <ExactMatchCard
            candidate={generator.exactMatchCandidate}
            onAccept={generator.handleAcceptExactMatch}
            onReject={generator.handleRejectExactMatch}
          />

          {/* FALLBACK: TARJETA ÁMBAR DE ACLARATORIA (solo si no hay chatbot) */}
          {generator.isClarifying && !guided?.injectClarification && (
            <ClarificationAlertCard
              message={generator.aiClarificationMessage}
              recommendation={generator.aiClarificationRecommendation}
              questions={generator.aiQuestions}
              options={generator.aiOptions}
              internalCode={generator.aiClarificationCode}
              clarificationType={generator.aiClarificationType}
              entryModeSource={guided.entryModeSource}
              onDismiss={generator.dismissClarification}
              onCancel={() => {
                generator.dismissClarification();
                navigate(`${basePath}/ai-generator?mode=ia`, { replace: true });
              }}
              onClarificationSubmit={(answerText, unit) => {
                const currentBase = (prompt && prompt.trim())
                  || (generator.basePrompt && generator.basePrompt.trim())
                  || (generator.chatHistory?.length > 0 ? generator.chatHistory[generator.chatHistory.length - 1].content?.trim() : '')
                  || '';
                const combined = currentBase ? `${currentBase}, ${answerText.trim()}` : answerText.trim();
                setPrompt(combined);
                if (generator?.setBasePrompt) {
                  generator.setBasePrompt(combined);
                }
                if (unit) {
                  setSelectedUnit(unit);
                }
                generator.handleGenerate(combined, false, false, false, null, 'chat', unit || selectedUnit, null, true);
              }}
              onStartGuided={() => {
                generator.dismissClarification();
                setPrompt('');
                setSelectedUnit(null);
                guided.resetChatbot(1, '');
                guided.setIsGuidedMode(true);
                guided.setEntryModeSource('chat');
                guided.lastEntrySourceRef.current = 'chat';
                navigate(`${basePath}/ai-generator?mode=ia`, { replace: true });
              }}
              onResetChatbot={() => {
                generator.dismissClarification();
                guided.resetChatbot(0, '');
                guided.setIsGuidedMode(true);
                setPrompt('');
                setSelectedUnit(null);
                guided.setEntryModeSource('chat');
                guided.lastEntrySourceRef.current = 'chat';
                navigate(`${basePath}/ai-generator?mode=ia`, { replace: true });
              }}
            />
          )}

          {/* ASISTENTE GUIADO (CHATBOT) - MODO ÚNICO */}
          {!isRedirectingToBot && !generator.item && (!generator.isClarifying || guided?.injectClarification) && (
            <GuidedAssistantModal
              isOpen={true}
              onClose={() => navigate(basePath)}
              currentChatStep={guided.currentChatStep}
              guidedMessages={guided.guidedMessages}
              guidedAccion={guided.guidedAccion}
              guidedElemento={guided.guidedElemento}
              guidedMaterial={guided.guidedMaterial}
              chatbotLoadingStage={guided.chatbotLoadingStage}
              chatInputValue={guided.chatInputValue}
              setChatInputValue={guided.setChatInputValue}
              handleChatSubmit={guided.handleChatSubmit}
              handleGoBack={guided.handleGoBack}
              isSuperAdmin={isSuperAdmin}
              generationMode={generator.generationMode}
              setGenerationMode={generator.updateGenerationMode || generator.setGenerationMode}
              useTypesafeJev={generator.useTypesafeJev}
              setUseTypesafeJev={generator.setUseTypesafeJev}
              waitingForGlobalDays={guided.waitingForGlobalDays}
              waitingForClarification={guided.waitingForClarification}
              chatPlaceholder={guided.chatPlaceholder}
              isFreeformMode={guided.isFreeformMode}
            />
          )}
        </div>
      )}

      {/* IMPRESIÓN DE APU */}
      {printOptions && generator.item && (
        <PrintAPULayout 
          partida={generator.item} 
          materiales={generator.item.materials || []} 
          equipos={generator.item.equipments || []} 
          mano_obra={generator.item.labors || []} 
          options={{ ...settings, ...printOptions }} 
        />
      )}
      
      {printModalOpen && (
        <PrintAPUModal 
          isOpen={printModalOpen}
          onClose={() => setPrintModalOpen(false)} 
          onPrint={(options) => setPrintOptions(options)} 
        />
      )}

      {/* EDITOR DE APU (CUANDO SE HA GENERADO O IMPORTADO UN ITEM) */}
      {generator.item && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-end mb-4 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-3">
              {isSuperAdmin && generator.debugInfo && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await saveDebugJsonFile(generator.debugInfo);
                      if (res && res.method === 'filesystem') {
                        toast.success(`Debug guardado en ${res.dirName}/${res.filename}`, { icon: '📁' });
                      } else {
                        toast.success('Debug JSON descargado exitosamente', { icon: '📥' });
                      }
                    } catch (err) {
                      console.error('Error descargando Debug JSON:', err);
                      toast.error('Error al descargar Debug JSON');
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all duration-200 border border-slate-700 cursor-pointer"
                  title="Descargar auditoría técnica completa en JSON (Motor v3)"
                >
                  <FileCode size={16} className="text-purple-400" />
                  <span>Debug JSON</span>
                </button>
              )}
              <button
                onClick={() => setPrintModalOpen(true)}
                className="p-2 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 hover:text-blue-600 hover:border-blue-400 hover:shadow-md transition-all duration-200 shadow-sm cursor-pointer"
                title="Imprimir"
              >
                <Printer size={20} />
              </button>
              <ExportApuExcelButton
                item={generator.item}
                settings={settings}
              />
            </div>
          </div>

          {/* COMPARATIVA CON TYPESAFE AI (JEV SYSTEM ONE) */}
          {generator.jevAnalysis && (
            <div className="mb-6 p-4 bg-gradient-to-r from-teal-50/80 via-white to-emerald-50/70 border border-teal-300/80 rounded-2xl shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-teal-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
                    <Zap size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-800">
                        Evaluación Comparativa: TypeSafe AI (Jev System One)
                      </h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-teal-100 text-teal-800 border border-teal-200">
                        {generator.jevAnalysis.model || 'jev-latest'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Decisión estructurada y tipada ejecutada en sub-segundo en paralelo a la síntesis principal.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 bg-white border border-teal-200 rounded-lg text-teal-700 shadow-xs flex items-center gap-1">
                    ⚡ {generator.jevAnalysis.latency_ms || 450} ms
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 bg-white/80 rounded-xl border border-teal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Categoría Jev</div>
                  <div className="font-bold text-slate-800 mt-0.5 capitalize truncate">
                    {generator.jevAnalysis.detected_category ? generator.jevAnalysis.detected_category.replace(/_/g, ' ') : 'N/A'}
                  </div>
                  <div className="text-[10px] text-teal-600 font-medium mt-0.5">
                    {Math.round((generator.jevAnalysis.category_confidence || 1) * 100)}% certeza
                  </div>
                </div>

                <div className="p-2.5 bg-white/80 rounded-xl border border-teal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Unidad Sugerida</div>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {generator.jevAnalysis.suggested_unit || 'm3'}
                  </div>
                  <div className="text-[10px] text-teal-600 font-medium mt-0.5">
                    {Math.round((generator.jevAnalysis.unit_confidence || 1) * 100)}% certeza
                  </div>
                </div>

                <div className="p-2.5 bg-white/80 rounded-xl border border-teal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Validez Técnica</div>
                  <div className="font-bold text-emerald-700 mt-0.5 flex items-center gap-1">
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    <span>{generator.jevAnalysis.is_valid_construction_prompt ? 'Partida Válida' : 'No Técnica'}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                    {Math.round((generator.jevAnalysis.construction_validity_confidence || 1) * 100)}% confianza
                  </div>
                </div>

                <div className="p-2.5 bg-white/80 rounded-xl border border-teal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Complejidad Estimada</div>
                  <div className="font-bold text-slate-800 mt-0.5 capitalize">
                    {generator.jevAnalysis.complexity || 'media'}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                    System One Decision
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {generator.item.advertencias && generator.item.advertencias.length > 0 && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-300 rounded-xl shadow-sm">
              <h4 className="text-amber-800 font-bold mb-2 flex items-center gap-2">⚠️ Advertencias del Análisis</h4>
              <ul className="list-disc list-inside text-sm text-amber-700 space-y-1">
                {generator.item.advertencias.map((adv, idx) => (
                  <li key={idx}>{adv}</li>
                ))}
              </ul>
            </div>
          )}

          {generator.item.sub_partidas_soporte && generator.item.sub_partidas_soporte.length > 0 && (
            <CompoundSubpartidasPanel
              subPartidas={generator.item.sub_partidas_soporte}
              compoundTrace={generator.item.compound_trace || []}
              supuestosTecnicos={generator.item.supuestos_tecnicos || []}
              totalTons={generator.item.total_tons_contrato}
              onApplyIndications={generator.handleUpdateCompoundIndications}
            />
          )}

          <ApuEditorUI
            item={generator.item}
            settings={settings}
            onHeaderChange={(field, value) => generator.setItem(prev => ({ ...prev, [field]: value }))}
            onHeaderBlur={() => {}}
            onComponentChange={handleComponentChange}
            onComponentBlur={() => {}}
            onRemoveRow={handleRemoveRow}
            onAddBlankRow={handleAddRow}
            onSelectComponent={handleSelectComponent}
            onAddSearchRow={(type, data) => handleSelectComponent(type, null, data)}
            onSettingsChange={(field, value) => {
              setSettings(prev => ({ ...prev, [field]: value }));
              const mapping = {
                fcas_percent: 'fcas',
                admin_percent: 'porcentajeAdministracion',
                profit_percent: 'porcentajeUtilidad',
                iva_percent: 'iva'
              };
              if (mapping[field]) {
                updateCostosConfig({ [mapping[field]]: value }).catch(() => {});
              }
            }}
          />

          {/* BOTÓN GUARDAR APU */}
          <div className="flex justify-end pt-6 border-t border-slate-200 mt-6">
            <button 
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 bg-blue-600 text-white px-8 py-3 rounded-xl hover:bg-blue-700 transition-colors shadow font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader className="animate-spin" size={20} /> : <Save size={20} />}
              {saving ? 'Guardando...' : 'Guardar APU Generado'}
            </button>
          </div>
        </div>
      )}

      {/* ALERT TIPO TOAST CENTRADO EN PANTALLA CON COLORES ESTÁNDAR */}
      {saveAlertState && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center pointer-events-none p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xl flex items-center gap-3.5 max-w-md w-full pointer-events-auto animate-in zoom-in-95 duration-200">
            {saveAlertState.type === 'success' && (
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            )}
            {saveAlertState.type === 'error' && (
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-bold shrink-0">
                <AlertCircle className="w-5 h-5 text-rose-600" />
              </div>
            )}
            {saveAlertState.type === 'warning' && (
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center font-bold shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
            )}
            <div className="flex-1">
              <h4 className="font-bold text-slate-800 text-sm sm:text-base">{saveAlertState.title}</h4>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{saveAlertState.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE SOLICITUD DE SUSCRIPCIÓN / PLANES */}
      <SubscriptionRequestModal
        isOpen={generator.showSubscriptionModal}
        onClose={() => generator.setShowSubscriptionModal(false)}
        limitType="apu"
      />

      {/* MODAL ESTADÍSTICAS DE GENERACIÓN IA (SUPERADMIN) */}
      {statsModalOpen && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <BarChart3 size={18} className="text-sky-600" />
                <h3 className="m-0 text-base font-bold text-slate-800">Estadísticas de Generación de APUs con IA</h3>
              </div>
              <button
                type="button"
                onClick={() => setStatsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {statsLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
                  <Loader size={18} className="animate-spin" /> Cargando estadísticas...
                </div>
              ) : aiStats ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                      <div className="text-[11px] font-bold text-sky-700 uppercase">Hoy</div>
                      <div className="text-2xl font-extrabold text-sky-950">{aiStats.today}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                      <div className="text-[11px] font-bold text-indigo-700 uppercase">Últimos 7 días</div>
                      <div className="text-2xl font-extrabold text-indigo-950">{aiStats.last_7_days}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] font-bold text-emerald-700 uppercase">Últimos 30 días</div>
                      <div className="text-2xl font-extrabold text-emerald-950">{aiStats.last_30_days}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-600 uppercase">Total histórico</div>
                      <div className="text-2xl font-extrabold text-slate-900">{aiStats.total}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold">
                      Invitados: {aiStats.by_actor?.guests ?? 0}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 font-semibold">
                      Registrados: {aiStats.by_actor?.registered ?? 0}
                    </span>
                    {Object.entries(aiStats.by_engine || {}).map(([eng, cnt]) => (
                      <span key={eng} className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {eng}: {cnt}
                      </span>
                    ))}
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600 text-left">
                        <tr>
                          <th className="px-3 py-2">Fecha</th>
                          <th className="px-3 py-2">Usuario</th>
                          <th className="px-3 py-2">Motor</th>
                          <th className="px-3 py-2">Código</th>
                          <th className="px-3 py-2">Descripción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(aiStats.recent || []).map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                              {row.created_at ? new Date(row.created_at).toLocaleString() : '-'}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-800">{row.actor}</td>
                            <td className="px-3 py-2 text-slate-600">{row.engine}</td>
                            <td className="px-3 py-2 font-mono text-slate-700">{row.cod_par || '-'}</td>
                            <td className="px-3 py-2 text-slate-700 max-w-xs truncate" title={row.prompt_preview}>
                              {row.prompt_preview}
                            </td>
                          </tr>
                        ))}
                        {(!aiStats.recent || aiStats.recent.length === 0) && (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                              Aún no hay generaciones registradas desde la activación del log.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">Sin datos.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
