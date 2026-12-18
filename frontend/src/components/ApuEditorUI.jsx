import React, { useState, useEffect } from 'react';
import { Package, Wrench, Users, Search, Trash2, Loader, Sparkles, Plus, Calculator, TrendingUp } from 'lucide-react';
import { numeroALetras } from '../utils/numberToLetters';
import { calculateItemBreakdown } from '../utils/apuCalculations';
import { filterBlankComponentRows, isBlankComponentRow } from '../utils/apuRows';
import EquipmentSelectorModal from './EquipmentSelectorModal';
import MaterialSelectorModal from './MaterialSelectorModal';
import LaborSelectorModal from './LaborSelectorModal';
import CatalogAutocomplete from './CatalogAutocomplete';
import DecimalInput from './DecimalInput';
import MercadoLibreBadge from './MercadoLibreBadge';
import EpaBadge from './EpaBadge';

export default function ApuEditorUI({
  item,
  settings,
  onHeaderChange,
  onHeaderBlur,
  onComponentChange,
  onComponentBlur,
  onRemoveRow,
  onAddBlankRow,
  onAddSearchRow,
  onSelectComponent,
  deletingId,
  onSettingsChange,
  mobileFooterBottomClass = 'bottom-14'
}) {
  if (!item) return null;

  const {
    currency = 'USD',
    exchange_rate = 1.0,
    material_inflation = 0,
    equipment_inflation = 0,
    labor_inflation = 0,
    labor_bonus = 0,
    fcas_percent = 417,
    bono_in_fcas,
    admin_percent = 15,
    profit_percent = 10,
    iva_percent = 0
  } = settings || {};

  const isBonoInFcas = bono_in_fcas === true || (bono_in_fcas !== false && fcas_percent >= 1000);
  const currNorm = String(currency || 'USD').trim().toUpperCase();
  const exRate = (currNorm === 'BS' || currNorm === 'BS.' || currNorm === 'VES') ? (exchange_rate || 1.0) : 1.0;

  // ── Calculations (Delegated to Single Source of Truth) ─────────────────────
  const costos = calculateItemBreakdown(item, settings);
  const calculateMaterialTotal = () => costos.matCost;
  const calculateEquipmentTotalDay = () => costos.eqTotalDay;
  const calculateLaborTotalJornalDay = () => costos.totJornal;
  const calculateLaborTotalBonoDay = () => costos.totBono;
  const calculateLaborTotalDay = () => costos.labTotalDay;

  const handleCatalogSelect = (type, targetRow, selectedData) => {
    if (type === 'materials') {
      handleSelectMaterial(selectedData, targetRow);
    } else if (type === 'equipments') {
      handleSelectEquipment(selectedData, targetRow);
    } else {
      handleSelectLabor(selectedData, targetRow);
    }
  };

  const renderOrigenTag = (origen) => {
    if (!origen) return null;
    const norm = origen.toUpperCase();
    if (norm === 'HISTORICO' || norm === 'IA' || norm === 'AI' || norm === 'REFERENCIAL') return null;
    if (origen === 'master') return <span className="bg-blue-100 text-blue-800 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border border-blue-200">Maestra</span>;
    if (origen === 'custom') return <span className="bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border border-purple-200">Personalizada</span>;
    return null;
  };
  const safeFn = (fn) => typeof fn === 'function' ? fn : () => {};

  const formatSmartDecimal = (val, minSigDec = 5, maxDec = 6) => {
    const num = parseFloat(val) || 0;
    if (num === 0) return '0,00';
    if (Math.abs(num) < 0.01) {
      return num.toLocaleString('es-VE', { minimumFractionDigits: minSigDec, maximumFractionDigits: maxDec });
    }
    return num.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const [equipmentModal, setEquipmentModal] = useState({
    isOpen: false,
    targetRow: null
  });

  const [materialModal, setMaterialModal] = useState({
    isOpen: false,
    targetRow: null
  });

  const [laborModal, setLaborModal] = useState({
    isOpen: false,
    targetRow: null
  });
  const [mobileTab, setMobileTab] = useState('all');
  const sectionRows = (type) => filterBlankComponentRows(item[type]);

  useEffect(() => {
    if (typeof onAddBlankRow !== 'function') return;
    ['materials', 'equipments', 'labors'].forEach((type) => {
      const rows = item[type] || [];
      if (!rows.some(isBlankComponentRow)) {
        onAddBlankRow(type);
      }
    });
  }, [item.materials, item.equipments, item.labors, onAddBlankRow]);

  const handleSelectEquipment = (selectedData, targetOverride = null) => {
    const target = targetOverride || equipmentModal.targetRow;
    setEquipmentModal({ isOpen: false, targetRow: null });

    const deprecVal = selectedData.depreciacion != null 
      ? Number(selectedData.depreciacion) 
      : (selectedData.deprec != null ? Number(selectedData.deprec) : (selectedData.deprec_factor != null ? Number(selectedData.deprec_factor) : 1.0));

    const enrichedData = {
      ...selectedData,
      depreciacion: deprecVal
    };

    if (target && target.id) {
      if (onSelectComponent) {
        onSelectComponent('equipments', target.id, enrichedData);
      } else {
        safeFn(onComponentChange)('equipments', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentBlur)('equipments', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentChange)('equipments', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentBlur)('equipments', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentChange)('equipments', target.id, 'precio_unitario', selectedData.precio_unitario);
        safeFn(onComponentBlur)('equipments', target.id, 'precio_unitario', selectedData.precio_unitario);
        safeFn(onComponentChange)('equipments', target.id, 'depreciacion', deprecVal);
        safeFn(onComponentBlur)('equipments', target.id, 'depreciacion', deprecVal);
      }
    } else {
      if (onSelectComponent) {
        onSelectComponent('equipments', null, enrichedData);
      } else if (onAddSearchRow) {
        onAddSearchRow('equipments', enrichedData);
      }
    }
  };

  const handleSelectMaterial = (selectedData, targetOverride = null) => {
    const target = targetOverride || materialModal.targetRow;
    setMaterialModal({ isOpen: false, targetRow: null });

    if (target && target.id) {
      if (onSelectComponent) {
        onSelectComponent('materials', target.id, selectedData);
      } else {
        safeFn(onComponentChange)('materials', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentBlur)('materials', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentChange)('materials', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentBlur)('materials', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentChange)('materials', target.id, 'unidad', selectedData.unidad);
        safeFn(onComponentBlur)('materials', target.id, 'unidad', selectedData.unidad);
        safeFn(onComponentChange)('materials', target.id, 'precio_unitario', selectedData.precio_unitario);
        safeFn(onComponentBlur)('materials', target.id, 'precio_unitario', selectedData.precio_unitario);
      }
    } else {
      if (onSelectComponent) {
        onSelectComponent('materials', null, selectedData);
      } else if (onAddSearchRow) {
        onAddSearchRow('materials', selectedData);
      }
    }
  };

  const handleSelectLabor = (selectedData, targetOverride = null) => {
    const target = targetOverride || laborModal.targetRow;
    setLaborModal({ isOpen: false, targetRow: null });

    if (target && target.id) {
      if (onSelectComponent) {
        onSelectComponent('labors', target.id, selectedData);
      } else {
        safeFn(onComponentChange)('labors', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentBlur)('labors', target.id, 'codigo', selectedData.codigo);
        safeFn(onComponentChange)('labors', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentBlur)('labors', target.id, 'descripcion', selectedData.descripcion);
        safeFn(onComponentChange)('labors', target.id, 'jornal', selectedData.jornal);
        safeFn(onComponentBlur)('labors', target.id, 'jornal', selectedData.jornal);
        safeFn(onComponentChange)('labors', target.id, 'bono', selectedData.bono);
        safeFn(onComponentBlur)('labors', target.id, 'bono', selectedData.bono);
      }
    } else {
      if (onSelectComponent) {
        onSelectComponent('labors', null, selectedData);
      } else if (onAddSearchRow) {
        onAddSearchRow('labors', selectedData);
      }
    }
  };

  const totJornal = calculateLaborTotalJornalDay();
  const totBono = calculateLaborTotalBonoDay();
  const fcasMonto = totJornal * (fcas_percent / 100);
  const totGeneralManoObra = totJornal + totBono + fcasMonto;
  const rendimiento = item.performance || item.rendimiento || 1;
  const costoUnitarioManoObra = totGeneralManoObra / rendimiento;
  const incidenciaManoObra = costos.unitPrice ? (costoUnitarioManoObra / costos.unitPrice) * 100 : 0;

  const horasLaborables = 8;
  const horasHombres = filterBlankComponentRows(item.labors).reduce((acc, lab) => acc + (parseFloat(lab.cantidad) || 0), 0) * horasLaborables;
  const horasHombresRend = horasHombres / rendimiento;
  const puHoras = horasHombresRend ? costos.unitPrice / horasHombresRend : 0;

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="bg-white border-2 border-slate-200 rounded-xl shadow-sm p-3 sm:p-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-end gap-3 sm:gap-4">
          <div className="w-full md:w-32 shrink-0">
            <span className="block text-[11px] sm:text-xs font-bold text-slate-400 uppercase mb-1">Código</span>
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-sm font-bold font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
              value={item.CovPar || item.CodPar || item.cov_par || item.cod_par || item.codigo || ''}
              onChange={e => safeFn(onHeaderChange)(item.CovPar !== undefined ? 'CovPar' : (item.cov_par !== undefined ? 'cov_par' : 'cod_par'), e.target.value)}
              onBlur={e => safeFn(onHeaderBlur)(item.CovPar !== undefined ? 'CovPar' : (item.cov_par !== undefined ? 'cov_par' : 'cod_par'), e.target.value)}
              placeholder="Ej. CUST-001"
            />
          </div>

          <div className="flex-1 min-w-[200px]">
            <span className="block text-[11px] sm:text-xs font-bold text-slate-400 uppercase mb-1">Descripción</span>
            <textarea
              rows={3}
              className="md:hidden w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-sm font-medium leading-snug resize-none focus:outline-none focus:border-blue-500 focus:bg-white"
              value={item.description || item.descripcion || ''}
              onChange={e => safeFn(onHeaderChange)('description', e.target.value)}
              onBlur={e => safeFn(onHeaderBlur)('description', e.target.value)}
              placeholder="Descripción de la partida"
            />
            <input 
              type="text" 
              className="hidden md:block w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:border-blue-500 focus:bg-white"
              value={item.description || item.descripcion || ''}
              onChange={e => safeFn(onHeaderChange)('description', e.target.value)}
              onBlur={e => safeFn(onHeaderBlur)('description', e.target.value)}
              placeholder="Descripción de la partida"
            />
          </div>

          {/* Móvil: Cant., Rto. y Und. en una sola fila */}
          <div className="grid grid-cols-3 gap-2 md:hidden">
            <div>
              <span className="block text-[11px] font-bold text-slate-400 uppercase mb-1 whitespace-nowrap text-center">Cant.</span>
              <div className="w-full bg-slate-100 border border-slate-200 rounded px-1.5 py-1.5 text-sm font-bold text-slate-700 text-center">
                1
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-bold text-amber-700/80 uppercase mb-1 whitespace-nowrap text-center">Rto.</span>
              <DecimalInput 
                className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-1.5 text-sm font-bold text-amber-900 text-center focus:outline-none focus:border-amber-500 focus:bg-amber-100"
                value={item.performance || item.rendimiento || 1}
                onChange={(val) => safeFn(onHeaderChange)('performance', val)}
                onBlur={(val) => safeFn(onHeaderBlur)('performance', val)}
              />
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-400 uppercase mb-1 whitespace-nowrap text-center">Und.</span>
              <input 
                type="text" 
                className="w-full bg-slate-50 border border-slate-300 rounded px-1 py-1.5 text-sm font-bold text-slate-700 text-center uppercase focus:outline-none focus:border-blue-500 focus:bg-white"
                value={item.unit || item.unidad || ''}
                onChange={e => safeFn(onHeaderChange)('unit', e.target.value)}
                onBlur={e => safeFn(onHeaderBlur)('unit', e.target.value)}
                placeholder="UND"
              />
            </div>
          </div>

          {/* PC: Cant. Base, Rendimiento y Unidad (sin cambios) */}
          <div className="hidden md:block w-[75px] shrink-0">
            <span className="block text-xs font-bold text-slate-400 uppercase mb-1 whitespace-nowrap text-center">Cant. Base</span>
            <div className="w-full bg-slate-100 border border-slate-200 rounded px-1.5 py-1.5 text-sm font-bold text-slate-700 text-center">
              1
            </div>
          </div>

          <div className="hidden md:block w-[88px] shrink-0">
            <span className="block text-xs font-bold text-amber-700/80 uppercase mb-1 whitespace-nowrap text-center">Rendimiento</span>
            <DecimalInput 
              className="w-full bg-amber-50/60 border border-amber-300 rounded px-1.5 py-1.5 text-sm font-bold text-amber-900 text-center focus:outline-none focus:border-amber-500 focus:bg-amber-100"
              value={item.performance || item.rendimiento || 1}
              onChange={(val) => safeFn(onHeaderChange)('performance', val)}
              onBlur={(val) => safeFn(onHeaderBlur)('performance', val)}
            />
          </div>

          <div className="hidden md:block w-[52px] shrink-0">
            <span className="block text-xs font-bold text-slate-400 uppercase mb-1 whitespace-nowrap text-center">Unidad</span>
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-300 rounded px-1 py-1.5 text-sm font-bold text-slate-700 text-center uppercase focus:outline-none focus:border-blue-500 focus:bg-white"
              value={item.unit || item.unidad || ''}
              onChange={e => safeFn(onHeaderChange)('unit', e.target.value)}
              onBlur={e => safeFn(onHeaderBlur)('unit', e.target.value)}
              placeholder="UND"
            />
          </div>
        </div>
      </div>

      {/* Selector de Pestañas en Móvil (< md) */}
      <div className="md:hidden sticky top-0 z-30 bg-slate-50/95 backdrop-blur py-2 -mx-2 px-2 border-b border-slate-200">
        <div className="grid grid-cols-5 gap-1 py-0.5">
          {[
            { key: 'all', label: 'Todo', icon: null },
            { key: 'materials', label: `Mat.(${sectionRows('materials').length})`, icon: '📦' },
            { key: 'equipments', label: `Eq.(${sectionRows('equipments').length})`, icon: '🚜' },
            { key: 'labors', label: `M.O.(${sectionRows('labors').length})`, icon: '👷' },
            { key: 'summary', label: 'Res.', icon: '📊' }
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMobileTab(tab.key)}
              className={`px-1 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center justify-center gap-0.5 min-w-0 shadow-2xs ${
                mobileTab === tab.key
                  ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {/* 1. MATERIALES */}
        {(mobileTab === 'all' || mobileTab === 'materials') && (
        <div className="bg-white border border-slate-400 rounded-lg shadow-sm overflow-hidden">
          <div className="bg-slate-100 px-4 py-2 border-b border-slate-400 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="text-orange-600" size={18} />
              <h3 className="font-bold text-orange-800 text-sm tracking-wide">1. MATERIALES ( {sectionRows('materials').length} )</h3>
            </div>
          </div>
          {/* Vista Mobile Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-200">
            {item.materials?.map(mat => {
              const isBlank = isBlankComponentRow(mat);
              const subtotal = isBlank ? 0 : ((mat.cantidad * (mat.precio_unitario * exRate) * (1 + (mat.desperdicio || 0) / 100)) * (1 + (material_inflation/100)));
              return (
                <div key={mat.id} className="p-3 bg-white hover:bg-slate-50/80 transition-colors">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          {mat.codigo || 'S/C'}
                        </span>
                        <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          {mat.unidad || 'UND'}
                        </span>
                        {mat.origen && renderOrigenTag(mat.origen)}
                      </div>
                      <CatalogAutocomplete
                        type="materials"
                        value={mat.descripcion || ''}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'descripcion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'descripcion', val)}
                        onSelect={(data) => handleCatalogSelect('materials', mat, data)}
                        placeholder="Descripción del material..."
                        inputClassName="w-full bg-slate-50/70 border border-slate-200 focus:bg-white focus:ring-1 focus:ring-blue-500 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                        openOnFocus={String(mat.id).startsWith('NEW-')}
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setMaterialModal({ isOpen: true, targetRow: mat })}
                        className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 transition-colors"
                        title="Buscar en catálogo"
                      >
                        <Search size={14} />
                      </button>
                      {!isBlank && (
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('materials', mat.id)}
                          disabled={deletingId === mat.id}
                          className="text-red-400 hover:text-red-600 p-1.5 rounded-lg bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                          title="Eliminar material"
                        >
                          {deletingId === mat.id ? <Loader size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      )}
                    </div>
                  </div>

                  {mat.descripcion && (
                    <div className="flex items-center gap-1.5 mb-2 print:hidden no-print">
                      <MercadoLibreBadge description={mat.descripcion} />
                      <EpaBadge description={mat.descripcion} />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 bg-slate-50/80 p-2 rounded-xl border border-slate-200/80">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Cant.
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                        value={mat.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'cantidad', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Desp. %
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                        value={mat.desperdicio ?? 0}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'desperdicio', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'desperdicio', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Precio ($)
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                        value={Number((mat.precio_unitario * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'precio_unitario', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'precio_unitario', val / exRate)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-1 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">Subtotal Material:</span>
                    <span className="font-bold text-slate-900 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md">
                      $ {subtotal.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                    </span>
                  </div>
                </div>
              );
            })}
            <div className="p-2.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setMaterialModal({ isOpen: true, targetRow: null })}
                className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-300 hover:border-orange-400 text-orange-800 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus size={14} className="text-orange-600" />
                <span>Agregar Material</span>
              </button>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[620px]">
              <thead>
                <tr className="bg-white border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="p-2 w-24 border-r border-slate-200">Ref.</th>
                  <th className="p-2 border-r border-slate-200">Descripción</th>
                  <th className="p-2 w-16 text-center border-r border-slate-200">Und.</th>
                  <th className="p-2 w-24 text-right border-r border-slate-200">Cant.</th>
                  <th className="p-2 w-20 text-right border-r border-slate-200">Desp. %</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Precio</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Total</th>
                  <th className="p-2 w-16 text-center"></th>
                </tr>
              </thead>
              <tbody>
                {item.materials?.map(mat => (
                  <tr key={mat.id} className="border-b border-slate-100 hover:bg-slate-50 group">
                    <td className="p-2 border-r border-slate-200 font-mono text-xs">
                      <input 
                        type="text" 
                        className="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1"
                        value={mat.codigo || ''}
                        onChange={e => safeFn(onComponentChange)('materials', mat.id, 'codigo', e.target.value)}
                        onBlur={e => safeFn(onComponentBlur)('materials', mat.id, 'codigo', e.target.value)}
                        placeholder="Ref."
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 text-xs">
                      <div className="flex items-center gap-1.5 w-full">
                        <div className="flex-1 min-w-0">
                          <CatalogAutocomplete
                            type="materials"
                            value={mat.descripcion || ''}
                            onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'descripcion', val)}
                            onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'descripcion', val)}
                            onSelect={(data) => handleCatalogSelect('materials', mat, data)}
                            placeholder="Descripción del material"
                            inputClassName="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1 font-medium text-slate-700"
                            openOnFocus={String(mat.id).startsWith('NEW-')}
                          />
                        </div>
                        {mat.descripcion && (
                          <div className="flex items-center gap-1 shrink-0 print:hidden no-print select-none">
                            <MercadoLibreBadge description={mat.descripcion} />
                            <EpaBadge description={mat.descripcion} />
                          </div>
                        )}
                      </div>
                      {mat.origen && (
                        <div className="flex items-center gap-2 mt-1 px-1 flex-wrap">
                          {renderOrigenTag(mat.origen)}
                        </div>
                      )}
                    </td>
                    <td className="p-2 text-center border-r border-slate-200 text-xs">
                      <input 
                        type="text" 
                        className="w-full text-center bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1"
                        value={mat.unidad || ''}
                        onChange={e => safeFn(onComponentChange)('materials', mat.id, 'unidad', e.target.value)}
                        onBlur={e => safeFn(onComponentBlur)('materials', mat.id, 'unidad', e.target.value)}
                        placeholder="Und"
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={mat.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'cantidad', val)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={mat.desperdicio ?? 0}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'desperdicio', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'desperdicio', val)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={Number((mat.precio_unitario * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('materials', mat.id, 'precio_unitario', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('materials', mat.id, 'precio_unitario', val / exRate)}
                      />
                    </td>
                    <td className="p-2 text-right font-semibold text-slate-700 bg-slate-50 text-xs border-r border-slate-200">
                      {isBlankComponentRow(mat) ? '0,00' : ((mat.cantidad * (mat.precio_unitario * exRate) * (1 + (mat.desperdicio || 0) / 100)) * (1 + (material_inflation/100))).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setMaterialModal({ isOpen: true, targetRow: mat })}
                          className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 p-1 rounded transition-colors"
                          title="Buscar y seleccionar material del catálogo"
                        >
                          <Search size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('materials', mat.id)}
                          disabled={deletingId === mat.id}
                          className={`text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors p-1 rounded disabled:opacity-50 cursor-pointer ${isBlankComponentRow(mat) ? 'invisible' : ''}`}
                          title="Eliminar insumo"
                        >
                          {deletingId === mat.id ? <Loader size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-slate-50 px-4 py-2 border-t border-slate-300 flex justify-end items-center gap-4">
            <span className="text-xs font-bold text-slate-600 uppercase">Total Materiales:</span>
            <span className="text-sm font-black text-slate-800 bg-white border border-slate-300 px-3 py-1 rounded min-w-[120px] text-right">
              {costos.materiales.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
            </span>
          </div>
        </div>
        )}

        {/* 2. EQUIPOS */}
        {(mobileTab === 'all' || mobileTab === 'equipments') && (
        <div className="bg-white border border-slate-400 rounded-lg shadow-sm overflow-hidden">
          <div className="bg-slate-100 px-4 py-2 border-b border-slate-400 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="text-indigo-600" size={18} />
              <h3 className="font-bold text-indigo-800 text-sm tracking-wide">2. EQUIPOS ( {sectionRows('equipments').length} )</h3>
            </div>
          </div>
          {/* Vista Mobile Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-200">
            {item.equipments?.map(eq => {
              const isBlank = isBlankComponentRow(eq);
              const subtotalDia = isBlank ? 0 : ((eq.cantidad * (eq.depreciacion ?? 1.0) * (eq.precio_unitario * exRate)) * (1 + (equipment_inflation/100)));
              return (
                <div key={eq.id} className="p-3 bg-white hover:bg-slate-50/80 transition-colors">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          {eq.codigo || 'S/C'}
                        </span>
                        {eq.origen && renderOrigenTag(eq.origen)}
                      </div>
                      <CatalogAutocomplete
                        type="equipments"
                        value={eq.descripcion || ''}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'descripcion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'descripcion', val)}
                        onSelect={(data) => handleCatalogSelect('equipments', eq, data)}
                        placeholder="Descripción del equipo o herramienta..."
                        inputClassName="w-full bg-slate-50/70 border border-slate-200 focus:bg-white focus:ring-1 focus:ring-indigo-500 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                        openOnFocus={String(eq.id).startsWith('NEW-')}
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setEquipmentModal({ isOpen: true, targetRow: eq })}
                        className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 transition-colors"
                        title="Buscar en catálogo"
                      >
                        <Search size={14} />
                      </button>
                      {!isBlank && (
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('equipments', eq.id)}
                          disabled={deletingId === eq.id}
                          className="text-red-400 hover:text-red-600 p-1.5 rounded-lg bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                          title="Eliminar equipo"
                        >
                          {deletingId === eq.id ? <Loader size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50/80 p-2 rounded-xl border border-slate-200/80">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Cant.
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                        value={eq.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'cantidad', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Deprec.
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                        value={eq.depreciacion ?? 1.0}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'depreciacion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'depreciacion', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Precio/Tarifa
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                        value={Number((eq.precio_unitario * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'precio_unitario', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'precio_unitario', val / exRate)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-1 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">Costo Día:</span>
                    <span className="font-bold text-slate-900 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-md">
                      $ {subtotalDia.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                    </span>
                  </div>
                </div>
              );
            })}
            <div className="p-2.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setEquipmentModal({ isOpen: true, targetRow: null })}
                className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-300 hover:border-indigo-400 text-indigo-800 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus size={14} className="text-indigo-600" />
                <span>Agregar Equipo</span>
              </button>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[620px]">
              <thead>
                <tr className="bg-white border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="p-2 w-24 border-r border-slate-200">Ref.</th>
                  <th className="p-2 border-r border-slate-200">Descripción</th>
                  <th className="p-2 w-24 text-right border-r border-slate-200">Cant.</th>
                  <th className="p-2 w-24 text-right border-r border-slate-200">Deprec.</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Precio</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Total Día</th>
                  <th className="p-2 w-16 text-center"></th>
                </tr>
              </thead>
              <tbody>
                {item.equipments?.map(eq => (
                  <tr key={eq.id} className="border-b border-slate-100 hover:bg-slate-50 group">
                    <td className="p-2 border-r border-slate-200 font-mono text-xs">
                      <input 
                        type="text" 
                        className="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1"
                        value={eq.codigo || ''}
                        onChange={e => safeFn(onComponentChange)('equipments', eq.id, 'codigo', e.target.value)}
                        onBlur={e => safeFn(onComponentBlur)('equipments', eq.id, 'codigo', e.target.value)}
                        placeholder="Ref."
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 text-xs">
                      <CatalogAutocomplete
                        type="equipments"
                        value={eq.descripcion || ''}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'descripcion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'descripcion', val)}
                        onSelect={(data) => handleCatalogSelect('equipments', eq, data)}
                        placeholder="Descripción del equipo"
                        inputClassName="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1 font-medium text-slate-700"
                        openOnFocus={String(eq.id).startsWith('NEW-')}
                      />
                      {eq.origen && (
                        <div className="flex items-center gap-2 mt-1 px-1">
                          {renderOrigenTag(eq.origen)}
                        </div>
                      )}
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={eq.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'cantidad', val)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={eq.depreciacion ?? 1.0}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'depreciacion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'depreciacion', val)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={Number((eq.precio_unitario * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('equipments', eq.id, 'precio_unitario', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('equipments', eq.id, 'precio_unitario', val / exRate)}
                      />
                    </td>
                    <td className="p-2 text-right font-semibold text-slate-700 bg-slate-50 text-xs border-r border-slate-200">
                      {isBlankComponentRow(eq) ? '0,00' : ((eq.cantidad * (eq.depreciacion ?? 1.0) * (eq.precio_unitario * exRate)) * (1 + (equipment_inflation/100))).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEquipmentModal({ isOpen: true, targetRow: eq })}
                          className="text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 p-1 rounded transition-colors"
                          title="Buscar y seleccionar equipo del catálogo"
                        >
                          <Search size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('equipments', eq.id)}
                          disabled={deletingId === eq.id}
                          className={`text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors p-1 rounded disabled:opacity-50 cursor-pointer ${isBlankComponentRow(eq) ? 'invisible' : ''}`}
                          title="Eliminar equipo"
                        >
                          {deletingId === eq.id ? <Loader size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-300 flex flex-col items-end gap-2">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-slate-600 uppercase">Total Equipos (Día):</span>
              <span className="text-sm font-black text-slate-800 bg-white border border-slate-300 px-3 py-1 rounded min-w-[120px] text-right">
                {calculateEquipmentTotalDay().toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-slate-600 uppercase">Total Equipos Unitario:</span>
              <span className="text-sm font-black text-slate-800 bg-white border border-slate-300 px-3 py-1 rounded min-w-[120px] text-right">
                {formatSmartDecimal(costos.equipos)}
              </span>
            </div>
          </div>
        </div>
        )}

        {/* 3. MANO DE OBRA */}
        {(mobileTab === 'all' || mobileTab === 'labors') && (
        <div className="bg-white border border-slate-400 rounded-lg shadow-sm overflow-hidden">
          <div className="bg-slate-100 px-4 py-2 border-b border-slate-400 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="text-teal-600" size={18} />
              <h3 className="font-bold text-teal-800 text-sm tracking-wide">3. MANO DE OBRA ( {sectionRows('labors').length} )</h3>
            </div>
          </div>
          {/* Vista Mobile Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-200">
            {item.labors?.map(lab => {
              const isBlank = isBlankComponentRow(lab);
              const totJornalRow = isBlank ? 0 : (lab.cantidad * (lab.jornal * exRate) * (1 + (labor_inflation/100)));
              const totBonoRow = isBlank ? 0 : (lab.cantidad * ((lab.bono || labor_bonus || 0) * exRate) * (1 + (labor_inflation/100)));
              return (
                <div key={lab.id} className="p-3 bg-white hover:bg-slate-50/80 transition-colors">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          {lab.codigo || 'S/C'}
                        </span>
                        {lab.origen && renderOrigenTag(lab.origen)}
                      </div>
                      <CatalogAutocomplete
                        type="labors"
                        value={lab.descripcion || ''}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'descripcion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'descripcion', val)}
                        onSelect={(data) => handleCatalogSelect('labors', lab, data)}
                        placeholder="Descripción de la mano de obra..."
                        inputClassName="w-full bg-slate-50/70 border border-slate-200 focus:bg-white focus:ring-1 focus:ring-teal-500 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                        openOnFocus={String(lab.id).startsWith('NEW-')}
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setLaborModal({ isOpen: true, targetRow: lab })}
                        className="text-slate-400 hover:text-emerald-600 p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 transition-colors"
                        title="Buscar en catálogo"
                      >
                        <Search size={14} />
                      </button>
                      {!isBlank && (
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('labors', lab.id)}
                          disabled={deletingId === lab.id}
                          className="text-red-400 hover:text-red-600 p-1.5 rounded-lg bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                          title="Eliminar mano de obra"
                        >
                          {deletingId === lab.id ? <Loader size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50/80 p-2 rounded-xl border border-slate-200/80">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Cant.
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none"
                        value={lab.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'cantidad', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Jornal ($)
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none"
                        value={Number((lab.jornal * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'jornal', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'jornal', val / exRate)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 text-center">
                        Bono ($)
                      </label>
                      <DecimalInput 
                        className="w-full text-center bg-white border border-slate-300 rounded-lg px-1 py-1.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none opacity-80"
                        value={isBlankComponentRow(lab) ? 0 : Number(((lab.bono || labor_bonus || 0) * exRate).toFixed(2))}
                        disabled
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-1 text-xs">
                    <span className="text-[11px] font-semibold text-slate-500">Total Jornal + Bono:</span>
                    <span className="font-bold text-slate-900 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md">
                      $ {(totJornalRow + totBonoRow).toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                    </span>
                  </div>
                </div>
              );
            })}
            <div className="p-2.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setLaborModal({ isOpen: true, targetRow: null })}
                className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-300 hover:border-emerald-500 text-emerald-800 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus size={14} className="text-emerald-600" />
                <span>Agregar Mano de Obra</span>
              </button>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[620px]">
              <thead>
                <tr className="bg-white border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="p-2 w-24 border-r border-slate-200">Ref.</th>
                  <th className="p-2 border-r border-slate-200">Descripción</th>
                  <th className="p-2 w-24 text-right border-r border-slate-200">Cant.</th>
                  <th className="p-2 w-28 text-right border-r border-slate-200">Jornal</th>
                  <th className="p-2 w-28 text-right border-r border-slate-200">Bono</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Total Jornal</th>
                  <th className="p-2 w-32 text-right border-r border-slate-200">Total Bono</th>
                  <th className="p-2 w-16 text-center"></th>
                </tr>
              </thead>
              <tbody>
                {item.labors?.map(lab => (
                  <tr key={lab.id} className="border-b border-slate-100 hover:bg-slate-50 group">
                    <td className="p-2 border-r border-slate-200 font-mono text-xs">
                      <input 
                        type="text" 
                        className="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1"
                        value={lab.codigo || ''}
                        onChange={e => safeFn(onComponentChange)('labors', lab.id, 'codigo', e.target.value)}
                        onBlur={e => safeFn(onComponentBlur)('labors', lab.id, 'codigo', e.target.value)}
                        placeholder="Ref."
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 text-xs">
                      <CatalogAutocomplete
                        type="labors"
                        value={lab.descripcion || ''}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'descripcion', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'descripcion', val)}
                        onSelect={(data) => handleCatalogSelect('labors', lab, data)}
                        placeholder="Descripción (ej. Maestro de Obra)"
                        inputClassName="w-full bg-transparent focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 rounded px-1 font-medium text-slate-700"
                        openOnFocus={String(lab.id).startsWith('NEW-')}
                      />
                      {lab.origen && (
                        <div className="flex items-center gap-2 mt-1 px-1">
                          {renderOrigenTag(lab.origen)}
                        </div>
                      )}
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={lab.cantidad}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'cantidad', val)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'cantidad', val)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium"
                        value={Number((lab.jornal * exRate).toFixed(2))}
                        onChange={(val) => safeFn(onComponentChange)('labors', lab.id, 'jornal', val / exRate)}
                        onBlur={(val) => safeFn(onComponentBlur)('labors', lab.id, 'jornal', val / exRate)}
                      />
                    </td>
                    <td className="p-2 border-r border-slate-200 bg-amber-50/40">
                      <DecimalInput 
                        className="w-full text-right bg-transparent border-b border-amber-200 focus:border-amber-500 focus:outline-none focus:bg-amber-100 text-xs font-medium opacity-75"
                        value={isBlankComponentRow(lab) ? 0 : Number(((lab.bono || labor_bonus || 0) * exRate).toFixed(2))}
                        disabled
                      />
                    </td>
                    <td className="p-2 text-right font-semibold text-slate-700 bg-slate-50 text-xs border-r border-slate-200">
                      {isBlankComponentRow(lab) ? '0,00' : ((lab.cantidad * (lab.jornal * exRate)) * (1 + (labor_inflation/100))).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right font-semibold text-slate-700 bg-slate-50 text-xs border-r border-slate-200">
                      {isBlankComponentRow(lab) ? '0,00' : ((lab.cantidad * ((lab.bono || labor_bonus || 0) * exRate)) * (1 + (labor_inflation/100))).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setLaborModal({ isOpen: true, targetRow: lab })}
                          className="text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 p-1 rounded transition-colors"
                          title="Buscar y seleccionar mano de obra del catálogo"
                        >
                          <Search size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => safeFn(onRemoveRow)('labors', lab.id)}
                          disabled={deletingId === lab.id}
                          className={`text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors p-1 rounded disabled:opacity-50 cursor-pointer ${isBlankComponentRow(lab) ? 'invisible' : ''}`}
                          title="Eliminar mano de obra"
                        >
                          {deletingId === lab.id ? <Loader size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile FCAS & Labor Summary Card (< md) */}
          <div className="md:hidden bg-slate-50 border-t border-slate-300 p-3 space-y-2 text-xs">
            <div className="flex justify-between items-center text-slate-700">
              <span>Total Jornal Diario:</span>
              <span className="font-semibold text-slate-900">$ {totJornal.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div className="flex justify-between items-center text-slate-700">
              <span>Total Bono Diario:</span>
              <span className="font-semibold text-slate-900">$ {totBono.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div className="flex justify-between items-center text-slate-700">
              <span>F.C.A.S. ({fcas_percent}%):</span>
              <span className="font-semibold text-slate-900">$ {fcasMonto.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 font-bold text-slate-800">
              <span>Total Diario Cuadrilla:</span>
              <span className="text-slate-950 font-black text-sm">$ {totGeneralManoObra.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div className="flex justify-between items-center bg-red-50 p-2 rounded-lg border border-red-200/80 text-red-900 font-bold">
              <span>Costo Unitario M.O.:</span>
              <span className="font-black text-sm">$ {costoUnitarioManoObra.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
            </div>
            <div className="flex justify-between items-center text-slate-600 text-[11px]">
              <span>% Incidencia M.O.:</span>
              <span className="font-bold text-slate-800">{incidenciaManoObra.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})} %</span>
            </div>
          </div>

          <div className="hidden md:block bg-slate-50 p-4 border-t border-slate-300">
            <div className="flex justify-end">
              <table className="w-full md:w-[650px] text-xs font-bold text-slate-700 border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] text-slate-500 font-semibold bg-slate-100/60">
                    <th className="p-1.5 text-right">Concepto</th>
                    <th className="p-1.5 w-28 text-right border-l border-slate-200">Total Jornal (Día)</th>
                    <th className="p-1.5 w-28 text-right border-l border-slate-200">Total Bono (Día)</th>
                    <th className="p-1.5 w-28 text-right border-l border-slate-200">Unitario</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-2 text-right border-b border-slate-200 uppercase">Subtotal Mano de Obra:</td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                      {totJornal.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                      {totBono.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-600">
                      {((totJornal + totBono) / rendimiento).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2 text-right border-b border-slate-200 uppercase flex items-center justify-end gap-2">
                      <span>F.C.A.S. %</span>
                      {onSettingsChange ? (
                        <DecimalInput 
                          className="w-16 text-center bg-amber-50 text-amber-900 border border-amber-200 rounded px-1"
                          value={fcas_percent}
                          onChange={(val) => onSettingsChange('fcas_percent', val)}
                        />
                      ) : (
                        <span className="bg-amber-50 text-amber-900 px-2 py-0.5 border border-amber-200 rounded">{fcas_percent}</span>
                      )}
                      <span>Prestaciones Sociales:</span>
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-900">
                      {fcasMonto.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-500">
                      {0.00.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-600">
                      {(fcasMonto / rendimiento).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2 text-right border-b border-slate-200 uppercase">Subtotal + Prestaciones:</td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                      {(totJornal + fcasMonto).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                      {totBono.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-600">
                      {((totJornal + fcasMonto + totBono) / rendimiento).toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                  </tr>
                  <tr className="bg-slate-100">
                    <td className="p-2 text-right border-b border-slate-300 uppercase font-black">Total Diario Cuadrilla:</td>
                    <td colSpan={2} className="p-2 text-center border-b border-slate-300 bg-white font-black text-slate-900 border-l border-slate-200 shadow-inner">
                      {totGeneralManoObra.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                    <td className="p-2 text-right border-b border-slate-300 bg-slate-50 border-l border-slate-200"></td>
                  </tr>
                  <tr className="bg-red-50/50">
                    <td className="p-2 text-right border-b border-slate-300 uppercase font-bold text-red-900">
                      Costo Unitario Mano de Obra:
                    </td>
                    <td colSpan={2} className="p-2 border-b border-slate-300 text-right pr-2 text-slate-500 font-normal">
                      (Total Diario ÷ Rendimiento {rendimiento}):
                    </td>
                    <td className="p-2 text-right border-b border-slate-300 bg-red-100/50 font-black text-red-900 border-l border-slate-200 shadow-inner">
                      {costoUnitarioManoObra.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/80">
                    <td className="p-2 text-right border-b border-slate-300 uppercase font-bold text-slate-700">
                      % de Incidencia Mano de Obra:
                    </td>
                    <td colSpan={2} className="p-2 border-b border-slate-300 text-right pr-2 text-slate-500 font-normal">
                      (% sobre el Costo Unitario de la Partida):
                    </td>
                    <td className="p-2 text-right border-b border-slate-300 bg-white font-black text-slate-800 border-l border-slate-200 shadow-inner">
                      {incidenciaManoObra.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})} %
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        )}

        {/* BOTTOM SUMMARY BLOCK */}
        {(mobileTab === 'all' || mobileTab === 'summary') && (
          <>
          {/* Vista Mobile Cards para Resumen (< md) */}
          <div className="md:hidden space-y-4">
            {/* Tarjeta de Costos Directos */}
            <div className="bg-white border border-slate-300 rounded-xl shadow-xs overflow-hidden">
              <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Calculator size={14} className="text-blue-600" />
                <span>Desglose de Costo Directo (Subtotal A)</span>
              </div>
              <div className="p-3 space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span className="flex items-center gap-1.5">📦 Materiales</span>
                  <span className="font-bold text-slate-800">$ {costos.materiales.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span className="flex items-center gap-1.5">🚜 Equipos</span>
                  <span className="font-bold text-slate-800">$ {costos.equipos.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span className="flex items-center gap-1.5">👷 Mano de Obra</span>
                  <span className="font-bold text-slate-800">$ {costoUnitarioManoObra.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-black text-sm text-blue-900 bg-blue-50/60 p-2 rounded-lg">
                  <span>Costo Directo (Subtotal A):</span>
                  <span>$ {costos.subtotalA.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
              </div>
            </div>

            {/* Tarjeta de Indirectos, Utilidad y Precio Unitario */}
            <div className="bg-white border border-slate-300 rounded-xl shadow-xs overflow-hidden">
              <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 font-bold text-xs text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp size={14} className="text-emerald-600" />
                <span>Indirectos, Utilidad y Precio Unitario</span>
              </div>
              <div className="p-3 space-y-2.5 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-600">Administración ({admin_percent}%):</span>
                  <span className="font-bold text-slate-800">$ {costos.adminCost.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>

                <div className="flex justify-between items-center text-slate-700 font-semibold bg-slate-50 px-2 py-1 rounded">
                  <span>Subtotal B (Directo + Admin):</span>
                  <span>$ {costos.subtotalB.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>

                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-600">Utilidad ({profit_percent}%):</span>
                  <span className="font-bold text-slate-800">$ {costos.profitCost.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>

                <div className="flex justify-between items-center text-slate-800 font-bold bg-slate-100 px-2 py-1.5 rounded">
                  <span>Subtotal C (Precio Sin IVA):</span>
                  <span className="text-blue-900 font-black">$ {costos.subtotalC.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>

                {iva_percent > 0 ? (
                  <>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>IVA ({iva_percent}%):</span>
                      <span className="font-bold text-slate-800">$ {costos.ivaCost.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <div className="p-3 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-xl shadow-sm text-center">
                      <span className="block text-[10px] font-semibold text-blue-200 uppercase tracking-wider mb-0.5">
                        Precio Unitario Final con IVA ({currency})
                      </span>
                      <span className="block text-2xl font-black">
                        $ {costos.unitPriceWithIva.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                      </span>
                      <span className="block text-[10px] text-blue-200 mt-1 italic">
                        SON: {numeroALetras(costos.unitPriceWithIva)} {String(currency).toUpperCase().includes('USD') ? 'DÓLARES' : 'Bs.'} ctms
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="p-3 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-xl shadow-sm text-center">
                    <span className="block text-[10px] font-semibold text-blue-200 uppercase tracking-wider mb-0.5">
                      Precio Unitario Final ({currency})
                    </span>
                    <span className="block text-2xl font-black">
                      $ {costos.subtotalC.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                    </span>
                    <span className="block text-[10px] text-blue-200 mt-1 italic">
                      SON: {numeroALetras(costos.subtotalC)} {String(currency).toUpperCase().includes('USD') ? 'DÓLARES' : 'Bs.'} ctms
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Tarjeta de Horas Hombre y Rendimiento */}
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Rendimiento:</span>
                <span className="font-bold text-slate-800">{rendimiento} {item.unit || 'UND'}/día</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Horas Hombre / Día:</span>
                <span className="font-bold text-slate-800">{horasHombres.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})} hrs</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Horas Hombre x Rend.:</span>
                <span className="font-bold text-slate-800">{horasHombresRend.toLocaleString('es-VE', {minimumFractionDigits: 3, maximumFractionDigits: 3})} hrs</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>PU / Horas Hombre:</span>
                <span className="font-bold text-slate-800">$ {puHoras.toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
              </div>
            </div>
          </div>

          {/* Desktop Summary Block (>= md) - 100% Sin Modificaciones */}
          <div className="hidden md:flex flex-col lg:flex-row justify-between items-stretch lg:items-end gap-4 sm:gap-6 mt-6 sm:mt-8">
          {/* Left Stats Block */}
          <div className="w-full lg:w-auto bg-slate-50 border border-slate-300 shadow-sm p-1 overflow-x-auto">
            <table className="w-full text-xs font-bold text-slate-700 border-collapse min-w-[280px]">
              <tbody>
                <tr>
                  <td className="p-2 text-right border-b border-slate-200 uppercase">Horas Laborables al Día:</td>
                  <td className="p-2 w-32 text-center border-b border-slate-200 bg-white border-l border-slate-200 shadow-inner">
                    {horasLaborables.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 text-right border-b border-slate-200 uppercase">Horas Hombres x Día:</td>
                  <td className="p-2 w-32 text-center border-b border-slate-200 bg-white border-l border-slate-200 shadow-inner">
                    {horasHombres.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 text-right border-b border-slate-200 uppercase">Horas Hombres x Día / Rend.:</td>
                  <td className="p-2 w-32 text-center border-b border-slate-200 bg-white border-l border-slate-200 shadow-inner">
                    {horasHombresRend.toLocaleString('es-VE', {minimumFractionDigits:3, maximumFractionDigits:3})}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 text-right uppercase">PU / (Horas Hombres x Día / Rend.):</td>
                  <td className="p-2 w-32 text-center bg-white border-l border-slate-200 shadow-inner">
                    {puHoras.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2})}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right Summary Block */}
          <div className="w-full lg:w-[600px] bg-slate-50 border border-slate-300 shadow-md p-1 overflow-x-auto">
            <table className="w-full text-xs font-bold text-slate-700 border-collapse min-w-[320px]">
              <tbody>
                <tr className="bg-blue-50/50">
                  <td className="p-2 text-right border-b border-slate-200 text-blue-900 uppercase font-black">Costo Directo Subtotal A:</td>
                  <td className="p-2 w-36 text-right border-b border-slate-200 bg-blue-100/50 text-blue-900 font-black border-l border-slate-200 shadow-inner">
                    {costos.subtotalA.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 text-right border-b border-slate-200 flex items-center justify-end gap-2 uppercase">
                    <span>%</span>
                    {onSettingsChange ? (
                      <DecimalInput 
                        className="w-16 text-center bg-amber-50 text-amber-900 border border-amber-200 rounded px-1"
                        value={admin_percent}
                        onChange={(val) => onSettingsChange('admin_percent', val)}
                      />
                    ) : (
                      <span className="bg-amber-50 text-amber-900 px-2 py-0.5 border border-amber-200 rounded">{admin_percent}</span>
                    )}
                    <span>Administración y Gastos Generales:</span>
                  </td>
                  <td className="p-2 w-36 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                    {costos.adminCost.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className="bg-slate-100">
                  <td className="p-2 text-right border-b border-slate-300 text-red-700 uppercase font-black">Subtotal B:</td>
                  <td className="p-2 w-36 text-right border-b border-slate-300 bg-white border-l border-slate-200 font-bold">
                    {costos.subtotalB.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 text-right border-b border-slate-200 flex items-center justify-end gap-2 uppercase">
                    <span>%</span>
                    {onSettingsChange ? (
                      <DecimalInput 
                        className="w-16 text-center bg-amber-50 text-amber-900 border border-amber-200 rounded px-1"
                        value={profit_percent}
                        onChange={(val) => onSettingsChange('profit_percent', val)}
                      />
                    ) : (
                      <span className="bg-amber-50 text-amber-900 px-2 py-0.5 border border-amber-200 rounded">{profit_percent}</span>
                    )}
                    <span>Utilidad e Imprevistos:</span>
                  </td>
                  <td className="p-2 w-36 text-right border-b border-slate-200 bg-white border-l border-slate-200">
                    {costos.profitCost.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className="bg-slate-100">
                  <td className="p-2 text-right border-b border-slate-300 text-red-700 uppercase font-black">Subtotal C:</td>
                  <td className="p-2 w-36 text-right border-b border-slate-300 bg-blue-50/50 border-l border-slate-200 font-bold">
                    {costos.subtotalC.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                {iva_percent > 0 ? (
                  <>
                    <tr>
                      <td className="p-2 text-right border-b border-slate-200 flex items-center justify-end gap-2 uppercase">
                        <span>%</span>
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 border border-slate-200 rounded">0.00</span>
                        <span>Financiamiento:</span>
                      </td>
                      <td className="p-2 w-36 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-500">
                        {0.00.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-100">
                      <td className="p-2 text-right border-b border-slate-300 text-slate-700 uppercase font-black">Precio Unitario Sin Impuesto:</td>
                      <td className="p-2 w-36 text-right border-b border-slate-300 bg-blue-50/50 border-l border-slate-200 font-bold text-blue-900">
                        {costos.subtotalC.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 text-right border-b border-slate-200 flex items-center justify-end gap-2 uppercase">
                        <span>%</span>
                        {onSettingsChange ? (
                          <DecimalInput 
                            className="w-16 text-center bg-amber-50 text-amber-900 border border-amber-200 rounded px-1"
                            value={iva_percent}
                            onChange={(val) => onSettingsChange('iva_percent', val)}
                          />
                        ) : (
                          <span className="bg-amber-50 text-amber-900 px-2 py-0.5 border border-amber-200 rounded">{iva_percent}</span>
                        )}
                        <span>Impuesto IVA:</span>
                      </td>
                      <td className="p-2 w-36 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-500">
                        {costos.ivaCost.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 text-right border-b border-slate-200 flex items-center justify-end gap-2 uppercase">
                        <span>%</span>
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 border border-slate-200 rounded">0.00</span>
                        <span>Otros Impuestos:</span>
                      </td>
                      <td className="p-2 w-36 text-right border-b border-slate-200 bg-white border-l border-slate-200 text-slate-500">
                        {0.00.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-blue-50">
                      <td className="p-3 text-right uppercase font-black text-blue-900 text-sm">Precio Unitario con IVA ({currency}):</td>
                      <td className="p-3 w-36 text-right font-black text-sm border-l border-slate-300 bg-white shadow-inner text-blue-800">
                        {costos.unitPriceWithIva.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-50">
                      <td colSpan={2} className="p-3 text-center text-[11px] font-bold text-slate-500 border-t border-slate-200">
                        SON: ( {numeroALetras(costos.unitPriceWithIva)} {String(currency).toUpperCase().includes('USD') ? 'DÓLARES' : 'Bs.'} ctms )
                      </td>
                    </tr>
                  </>
                ) : (
                  <>
                    <tr className="bg-blue-50">
                      <td className="p-3 text-right uppercase font-black text-blue-900 text-sm">Precio Unitario ({currency}):</td>
                      <td className="p-3 w-36 text-right font-black text-sm border-l border-slate-300 bg-white shadow-inner text-blue-800">
                        {costos.subtotalC.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-50">
                      <td colSpan={2} className="p-3 text-center text-[11px] font-bold text-slate-500 border-t border-slate-200">
                        SON: ( {numeroALetras(costos.subtotalC)} {String(currency).toUpperCase().includes('USD') ? 'DÓLARES' : 'Bs.'} ctms )
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
          </>
        )}

      </div>

      {/* Barra Flotante Inferior en Mobile con Totales y P.U. */}
      <div className={`md:hidden fixed ${mobileFooterBottomClass} left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-300/80 px-3.5 py-2 shadow-lg flex items-center justify-between`}>
        <div>
          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-tight">Precio Unitario</span>
          <span className="text-sm font-black text-emerald-700">
            $ {(costos.unitPriceWithIva || costos.subtotalC || 0).toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
            <span className="text-[10px] font-bold text-slate-500 ml-1">/{item.unit || item.unidad || 'UND'}</span>
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-tight">Rendimiento</span>
          <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md">
            {rendimiento} {item.unit || item.unidad || 'UND'}/día
          </span>
        </div>
      </div>

      <EquipmentSelectorModal
        isOpen={equipmentModal.isOpen}
        onClose={() => setEquipmentModal({ isOpen: false, targetRow: null })}
        onSelect={handleSelectEquipment}
        targetRow={equipmentModal.targetRow}
      />

      <MaterialSelectorModal
        isOpen={materialModal.isOpen}
        onClose={() => setMaterialModal({ isOpen: false, targetRow: null })}
        onSelect={handleSelectMaterial}
        targetRow={materialModal.targetRow}
      />

      <LaborSelectorModal
        isOpen={laborModal.isOpen}
        onClose={() => setLaborModal({ isOpen: false, targetRow: null })}
        onSelect={handleSelectLabor}
        targetRow={laborModal.targetRow}
      />
    </div>
  );
}
