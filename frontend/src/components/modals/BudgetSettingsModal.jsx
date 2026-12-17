import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Settings, X, DollarSign, Hash, Percent, UploadCloud, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { budgetService } from '../../services/budgetService';
import { useUserCostos } from '../../context/UserCostosContext';
import DecimalInput from '../DecimalInput';

export default function BudgetSettingsModal({ budget, onClose, onSave }) {
  const { costosConfig } = useUserCostos();
  const [configTab, setConfigTab] = useState('general');
  const [saving, setSaving] = useState(false);
  const [logoPreview, setLogoPreview] = useState(() => {
    // Cargar logo desde localStorage
    const savedLogo = localStorage.getItem(`budget_logo_${budget.id}`);
    return savedLogo || null;
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [settings, setSettings] = useState({
    name: budget.project_name || budget.name || '',
    currency: budget.currency || 'USD',
    exchange_rate: budget.exchange_rate ?? 1.0,
    fcas_percent: budget.fcas_percent ?? costosConfig?.fcas ?? 417.0,
    bono_in_fcas: budget.bono_in_fcas ?? (costosConfig?.fcasBonoInFcas ?? false),
    admin_percent: budget.admin_percent ?? 15.0,
    profit_percent: budget.profit_percent ?? 10.0,
    iva_percent: budget.iva_percent ?? 16.0,
    labor_bonus: budget.labor_bonus ?? 0.0,
    material_inflation: budget.material_inflation ?? 0.0,
    labor_inflation: budget.labor_inflation ?? 0.0,
    equipment_inflation: budget.equipment_inflation ?? 0.0,
    company_name: budget.company_name || '',
    company_rif: budget.company_rif || '',
    client_name: budget.client_name || '',
    project_name: budget.project_name || budget.name || '',
    ubicacion: budget.ubicacion || localStorage.getItem(`budget_ubicacion_${budget.id}`) || budget.location || ''
  });

  useEffect(() => {
    if (budget) {
      setSettings(prev => ({
        ...prev,
        name: budget.project_name || budget.name || prev.name,
        project_name: budget.project_name || budget.name || prev.project_name,
        currency: budget.currency || prev.currency,
        exchange_rate: budget.exchange_rate ?? prev.exchange_rate,
        fcas_percent: budget.fcas_percent ?? prev.fcas_percent,
        bono_in_fcas: budget.bono_in_fcas ?? prev.bono_in_fcas,
        admin_percent: budget.admin_percent ?? prev.admin_percent,
        profit_percent: budget.profit_percent ?? prev.profit_percent,
        iva_percent: budget.iva_percent ?? prev.iva_percent,
        labor_bonus: budget.labor_bonus ?? prev.labor_bonus,
        material_inflation: budget.material_inflation ?? prev.material_inflation,
        labor_inflation: budget.labor_inflation ?? prev.labor_inflation,
        equipment_inflation: budget.equipment_inflation ?? prev.equipment_inflation,
        company_name: budget.company_name || prev.company_name,
        company_rif: budget.company_rif || prev.company_rif,
        client_name: budget.client_name || prev.client_name,
        ubicacion: budget.ubicacion || localStorage.getItem(`budget_ubicacion_${budget.id}`) || budget.location || prev.ubicacion
      }));
    }
  }, [budget]);

  const handleLogoChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadingLogo(true);
      try {
        // Convertir imagen a base64
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64String = event.target.result;
          // Guardar en localStorage
          localStorage.setItem(`budget_logo_${budget.id}`, base64String);
          setLogoPreview(base64String);
          toast.success('Logo cargado exitosamente');
          setUploadingLogo(false);
        };
        reader.onerror = () => {
          toast.error('Error al leer la imagen');
          setUploadingLogo(false);
        };
        reader.readAsDataURL(file);
      } catch (error) {
        toast.error('Error al cargar el logo');
        console.error(error);
        setUploadingLogo(false);
      }
    }
  };

  const clearLogo = async () => {
    try {
      // Eliminar de localStorage
      localStorage.removeItem(`budget_logo_${budget.id}`);
      setLogoPreview(null);
      toast.success('Logo eliminado');
    } catch (error) {
      toast.error('Error al eliminar el logo');
    }
  };

  const handleSaveSettings = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const projectName = (settings.project_name || settings.name || budget?.project_name || budget?.name || '').trim();
      if (!projectName) {
        toast.error('El nombre de la obra / proyecto no puede estar vacío');
        setSaving(false);
        return;
      }

      const toNum = (val, defaultVal = 0.0) => {
        if (val === null || val === undefined || val === '') return defaultVal;
        if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
        const cleaned = String(val).replace(',', '.');
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) ? defaultVal : parsed;
      };

      const payload = {
        name: projectName,
        project_name: projectName,
        company_name: (settings.company_name || '').trim(),
        company_rif: (settings.company_rif || '').trim(),
        client_name: (settings.client_name || '').trim(),
        ubicacion: (settings.ubicacion || '').trim(),
        currency: settings.currency || 'USD',
        exchange_rate: toNum(settings.exchange_rate, 1.0),
        fcas_percent: toNum(settings.fcas_percent, 417.0),
        bono_in_fcas: Boolean(settings.bono_in_fcas),
        admin_percent: toNum(settings.admin_percent, 15.0),
        profit_percent: toNum(settings.profit_percent, 10.0),
        iva_percent: toNum(settings.iva_percent, 16.0),
        labor_bonus: toNum(settings.labor_bonus, 0.0),
        material_inflation: toNum(settings.material_inflation, 0.0),
        labor_inflation: toNum(settings.labor_inflation, 0.0),
        equipment_inflation: toNum(settings.equipment_inflation, 0.0),
      };

      let updated = null;
      if (budget?.id === 'example-demo' || budget?.is_demo) {
        updated = { ...budget, ...payload };
        try {
          const cachedDemo = sessionStorage.getItem('kosto_guest_example_demo');
          if (cachedDemo) {
            const parsed = JSON.parse(cachedDemo);
            sessionStorage.setItem('kosto_guest_example_demo', JSON.stringify({ ...parsed, ...payload }));
          }
        } catch (_) {}
      } else {
        updated = await budgetService.update(budget.id, payload);
      }

      try {
        localStorage.setItem(`budget_ubicacion_${budget.id}`, payload.ubicacion);
      } catch (_) {}

      toast.success('Configuración guardada exitosamente');
      if (typeof onSave === 'function') {
        onSave(updated || { ...budget, ...payload });
      } else if (typeof onClose === 'function') {
        onClose();
      }
    } catch (error) {
      console.error('Error guardando configuración:', error);
      toast.error(error.message || 'Error guardando configuración');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-full sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl bg-amber-100 rounded-none sm:rounded-2xl shadow-2xl overflow-hidden font-sans flex flex-col animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 sm:py-4 pt-safe bg-white/40 border-b border-amber-600/15 shrink-0">
          <h2 className="m-0 text-lg sm:text-xl font-bold text-amber-900 flex items-center gap-2">
            <Settings className="text-sky-600 shrink-0" size={20} /> <span className="truncate">Configuración del Presupuesto</span>
          </h2>
          <button 
            type="button"
            onClick={onClose}
            className="text-amber-700 hover:text-amber-900 p-2 touch-target flex items-center justify-center rounded-xl hover:bg-amber-200/50 transition-colors cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="flex border-b border-amber-600/15 px-4 sm:px-6 pt-3 sm:pt-4 bg-white/40 overflow-x-auto no-scrollbar shrink-0">
          <button
            className={`pb-3 px-4 font-medium text-sm transition-colors border-b-2 whitespace-nowrap ${configTab === 'general' ? 'border-sky-600 text-sky-700 font-bold' : 'border-transparent text-amber-700 hover:text-amber-900'}`}
            onClick={() => setConfigTab('general')}
          >
            Datos Generales
          </button>
          <button
            className={`pb-3 px-4 font-medium text-sm transition-colors border-b-2 whitespace-nowrap ${configTab === 'params' ? 'border-sky-600 text-sky-700 font-bold' : 'border-transparent text-amber-700 hover:text-amber-900'}`}
            onClick={() => setConfigTab('params')}
          >
            Parámetros de Cálculo
          </button>
        </div>

        <div className="px-4 sm:px-6 py-4 flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-4">
          {configTab === 'general' ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">Nombre de la Obra / Proyecto</label>
                <input 
                  type="text" 
                  value={settings.project_name}
                  onChange={e => setSettings({...settings, project_name: e.target.value, name: e.target.value})}
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  placeholder="Ej. Construcción de Muro Perimetral"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900">Empresa</label>
                  <input 
                    type="text" 
                    value={settings.company_name}
                    onChange={e => setSettings({...settings, company_name: e.target.value})}
                    className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900">RIF de la Empresa</label>
                  <input 
                    type="text" 
                    value={settings.company_rif}
                    onChange={e => setSettings({...settings, company_rif: e.target.value})}
                    className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">Contratante / Cliente</label>
                <input 
                  type="text" 
                  value={settings.client_name}
                  onChange={e => setSettings({...settings, client_name: e.target.value})}
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                />
              </div>
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">Ubicación de la Obra (Opcional)</label>
                <input 
                  type="text" 
                  value={settings.ubicacion || ''}
                  onChange={e => setSettings({...settings, ubicacion: e.target.value})}
                  placeholder="Ej. Barcelona, Anzoátegui"
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                />
              </div>
              <div className="flex flex-col gap-2 w-full mt-2">
                <label className="text-[13px] font-semibold text-amber-900">Logo de la Empresa (Opcional)</label>
                
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-4 flex-1 border-2 border-dashed border-sky-200 rounded-xl p-4 cursor-pointer bg-white/50 transition-all hover:border-sky-600 hover:bg-sky-100 group">
                    <div className="bg-sky-50 text-sky-600 p-2.5 rounded-full flex transition-colors group-hover:bg-sky-600 group-hover:text-white">
                      {uploadingLogo ? (
                        <UploadCloud size={24} className="animate-spin" />
                      ) : (
                        <UploadCloud size={24} />
                      )}
                    </div>
                    <div>
                      <p className="m-0 text-sm font-semibold text-sky-700">
                        {uploadingLogo ? 'Subiendo...' : 'Cargar imagen del logo'}
                      </p>
                    </div>
                    <input type="file" className="hidden" accept="image/png, image/jpeg, image/jpg" onChange={handleLogoChange} disabled={uploadingLogo} />
                  </label>
                  
                  {logoPreview && (
                    <div className="flex items-center gap-3 bg-white p-2 border border-sky-200 rounded-xl">
                      <img src={logoPreview} alt="Logo preview" className="w-12 h-12 object-contain rounded-md" />
                      <button 
                        type="button" 
                        onClick={clearLogo}
                        className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar logo"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Row 1: Moneda, Tasa, FCAS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                    <DollarSign size={14}/> Moneda Base
                  </label>
                  <select 
                    value={settings.currency}
                    onChange={e => setSettings({...settings, currency: e.target.value})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  >
                    <option value="USD">Dólares (USD)</option>
                    <option value="BS">Bolívares (BS)</option>
                    <option value="VES">Bolívares (VES)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                    <Hash size={14}/> Tasa (BS/USD)
                  </label>
                  <DecimalInput 
                    value={settings.exchange_rate}
                    onChange={val => setSettings({...settings, exchange_rate: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-0.5">
                    <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1 whitespace-nowrap">
                      <Percent size={14}/> FCAS Global (%)
                    </label>
                    {costosConfig?.fcasSavedProfiles && Object.keys(costosConfig.fcasSavedProfiles).length > 0 && (
                      <select 
                        className="text-[11px] bg-sky-50 text-sky-800 border border-sky-200 rounded-md px-1.5 py-0.5 outline-none hover:bg-sky-100 transition-colors cursor-pointer max-w-[125px] truncate"
                        onChange={(e) => {
                          if (e.target.value) {
                            const p = costosConfig.fcasSavedProfiles[e.target.value];
                            if (p && p.fcasPorcentaje != null) {
                              const isBonoInFcas = p.bonoInFcas ?? (p.fcasPorcentaje >= 1000);
                              setSettings(prev => ({ 
                                ...prev, 
                                fcas_percent: p.fcasPorcentaje,
                                bono_in_fcas: isBonoInFcas,
                                labor_bonus: isBonoInFcas ? 0.0 : (p.bonoDiario ?? prev.labor_bonus)
                              }));
                              toast.success(`FCAS ${p.fcasPorcentaje}% cargado desde "${e.target.value}"`);
                            }
                            e.target.value = "";
                          }
                        }}
                        defaultValue=""
                        title="Cargar porcentaje desde un cálculo de FCAS guardado"
                      >
                        <option value="" disabled>📁 Cargar cálculo...</option>
                        {Object.entries(costosConfig.fcasSavedProfiles).map(([pName, pData]) => (
                          <option key={pName} value={pName}>
                            {pName} ({pData.fcasPorcentaje}%)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <DecimalInput 
                    value={settings.fcas_percent}
                    onChange={val => setSettings({...settings, fcas_percent: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <input 
                      type="checkbox" 
                      id="budget_bono_in_fcas" 
                      checked={Boolean(settings.bono_in_fcas)} 
                      onChange={(e) => setSettings(prev => ({ ...prev, bono_in_fcas: e.target.checked }))} 
                      className="rounded text-sky-600 focus:ring-sky-500 h-3.5 w-3.5 cursor-pointer"
                    />
                    <label htmlFor="budget_bono_in_fcas" className="text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                      Bono diluido en FCAS
                    </label>
                  </div>
                </div>
              </div>
              
              {/* Row 2: Inflación Materiales, Equipos, Mano de Obra, Bono */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1 whitespace-nowrap">
                    <Percent size={14}/> Inf. Mat.
                  </label>
                  <DecimalInput 
                    value={settings.material_inflation}
                    onChange={val => setSettings({...settings, material_inflation: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1 whitespace-nowrap">
                    <Percent size={14}/> Inf. Eq.
                  </label>
                  <DecimalInput 
                    value={settings.equipment_inflation}
                    onChange={val => setSettings({...settings, equipment_inflation: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1 whitespace-nowrap">
                    <Percent size={14}/> Inf. M.O.
                  </label>
                  <DecimalInput 
                    value={settings.labor_inflation}
                    onChange={val => setSettings({...settings, labor_inflation: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1 whitespace-nowrap">
                    <DollarSign size={14}/> Bono {settings.bono_in_fcas ? '(En FCAS)' : ''}
                  </label>
                  <DecimalInput 
                    value={settings.bono_in_fcas ? 0 : settings.labor_bonus}
                    onChange={val => setSettings({...settings, labor_bonus: val})}
                    disabled={settings.bono_in_fcas}
                    className={`px-2 py-1 border rounded-xl text-sm outline-none transition-all ${
                      settings.bono_in_fcas 
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' 
                        : 'border-sky-200 text-sky-700 bg-sky-50 focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10'
                    }`}
                  />
                </div>
              </div>

              {/* Row 3: Admin, Utilidad, IVA */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                    <Percent size={14}/> Admin.
                  </label>
                  <DecimalInput 
                    value={settings.admin_percent}
                    onChange={val => setSettings({...settings, admin_percent: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                    <Percent size={14}/> Utilidad
                  </label>
                  <DecimalInput 
                    value={settings.profit_percent}
                    onChange={val => setSettings({...settings, profit_percent: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                    <Percent size={14}/> I.V.A
                  </label>
                  <DecimalInput 
                    value={settings.iva_percent}
                    onChange={val => setSettings({...settings, iva_percent: val})}
                    className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-safe border-t border-amber-600/15 flex items-center justify-end gap-3 sm:gap-4 bg-white/40 shrink-0">
          <button 
            type="button"
            onClick={onClose}
            className="bg-transparent border-none text-amber-700 text-sm font-semibold px-4 py-2.5 touch-target flex items-center justify-center cursor-pointer rounded-xl hover:bg-white/30 transition-colors"
          >
            Cancelar
          </button>
          <button 
            type="button"
            onClick={handleSaveSettings}
            disabled={saving}
            className="bg-sky-600 disabled:opacity-50 text-white border-none text-sm font-semibold px-5 py-2.5 touch-target flex items-center justify-center gap-2 rounded-xl cursor-pointer shadow-[0_4px_6px_rgba(2,132,199,0.2)] transition-all hover:bg-sky-700 hover:-translate-y-[1px]"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Guardando...</span>
              </>
            ) : (
              'Guardar Configuración'
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
