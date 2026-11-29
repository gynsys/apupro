import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Database, Plus, Trash2, Edit2, Copy, 
  TrendingUp, DollarSign, Users, Settings,
  AlertTriangle, CheckCircle, X, Layers, ArrowRight, Calendar, Share2
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cost360DatabaseService } from '../../../services/cost360DatabaseService';
import cost360Service from '../services/cost360Service';
import { useDatabaseContext } from '../../../contexts/DatabaseContext';
import { AuthContext } from '../../../context/AuthContext';
import SubscriptionRequestModal from '../../../components/SubscriptionRequestModal';
import DecimalInput from '../../../components/DecimalInput';
import ImportMdbDatabaseTab from '../../mdb_database_import/components/ImportMdbDatabaseTab';

export default function DatabaseManagementPage() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext) || {};
  const isSuperAdmin = Boolean(
    user?.is_superadmin === true || 
    user?.role === 'superadmin' || 
    user?.is_admin === true || 
    user?.email?.toLowerCase() === 'admin@arko360.net'
  );
  const { refreshDatabases: reloadDatabases } = useDatabaseContext();
  const [databases, setDatabases] = useState([]);
  const [customItemsCount, setCustomItemsCount] = useState(0);
  const [sharedItemsCount, setSharedItemsCount] = useState(0);
  const [dbItemsCounts, setDbItemsCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMdbModal, setShowMdbModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [databaseToDelete, setDatabaseToDelete] = useState(null);
  const [databaseToEdit, setDatabaseToEdit] = useState(null);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [limitType, setLimitType] = useState('database');
  
  // Form state for creating database
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    source_database_id: 'master',
    material_inflation: 0,
    labor_inflation: 0,
    equipment_inflation: 0
  });

  const [editFormData, setEditFormData] = useState({
    name: '',
    description: '',
    is_active: true,
    material_inflation: 0,
    labor_inflation: 0,
    equipment_inflation: 0
  });

  useEffect(() => {
    loadDatabases();
  }, []);

  const loadDatabases = async () => {
    try {
      setLoading(true);
      const data = await cost360DatabaseService.getAll();
      const dbs = data.databases || [];
      setDatabases(dbs);

      try {
        const customRes = await cost360Service.fetchItems(0, 1, '', '', 'personalizada');
        setCustomItemsCount(customRes?.total || 0);
      } catch (err) {
        // Ignorar silenciosamente
      }

      try {
        const sharedRes = await cost360Service.fetchItems(0, 1, '', '', 'compartidos');
        setSharedItemsCount(sharedRes?.total || 0);
      } catch (err) {
        // Ignorar silenciosamente
      }

      // Obtener cantidad dinámica de partidas codificadas por cada base de datos
      try {
        const counts = {};
        await Promise.all(
          dbs.map(async (db) => {
            try {
              const res = await cost360Service.fetchItems(0, 1, '', '', db.id, true, false, '', false);
              counts[db.id] = res?.total ?? 0;
            } catch (e) {
              counts[db.id] = 0;
            }
          })
        );
        setDbItemsCounts(counts);
      } catch (err) {
        // Ignorar silenciosamente
      }
    } catch (error) {
      toast.error('Error cargando bases de datos');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDatabase = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('El nombre es requerido');
      return;
    }

    try {
      await cost360DatabaseService.create(formData);
      toast.success('Base de datos creada exitosamente');
      setShowCreateModal(false);
      setFormData({
        name: '',
        description: '',
        source_database_id: 'master',
        material_inflation: 0,
        labor_inflation: 0,
        equipment_inflation: 0
      });
      loadDatabases();
      reloadDatabases(); // Actualizar el contexto global
    } catch (error) {
      if (error.message && (error.message.toLowerCase().includes('límite') || error.message.toLowerCase().includes('limit') || error.message.toLowerCase().includes('alcanzado'))) {
        setLimitType('database');
        setShowSubscriptionModal(true);
        setShowCreateModal(false);
      } else {
        toast.error('Error al crear base de datos');
      }
    }
  };

  const handleEditDatabase = async (e) => {
    e.preventDefault();
    if (!editFormData.name.trim()) {
      toast.error('El nombre es requerido');
      return;
    }
    
    try {
      await cost360DatabaseService.update(databaseToEdit.id, editFormData);
      toast.success('Base de datos actualizada exitosamente');
      setShowEditModal(false);
      setDatabaseToEdit(null);
      loadDatabases();
      reloadDatabases();
    } catch (error) {
      toast.error('Error al actualizar base de datos');
    }
  };

  const openEditModal = (database) => {
    setDatabaseToEdit(database);
    setEditFormData({
      name: database.name,
      description: database.description || '',
      is_active: database.is_active,
      material_inflation: database.material_inflation || 0,
      labor_inflation: database.labor_inflation || 0,
      equipment_inflation: database.equipment_inflation || 0
    });
    setShowEditModal(true);
  };

  const handleDeleteDatabase = async () => {
    if (!databaseToDelete) return;

    try {
      await cost360DatabaseService.delete(databaseToDelete.id);
      toast.success('Base de datos eliminada exitosamente');
      setShowDeleteModal(false);
      setDatabaseToDelete(null);
      loadDatabases();
      reloadDatabases(); // Actualizar el contexto global
    } catch (error) {
      toast.error('Error al eliminar base de datos');
    }
  };

  const confirmDelete = (database) => {
    if (database.is_master || database.id === 'personalizada' || database.id === 'compartidos') {
      toast.error('No se puede eliminar una base de datos del sistema');
      return;
    }
    setDatabaseToDelete(database);
    setShowDeleteModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-slate-400">
        <Settings className="animate-spin" size={32} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* ── PAGE HEADER ─── glass style ───────────────────────── */}
      <div
        className="sticky top-0 z-10"
        style={{
          background: 'rgba(255,255,255,0.75)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255,255,255,0.6)',
          boxShadow: '0 1px 24px 0 rgba(80,100,200,0.07)',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div
                className="p-2.5 rounded-xl shadow-sm"
                style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)', color: '#fff' }}
              >
                <Database size={22} />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-800 tracking-tight leading-none">Gestión de Bases de Datos</h1>
                <p className="text-sm text-blue-600/80 font-medium mt-0.5">Administra y duplica bases de datos de CostBase</p>
              </div>
            </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            {isSuperAdmin && (
              <button
                onClick={() => setShowMdbModal(true)}
                className="group flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-700 hover:from-violet-500 hover:to-indigo-600 text-white px-5 py-2.5 rounded-xl font-medium shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition-all duration-300 ease-out min-h-[44px] touch-target w-full sm:w-auto cursor-pointer"
                title="Importar base de datos Maprex/Lulo desde Access"
              >
                <Database size={18} className="group-hover:scale-110 transition-transform duration-300" />
                <span>Importar MDB</span>
              </button>
            )}
            <button
              onClick={() => setShowCreateModal(true)}
              className="relative overflow-hidden group bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 rounded-xl shadow-lg shadow-blue-500/30 transition-all active:scale-95 min-h-[44px] flex items-center justify-center cursor-pointer"
            >
              <div className="absolute inset-0 bg-[#e0f2fe] transform scale-x-0 origin-left transition-transform duration-400 ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-x-100"></div>
              <div className="relative z-10 flex items-center gap-2 font-medium text-white group-hover:text-[#1e3a8a] transition-colors">
                <Plus size={18} />
                <span>Nueva Base de Datos</span>
              </div>
            </button>
          </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Tarjeta Base Personalizada */}
          <div className="tarjeta-presupuesto-ambar group cursor-default relative !flex !flex-col !items-stretch justify-between !h-[250px] !gap-0">
            <div className="flex flex-col flex-1">
              {/* Header */}
              <div className="tarjeta-header !flex-none flex flex-col justify-start items-start pb-[3px] mb-2">
                <div className="flex items-center gap-3">
                  <div className="icono-archivo-ambar">
                    <Layers size={20} strokeWidth={2.2} />
                  </div>
                  <div>
                    <h3 className="tarjeta-titulo-ambar font-extrabold text-slate-800">Base Personalizada</h3>
                    <span className="inline-block mt-0.5 px-2.5 py-0.5 text-[11px] font-bold bg-blue-100/70 group-hover:bg-transparent text-blue-800 group-hover:text-amber-950 rounded-md border border-blue-200/50 group-hover:border-amber-400/40 transition-colors">
                      Partidas Propias
                    </span>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="tarjeta-body flex-1 flex flex-col">
                <p className="text-sm text-center text-slate-600 group-hover:text-slate-700 mb-[5px] transition-colors">
                  Base de datos exclusiva para las partidas y APUs que creas desde cero o adaptas con el Generador IA.
                </p>

                <div className="rounded-xl p-2.5 caja-inflacion mb-2 w-full">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-600 group-hover:text-amber-950 font-medium transition-colors whitespace-nowrap">
                      Tus partidas guardadas:
                    </span>
                    <span className="font-extrabold text-blue-700 group-hover:text-amber-950 bg-blue-50/60 group-hover:bg-transparent px-3.5 py-1 rounded-lg border border-blue-200/80 group-hover:border-amber-400/50 whitespace-nowrap shrink-0 transition-colors min-w-[95px] text-center inline-flex items-center justify-center">
                      {customItemsCount} {customItemsCount === 1 ? 'partida' : 'partidas'}
                    </span>
                  </div>
                </div>

                <div className="tarjeta-detalles flex-col items-start gap-1 mt-auto">
                  <div className="detalle-fecha">
                    <Copy size={13} className="mini-icono" />
                    Origen: Creación propia / IA
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-2 mt-[1px] border-t border-slate-200/70 group-hover:border-amber-200/80 flex items-center justify-between gap-2 transition-colors">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 shrink-0">
                <CheckCircle size={15} />
                <span>Activa</span>
              </div>
              <button
                onClick={() => navigate('/catalogo?db=personalizada')}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-sm transition-all hover:gap-2 cursor-pointer shrink-0"
              >
                <span>Ver Partidas</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Tarjeta Compartidos conmigo */}
          <div className="tarjeta-presupuesto-ambar group cursor-default relative !flex !flex-col !items-stretch justify-between !h-[250px] !gap-0">
            <div className="flex flex-col flex-1">
              <div className="tarjeta-header !flex-none flex flex-col justify-start items-start pb-[3px] mb-2">
                <div className="flex items-center gap-3">
                  <div className="icono-archivo-ambar">
                    <Share2 size={20} strokeWidth={2.2} />
                  </div>
                  <div>
                    <h3 className="tarjeta-titulo-ambar font-extrabold text-slate-800">Compartidos conmigo</h3>
                    <span className="inline-block mt-0.5 px-2.5 py-0.5 text-[11px] font-bold bg-sky-100/70 text-sky-800 rounded-md border border-sky-200/50">
                      APUs recibidos
                    </span>
                  </div>
                </div>
              </div>

              <div className="tarjeta-body flex-1 flex flex-col">
                <p className="text-sm text-center text-slate-600 mb-[5px]">
                  APUs que otros usuarios han compartido contigo. Puedes revisarlos e insertarlos en tus presupuestos.
                </p>
                <div className="rounded-xl p-2.5 caja-inflacion mb-2 w-full">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-600 font-medium whitespace-nowrap">APUs recibidos:</span>
                    <span className="font-extrabold text-sky-700 bg-sky-50/60 px-3.5 py-1 rounded-lg border border-sky-200/80 whitespace-nowrap shrink-0 min-w-[95px] text-center">
                      {sharedItemsCount} {sharedItemsCount === 1 ? 'partida' : 'partidas'}
                    </span>
                  </div>
                </div>
                <div className="tarjeta-detalles flex-col items-start gap-1 mt-auto">
                  <div className="detalle-fecha">
                    <Share2 size={13} className="mini-icono" />
                    Origen: otros usuarios
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 mt-[1px] border-t border-slate-200/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 shrink-0">
                <CheckCircle size={15} />
                <span>Activa</span>
              </div>
              <button
                onClick={() => navigate('/catalogo?db=compartidos')}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all hover:gap-2 cursor-pointer shrink-0"
              >
                <span>Ver APUs</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Tarjetas de Bases Duplicadas / Personalizadas (excluyendo las virtuales ya mostradas arriba) */}
          {databases
            .filter((db) => {
              const id = (db.id || '').toLowerCase();
              const name = (db.name || '').trim().toLowerCase();
              return id !== 'personalizada' && 
                     id !== 'compartidos' && 
                     name !== 'base personalizada' && 
                     name !== 'compartidos conmigo';
            })
            .map((db) => (
            <div
              key={db.id}
              className="tarjeta-presupuesto-ambar group cursor-default relative !flex !flex-col !items-stretch justify-between !h-[250px]"
            >
              {/* Header */}
              <div className={`tarjeta-header flex flex-col !justify-center ${db.is_master ? 'items-center' : 'items-start'}`}>
                <div className="flex items-center gap-3">
                  <div className="icono-archivo-ambar">
                    <Database size={20} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="tarjeta-titulo-ambar">{db.name}</h3>
                  </div>
                </div>
              </div>
              
              {!db.is_master && (isSuperAdmin || (!db.is_published && db.owner_id === user?.email)) && (
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    onClick={() => openEditModal(db)}
                    className="btn-accion hover:bg-transparent hover:text-blue-600 transition-colors"
                    title="Editar"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => confirmDelete(db)}
                    className="btn-accion hover:bg-transparent hover:text-red-600 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              {/* Body */}
              <div className={`tarjeta-body flex-1 flex flex-col ${db.is_master ? 'items-center justify-center text-center' : ''}`}>
                {db.description && (
                  <p className={`text-sm text-center text-slate-600 mb-2 ${db.is_master ? 'my-auto px-2 max-w-[300px]' : 'px-1'}`}>{db.description}</p>
                )}

                {/* Inflation Stats - Solo se muestra para el administrador / super admin (admin@arko360.net) */}
                {isSuperAdmin && !db.is_master && (db.material_inflation > 0 || db.labor_inflation > 0 || db.equipment_inflation > 0) && (
                  <div className="rounded-xl p-3.5 space-y-2.5 mb-2 caja-inflacion">
                    <div className="text-xs font-medium text-slate-500 mb-2">Índices de Inflación Aplicados</div>
                    
                    {db.material_inflation > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1 text-slate-600">
                          <DollarSign size={14} /> Materiales
                        </span>
                        <span className="font-medium text-green-600">+{db.material_inflation}%</span>
                      </div>
                    )}
                    
                    {db.labor_inflation > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1 text-slate-600">
                          <Users size={14} /> Mano de Obra
                        </span>
                        <span className="font-medium text-green-600">+{db.labor_inflation}%</span>
                      </div>
                    )}
                    
                    {db.equipment_inflation > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1 text-slate-600">
                          <Settings size={14} /> Equipos
                        </span>
                        <span className="font-medium text-green-600">+{db.equipment_inflation}%</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Metadata */}
                <div className={`tarjeta-detalles flex-col ${db.is_master ? 'items-center justify-center text-center mt-auto' : 'items-start mt-auto'} gap-1`}>
                  <div className={`detalle-fecha ${db.is_master ? 'text-center font-medium' : 'font-medium'}`}>
                    Total Partidas: {dbItemsCounts[db.id] !== undefined ? dbItemsCounts[db.id] : '...'}
                  </div>
                  {(db.published_at || db.created_at) && (
                    <div className={`detalle-fecha ${db.is_master ? 'flex items-center justify-center gap-1 text-center' : ''}`}>
                      <Calendar size={13} className="mini-icono" />
                      {db.is_published && db.published_at ? 'Publicación: ' : 'Actualización: '}
                      {new Date(db.published_at || db.created_at).toLocaleDateString('es-VE')}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer (Activa indicator) */}
              <div className={`flex items-center gap-2 text-sm pt-2 border-t border-slate-100 ${
                db.is_master ? 'justify-center' : ''
              } ${
                db.is_active ? 'text-green-600' : 'text-slate-400'
              }`}>
                {db.is_active ? (
                  <>
                    <CheckCircle size={16} />
                    Activa
                  </>
                ) : (
                  <>
                    <X size={16} />
                    Inactiva
                  </>
                )}
              </div>
            </div>
          ))}

          {/* Tarjeta invitación a duplicar si no tiene bases adicionales */}
          {databases.length === 0 && (
            <div
              onClick={() => setShowCreateModal(true)}
              className="rounded-2xl p-6 border-2 border-dashed border-slate-300 hover:border-blue-400 bg-white/40 hover:bg-blue-50/30 transition-all flex flex-col items-center justify-center text-center cursor-pointer h-[250px] group"
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 group-hover:bg-blue-100 text-slate-400 group-hover:text-blue-600 flex items-center justify-center mb-3 transition-colors">
                <Plus size={24} />
              </div>
              <h4 className="font-bold text-slate-700 group-hover:text-blue-700 transition-colors">Duplicar Base Maestra</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-[220px]">
                Crea una copia con índices de inflación para tus presupuestos
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Create Modal (Duplicar Base de Datos - Diseño Ámbar Original) */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-[550px] bg-amber-100 rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.08)] overflow-hidden font-sans flex flex-col max-h-[90vh]">
            
            {/* Encabezado */}
            <div className="flex justify-between items-center px-6 py-4 bg-white/40 border-b border-amber-600/15">
              <h2 className="m-0 text-xl font-bold text-amber-900 flex items-center gap-2">
                <Copy className="text-sky-600" /> Duplicar Base de Datos
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-amber-700 hover:text-amber-900 bg-transparent transition-colors p-1 cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleCreateDatabase} className="px-6 py-4 flex flex-col gap-4 overflow-y-auto">
              
              {/* Nombre de la Base de Datos */}
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">
                  Nombre de la Base de Datos <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                  placeholder="Ej. Base Julio 2024"
                  required
                />
              </div>

              {/* Descripción */}
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">Descripción (opcional)</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10 resize-none"
                  rows={2}
                  placeholder="Ej. Base de datos con precios actualizados a julio 2024"
                />
              </div>

              {/* Base de Datos Origen */}
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-amber-900">Base de Datos Origen</label>
                <select
                  value={formData.source_database_id}
                  onChange={(e) => setFormData({ ...formData, source_database_id: e.target.value })}
                  className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                >
                  <option value="master">Base Maestra</option>
                  {databases.filter(db => !db.is_master).map(db => (
                    <option key={db.id} value={db.id}>{db.name}</option>
                  ))}
                </select>
              </div>

              {/* Índices de Inflación */}
              <div className="bg-white/40 rounded-xl p-5 border border-sky-200 mt-2">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="text-sky-600" size={20} />
                  <h3 className="font-semibold text-amber-900 text-[14px]">Índices de Inflación</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                      <DollarSign size={14} /> Materiales (%)
                    </label>
                    <DecimalInput
                      min={0}
                      max={100}
                      value={formData.material_inflation}
                      onChange={(val) => setFormData({ ...formData, material_inflation: val })}
                      className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                      placeholder="0"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                      <Users size={14} /> Mano de Obra (%)
                    </label>
                    <DecimalInput
                      min={0}
                      max={100}
                      value={formData.labor_inflation}
                      onChange={(val) => setFormData({ ...formData, labor_inflation: val })}
                      className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                      placeholder="0"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1">
                      <Settings size={14} /> Equipos (%)
                    </label>
                    <DecimalInput
                      min={0}
                      max={100}
                      value={formData.equipment_inflation}
                      onChange={(val) => setFormData({ ...formData, equipment_inflation: val })}
                      className="px-3 py-1 border border-sky-200 rounded-xl text-sm text-sky-700 bg-sky-50 outline-none transition-all focus:border-sky-600 focus:bg-sky-100 focus:ring-4 focus:ring-sky-700/10"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-4 mt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="bg-transparent border-none text-amber-700 text-sm font-semibold px-6 py-2 cursor-pointer rounded-xl hover:bg-white/30 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-sky-600 text-white border-none text-sm font-semibold px-6 py-2 rounded-xl cursor-pointer shadow-[0_4px_6px_rgba(2,132,199,0.2)] transition-all hover:bg-sky-700 hover:-translate-y-[1px]"
                >
                  Crear Base de Datos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MDB Import Modal (Modal Independiente Dedicado) */}
      {showMdbModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-[620px] bg-slate-50 rounded-3xl shadow-2xl overflow-hidden font-sans flex flex-col max-h-[92vh] border border-slate-200">
            <div className="flex justify-between items-center px-6 py-4 bg-white border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-gradient-to-r from-violet-600 to-indigo-700 rounded-xl text-white shadow-xs">
                  <Database size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800 m-0">Importar Base de Datos MDB</h2>
                  <p className="text-xs text-slate-500 m-0">Crear una nueva base de datos desde archivo Maprex / Access (*.mdb)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMdbModal(false)}
                className="text-slate-400 hover:text-slate-700 bg-transparent transition-colors p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <ImportMdbDatabaseTab
                onSuccess={() => {
                  loadDatabases();
                  reloadDatabases();
                }}
                onClose={() => setShowMdbModal(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && databaseToEdit && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-[550px] bg-white rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.08)] overflow-hidden font-sans flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100">
              <h2 className="m-0 text-xl font-bold text-slate-800 flex items-center gap-2">
                <Edit2 className="text-blue-600" /> Editar Base de Datos
              </h2>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600 bg-transparent transition-colors p-1">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleEditDatabase} className="px-6 py-4 flex flex-col gap-4 overflow-y-auto">
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-slate-700">Nombre de la Base de Datos <span className="text-red-500">*</span></label>
                <input type="text" value={editFormData.name} onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })} className="px-3 py-1 border border-slate-200 rounded-xl text-sm text-slate-700 bg-slate-50 outline-none transition-all focus:border-blue-500 focus:bg-blue-50 focus:ring-4 focus:ring-blue-500/10" required />
              </div>
              <div className="flex flex-col gap-2 w-full">
                <label className="text-[13px] font-semibold text-slate-700">Descripción (opcional)</label>
                <textarea value={editFormData.description} onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })} className="px-3 py-1 border border-slate-200 rounded-xl text-sm text-slate-700 bg-slate-50 outline-none transition-all focus:border-blue-500 focus:bg-blue-50 focus:ring-4 focus:ring-blue-500/10 resize-none" rows={2} />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Inflación Materiales</label>
                  <div className="relative">
                    <DecimalInput 
                      value={editFormData.material_inflation} 
                      onChange={(val) => setEditFormData({ ...editFormData, material_inflation: val })} 
                      className="w-full px-3 py-1 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white outline-none focus:border-blue-500" 
                    />
                    <span className="absolute right-3 top-1 text-slate-400 font-bold">%</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Inflación Mano Obra</label>
                  <div className="relative">
                    <DecimalInput 
                      value={editFormData.labor_inflation} 
                      onChange={(val) => setEditFormData({ ...editFormData, labor_inflation: val })} 
                      className="w-full px-3 py-1 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white outline-none focus:border-blue-500" 
                    />
                    <span className="absolute right-3 top-1 text-slate-400 font-bold">%</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Inflación Equipos</label>
                  <div className="relative">
                    <DecimalInput 
                      value={editFormData.equipment_inflation} 
                      onChange={(val) => setEditFormData({ ...editFormData, equipment_inflation: val })} 
                      className="w-full px-3 py-1 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white outline-none focus:border-blue-500" 
                    />
                    <span className="absolute right-3 top-1 text-slate-400 font-bold">%</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-4 mt-3">
                <button type="button" onClick={() => setShowEditModal(false)} className="bg-transparent border-none text-slate-600 text-sm font-semibold px-6 py-2 cursor-pointer rounded-xl hover:bg-slate-100 transition-colors">Cancelar</button>
                <button type="submit" className="bg-blue-600 text-white border-none text-sm font-semibold px-6 py-2 rounded-xl cursor-pointer shadow-[0_4px_6px_rgba(37,99,235,0.2)] transition-all hover:bg-blue-700 hover:-translate-y-[1px]">Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SubscriptionRequestModal 
        isOpen={showSubscriptionModal} 
        onClose={() => setShowSubscriptionModal(false)}
        limitType={limitType}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteModal && databaseToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-red-100 rounded-full">
                  <AlertTriangle className="text-red-600" size={24} />
                </div>
                <h2 className="text-xl font-bold text-slate-800">Eliminar Base de Datos</h2>
              </div>
              <p className="text-slate-600 mb-6">
                ¿Estás seguro de que deseas eliminar la base de datos <strong>"{databaseToDelete.name}"</strong>? 
                Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDatabaseToDelete(null);
                  }}
                  className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeleteDatabase}
                  className="bg-red-600 hover:bg-red-700 text-white px-6 py-2.5 rounded-xl font-medium shadow-lg shadow-red-500/30 transition-all"
                >
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
