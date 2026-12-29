import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { X, UploadCloud, DollarSign, Hash, Percent, Trash2, Sparkles, FileText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { budgetService } from '../../services/budgetService';
import { useUserCostos } from '../../context/UserCostosContext';
import { AuthContext } from '../../context/AuthContext';
import { SiteConfigContext } from '../../App';
import DecimalInput from '../DecimalInput';
import AiScopeBudgetPanel from './AiScopeBudgetPanel';

export default function CreateBudgetModal({ onClose, onSuccess, onLimitReached }) {
  const { costosConfig } = useUserCostos();
  const { user } = useContext(AuthContext) || {};
  const { config: siteConfig } = useContext(SiteConfigContext) || {};
  const isSuperAdmin =
    user?.is_superadmin === true ||
    user?.email === 'admin@arko360.net' ||
    user?.role === 'superadmin' ||
    user?.is_admin === true;
  const canUseAiBuilder = isSuperAdmin || siteConfig?.showAiBudgetBuilder === true;

  const [creationMode, setCreationMode] = useState('manual'); // 'manual' | 'ai'
  const [loading, setLoading] = useState(false);
  const [logoPreview, setLogoPreview] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    company_name: '',
    company_rif: '',
    client_name: '',
    currency: 'USD',
    exchange_rate: 1.0,
    fcas_percent: costosConfig?.fcas ?? 417.0,
    bono_in_fcas: costosConfig?.fcasBonoInFcas ?? false,
    labor_bonus: costosConfig?.fcasBonoInFcas ? 0.0 : (costosConfig?.fcasLaborBonus ?? 0.0),
    admin_percent: costosConfig?.porcentajeAdministracion ?? 15.0,
    profit_percent: costosConfig?.porcentajeUtilidad ?? 10.0,
    iva_percent: costosConfig?.iva ?? 16.0
  });

  useEffect(() => {
    // Si la calculadora actualiza el config mientras el modal está abierto,
    // reflejar el nuevo FCAS (u otros valores) en el formulario.
    if (costosConfig) {
      setFormData(prev => ({
        ...prev,
        fcas_percent: costosConfig.fcas ?? prev.fcas_percent,
        bono_in_fcas: costosConfig.fcasBonoInFcas ?? prev.bono_in_fcas,
        labor_bonus: costosConfig.fcasBonoInFcas ? 0.0 : (costosConfig.fcasLaborBonus ?? prev.labor_bonus),
        admin_percent: costosConfig.porcentajeAdministracion ?? prev.admin_percent,
        profit_percent: costosConfig.porcentajeUtilidad ?? prev.profit_percent,
        iva_percent: costosConfig.iva ?? prev.iva_percent
      }));
    }
  }, [costosConfig]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('El nombre del proyecto es obligatorio');
      return;
    }
    
    try {
      setLoading(true);
      // Pass all the form data so the backend can save it upon creation
      const newBudget = await budgetService.create({ 
        ...formData,
        name: formData.name.trim(),
        project_name: formData.name.trim() // Usually the name is the project name
      });
      toast.success('Presupuesto creado con éxito. Redirigiendo a edición...', {
        duration: 2000,
      });
      setTimeout(() => {
        onSuccess(newBudget);
        setLoading(false);
      }, 1500);
    } catch (error) {
      console.error(error);
      setLoading(false);
      
      if (error.isLimitError || (error.detail && error.detail.toLowerCase().includes('límite'))) {
        if (onLimitReached) onLimitReached();
      } else {
        toast.error('Error al crear el presupuesto');
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setLogoPreview(url);
      setFormData(prev => ({ ...prev, logo: file }));
    }
  };

  const clearLogo = () => {
    setLogoPreview(null);
    setFormData(prev => ({ ...prev, logo: null }));
  };

  return createPortal(
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-0 sm:p-4">
      <div
        className={`w-full h-full ${
          creationMode === 'ai'
            ? 'sm:h-[86dvh] sm:max-w-3xl'
            : 'sm:h-auto sm:max-h-[92dvh] sm:max-w-[550px]'
        } bg-amber-100 rounded-none sm:rounded-2xl shadow-2xl overflow-hidden font-sans flex flex-col animate-in fade-in zoom-in-95 duration-200 transition-all`}
      >
        
        {/* Encabezado */}
        <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 sm:py-4 pt-safe bg-white/40 border-b border-amber-600/15 shrink-0 gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
            <h2 className="m-0 text-lg sm:text-xl font-bold text-amber-900">Nuevo Presupuesto</h2>
            {canUseAiBuilder && (
              <div className="inline-flex p-0.5 rounded-xl bg-amber-200/70 border border-amber-300/80 self-start">
                <button
                  type="button"
                  onClick={() => setCreationMode('manual')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    creationMode === 'manual'
                      ? 'bg-white text-amber-900 shadow-sm'
                      : 'text-amber-800/80 hover:text-amber-900'
                  }`}
                >
                  <FileText size={13} />
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => setCreationMode('ai')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    creationMode === 'ai'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-amber-900 hover:text-violet-800'
                  }`}
                >
                  <Sparkles size={13} />
                  Desde Descripción IA
                </button>
              </div>
            )}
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

        {creationMode === 'ai' && canUseAiBuilder ? (
          <div className="px-4 sm:px-6 py-4 flex-1 min-h-0 flex flex-col overflow-y-auto">
            <AiScopeBudgetPanel
              mode="create"
              budgetSettings={formData}
              onBudgetNameSuggested={(suggested) =>
                setFormData((prev) => (prev.name?.trim() ? prev : { ...prev, name: suggested }))
              }
              onSuccess={onSuccess}
              onCancel={onClose}
            />
          </div>
        ) : (
        /* Cuerpo del Formulario */
        <form onSubmit={handleSubmit} className="px-4 sm:px-6 py-4 flex-1 overflow-y-auto flex flex-col gap-4">
          
          {/* Línea 1: Nombre del Proyecto */}
          <div className="flex flex-col gap-2 w-full">
            <label className="text-[13px] font-semibold text-amber-900">
              Nombre del Proyecto <span className="text-red-500">*</span>
            </label>
            <input 
              type="text" 
              name="name"
              autoFocus
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="Ej. Construcción Casa Modelo A"
              className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
            />
          </div>

          {/* Línea 2: Empresa y RIF */}
          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900">Empresa</label>
              <input 
                type="text" 
                name="company_name"
                value={formData.company_name}
                onChange={handleChange}
                className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900">RIF / ID</label>
              <input 
                type="text" 
                name="company_rif"
                value={formData.company_rif}
                onChange={handleChange}
                className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
          </div>

          {/* Línea 3: Contratante / Cliente */}
          <div className="flex flex-col gap-2 w-full">
            <label className="text-[13px] font-semibold text-amber-900">Contratante / Cliente</label>
            <input 
              type="text" 
              name="client_name"
              value={formData.client_name}
              onChange={handleChange}
              className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
            />
          </div>

          {/* Línea 4: Cuatro Columnas */}
          <div className="grid grid-cols-4 gap-4 w-full">
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900 whitespace-nowrap">$ Moneda</label>
              <select 
                name="currency"
                value={formData.currency}
                onChange={handleChange}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              >
                <option value="USD">USD</option>
                <option value="BS">BS</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900 whitespace-nowrap"># Tasa</label>
              <DecimalInput 
                name="exchange_rate"
                value={formData.exchange_rate} 
                onChange={(val) => setFormData(prev => ({ ...prev, exchange_rate: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900 whitespace-nowrap">% FCAS</label>
              <DecimalInput 
                name="fcas_percent"
                value={formData.fcas_percent} 
                onChange={(val) => setFormData(prev => ({ ...prev, fcas_percent: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900 whitespace-nowrap">$ Bono M.O.</label>
              <DecimalInput 
                name="labor_bonus"
                value={formData.labor_bonus} 
                onChange={(val) => setFormData(prev => ({ ...prev, labor_bonus: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
          </div>

          {/* Línea 5: Tres Columnas alineadas a la izquierda */}
          <div className="grid grid-cols-4 gap-4 w-full">
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900">% Admin.</label>
              <DecimalInput 
                name="admin_percent"
                value={formData.admin_percent} 
                onChange={(val) => setFormData(prev => ({ ...prev, admin_percent: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900">% Utilidad</label>
              <DecimalInput 
                name="profit_percent"
                value={formData.profit_percent} 
                onChange={(val) => setFormData(prev => ({ ...prev, profit_percent: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-amber-900">% I.V.A</label>
              <DecimalInput 
                name="iva_percent"
                value={formData.iva_percent} 
                onChange={(val) => setFormData(prev => ({ ...prev, iva_percent: val }))}
                className="px-2 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
              />
            </div>
            {/* 4to espacio vacío para alinear a la izquierda */}
            <div></div>
          </div>

          {/* Zona de Logo */}
          <div className="flex flex-col gap-2 w-full mt-2">
            <label className="text-[13px] font-semibold text-amber-900">Logo de la Empresa (Opcional)</label>
            
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-4 flex-1 border-2 border-dashed border-sky-200 rounded-xl p-4 cursor-pointer bg-white/50 transition-all hover:border-sky-600 hover:bg-sky-100 group">
                <div className="bg-sky-50 text-sky-600 p-2.5 rounded-full flex transition-colors group-hover:bg-sky-600 group-hover:text-white">
                  <UploadCloud size={24} />
                </div>
                <div>
                  <p className="m-0 text-sm font-semibold text-sky-700">Cargar imagen del logo</p>
                </div>
                <input type="file" className="hidden" accept="image/png, image/jpeg" onChange={handleLogoChange} />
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
          
          {/* Acciones Inferiores */}
          <div className="flex items-center justify-end gap-3 mt-auto pt-3 pb-safe border-t border-amber-600/15 shrink-0">
            <button 
              type="button"
              onClick={onClose}
              className="bg-transparent border-none text-amber-700 text-sm font-semibold px-4 py-2.5 touch-target flex items-center justify-center cursor-pointer rounded-xl hover:bg-white/30 transition-colors"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="bg-sky-600 text-white border-none text-sm font-semibold px-5 py-2.5 touch-target flex items-center justify-center rounded-xl cursor-pointer shadow-[0_4px_6px_rgba(2,132,199,0.2)] transition-all hover:bg-sky-700 hover:-translate-y-[1px] disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {loading ? 'Creando...' : 'Crear Presupuesto'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>,
    document.body
  );
}
