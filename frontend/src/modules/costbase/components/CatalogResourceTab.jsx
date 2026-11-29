import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiSearch, FiEdit2, FiTrash2, FiCheck, FiX, FiDownload, FiExternalLink, FiFilter, FiUpload } from 'react-icons/fi';
import { Loader2, X } from 'lucide-react';
import { apiFetch, apiPut, apiDelete, apiPatch } from '../../../lib/apiHelper';
import { AuthContext } from '../../../context/AuthContext';
import DecimalInput from '../../../components/DecimalInput';
import BulkPriceModal from './modals/BulkPriceModal';

const CatalogResourceTab = ({ resourceType, title, config, selectedDatabase, adminMode = false }) => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const isSuperAdmin = user?.is_superadmin === true || user?.email === 'admin@arko360.net';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [deprecFilter, setDeprecFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [totalItems, setTotalItems] = useState(0);
  const [skip, setSkip] = useState(0);
  const limit = 50;
  const [hasMore, setHasMore] = useState(false);
  
  const [usesModal, setUsesModal] = useState({ isOpen: false, item: null, apus: [], loading: false });
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Default config values based on resource type - matching backend keys
  const defaultConfig = {
    idKey: resourceType === 'materials' ? 'CodMat' : resourceType === 'equipments' ? 'CodEqu' : 'CodMan',
    descKey: 'Descri',
    editableFields: resourceType === 'materials' ? [
      { key: 'Descri', label: 'Descripción', type: 'text' },
      { key: 'UniMat', label: 'Unidad', type: 'text' },
      { key: 'CosMat', label: 'Precio Unitario ($)', type: 'number' }
    ] : resourceType === 'equipments' ? [
      { key: 'Descri', label: 'Descripción', type: 'text' },
      { key: 'precio', label: 'Precio ($)', type: 'number' }
    ] : [
      { key: 'Descri', label: 'Descripción', type: 'text' },
      { key: 'Jornal', label: 'Jornal ($)', type: 'number' },
      { key: 'Bono', label: 'Bono ($)', type: 'number' }
    ]
  };

  const safeConfig = config && config.editableFields ? config : defaultConfig;

  const handleViewUses = async (item) => {
    setUsesModal({ isOpen: true, item, apus: [], loading: true });
    try {
      const res = await apiFetch(`/cost360/${resourceType}/${item[safeConfig.idKey]}/apus`);
      if (res.ok) {
        const apus = await res.json();
        setUsesModal(prev => ({ ...prev, apus, loading: false }));
      } else {
        throw new Error('Error al obtener datos');
      }
    } catch (e) {
      toast.error('Error cargando usos en APUs');
      setUsesModal(prev => ({ ...prev, loading: false }));
    }
  };

  const searchTimeoutRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchItems = async (searchQuery = '', currentSkip = 0, append = false) => {
    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    try {
      const dbParam = selectedDatabase && selectedDatabase !== 'master' ? `&database_id=${selectedDatabase}` : '';
      const filterParam = resourceType === 'equipments' && deprecFilter ? `&deprec_filter=${encodeURIComponent(deprecFilter)}` : '';
      const res = await apiFetch(`/cost360/${resourceType}?search=${encodeURIComponent(searchQuery)}&skip=${currentSkip}&limit=${limit}${dbParam}${filterParam}`);
      if (currentRequestId !== requestIdRef.current) return;
      if (res.ok) {
        const data = await res.json();
        // Since backend was updated to return { total, items }
        const newItems = Array.isArray(data) ? data : (data.items || []);
        const total = Array.isArray(data) ? data.length : (data.total || 0);
        
        if (append) {
          setItems(prev => [...prev, ...newItems]);
        } else {
          setItems(newItems);
        }
        
        setTotalItems(total || 0);
        setHasMore((currentSkip + limit) < total);
        setSkip(currentSkip);
      }
    } catch (e) {
      if (currentRequestId === requestIdRef.current) {
        toast.error('Error cargando ' + title);
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      fetchItems(search.trim(), 0, false);
    }, 280);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [search, selectedDatabase, resourceType, deprecFilter]);

  const handleSearch = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    fetchItems(search.trim(), 0, false);
  };

  const handleLoadMore = () => {
    fetchItems(search, skip + limit, true);
  };

  const startEdit = (item) => {
    setEditingId(item[safeConfig.idKey]);
    const form = {};
    safeConfig.editableFields.forEach(f => {
      form[f.key] = (f.type === 'text' || f.key === safeConfig.descKey) ? (item[f.key] || '') : (item[f.key] ?? 0);
    });
    setEditForm(form);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleUpdate = async () => {
    try {
      const res = await apiPatch(`/cost360/${resourceType}/${editingId}`, editForm);

      if (res.ok) {
        toast.success(`${title} actualizado`);
        setEditingId(null);
        fetchItems(search);
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Error al actualizar');
      }
    } catch (e) {
      toast.error('Error de red');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Seguro que deseas eliminar este insumo de la Base Maestra? Esto es irreversible.')) return;
    try {
      const res = await apiDelete(`/cost360/${resourceType}/${id}`);
      if (res.ok) {
        toast.success(`${title} eliminado`);
        fetchItems(search);
      } else {
        toast.error('Error al eliminar');
      }
    } catch (e) {
      toast.error('Error de red');
    }
  };

  const handleExportToExcel = async () => {
    if (totalItems === 0) {
      toast.error('No hay datos para exportar');
      return;
    }

    const toastId = toast.loading(`Obteniendo datos de ${title} para exportar...`);
    let exportItems = [];
    try {
      const dbParam = selectedDatabase && selectedDatabase !== 'master' ? `&database_id=${selectedDatabase}` : '';
      const filterParam = resourceType === 'equipments' && deprecFilter ? `&deprec_filter=${encodeURIComponent(deprecFilter)}` : '';
      const res = await apiFetch(`/cost360/${resourceType}?search=${encodeURIComponent(search)}&skip=0&limit=50000${dbParam}${filterParam}`);
      if (res.ok) {
        const data = await res.json();
        exportItems = Array.isArray(data) ? data : (data.items || []);
      } else {
        throw new Error('Failed to fetch');
      }
    } catch (err) {
      toast.error('Error al obtener los datos completos', { id: toastId });
      return;
    }
    toast.success('Datos obtenidos, generando Excel...', { id: toastId });

    const xmlContent = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Bottom"/>
   <Borders/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
  </Style>
  <Style ss:ID="sHeader">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000" ss:Bold="1"/>
  </Style>
  <Style ss:ID="sDesc">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="9" ss:Color="#000000"/>
  </Style>
  <Style ss:ID="sNormal">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="sNumber">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${title}">
  <Table>
   <Column ss:Width="40"/>
   <Column ss:Width="100"/>
   ${!safeConfig.editableFields?.some(f => f.key === safeConfig.descKey) ? '<Column ss:Width="450"/>' : ''}
   ${safeConfig.editableFields?.map(f => f.type === 'text' || f.key === safeConfig.descKey ? '<Column ss:Width="450"/>' : '<Column ss:Width="80"/>').join('\n   ')}
   <Row ss:Height="20">
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">N°</Data></Cell>
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">Código</Data></Cell>
    ${!safeConfig.editableFields?.some(f => f.key === safeConfig.descKey) ? '<Cell ss:StyleID="sHeader"><Data ss:Type="String">Descripción</Data></Cell>' : ''}
    ${safeConfig.editableFields?.map(f => `<Cell ss:StyleID="sHeader"><Data ss:Type="String">${f.label}</Data></Cell>`).join('\n    ')}
   </Row>
   ${exportItems.map((item, index) => {
     const cod = (item[safeConfig.idKey] || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
     
     let rowHtml = `<Row ss:Height="24">
    <Cell ss:StyleID="sNumber"><Data ss:Type="Number">${index + 1}</Data></Cell>
    <Cell ss:StyleID="sNormal"><Data ss:Type="String">${cod}</Data></Cell>`;
    
     if (!safeConfig.editableFields?.some(f => f.key === safeConfig.descKey)) {
        const desc = (item[safeConfig.descKey] || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        rowHtml += `\n    <Cell ss:StyleID="sDesc"><Data ss:Type="String">${desc}</Data></Cell>`;
     }
     
     safeConfig.editableFields.forEach(f => {
         const val = item[f.key];
         if (f.type === 'text' || f.key === safeConfig.descKey) {
            const strVal = (val || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            rowHtml += `\n    <Cell ss:StyleID="sDesc"><Data ss:Type="String">${strVal}</Data></Cell>`;
         } else {
            rowHtml += `\n    <Cell ss:StyleID="sNumber"><Data ss:Type="Number">${val || 0}</Data></Cell>`;
         }
     });
     
     rowHtml += `\n   </Row>`;
     return rowHtml;
   }).join('\n   ')}
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob(['\uFEFF' + xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Listado_${title}_${new Date().toISOString().slice(0, 10)}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-4">
      {/* Glass search */}
      <div
        className="rounded-2xl p-4"
        style={{
          background: 'rgba(255,255,255,0.72)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(255,255,255,0.65)',
          boxShadow: '0 4px 32px 0 rgba(80,100,200,0.08)',
        }}
      >
        <form onSubmit={handleSearch} className="flex gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <FiSearch className="text-slate-400" />
            </div>
            <input
              type="text"
              className="block w-full pl-11 pr-10 py-3 rounded-xl text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 transition-all font-medium"
              style={{
                background: 'rgba(255,255,255,0.8)',
                border: '1px solid rgba(148,163,255,0.35)',
                boxShadow: 'inset 0 1px 4px rgba(80,100,200,0.06)',
              }}
              placeholder={`Buscar en ${title}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center gap-1.5">
              {loading && (
                <div className="text-blue-500 pointer-events-none">
                  <Loader2 className="animate-spin" size={16} />
                </div>
              )}
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-200/60 transition-colors cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </form>
        {totalItems > 0 && (
          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              <span className="font-bold text-slate-700">{new Intl.NumberFormat('es-VE').format(totalItems)}</span>{' '}
              {search ? 'coincidencias' : `Total ${title}`}
            </p>
            <div className="flex items-center gap-2">
              {resourceType === 'equipments' && (
                <div className="flex items-center gap-1.5">
                  <FiFilter className="text-slate-400" size={13} />
                  <select
                    value={deprecFilter}
                    onChange={(e) => setDeprecFilter(e.target.value)}
                    className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm cursor-pointer hover:border-slate-300 transition-colors"
                  >
                    <option value="">Todas las depreciaciones</option>
                    <option value="equal_1">Depreciación = 1.0 (Alquiler / Tarifa diaria)</option>
                    <option value="less_1">Depreciación &lt; 1.0 (Equipo propio)</option>
                    <option value="minor_tools">Herramientas menores / manuales</option>
                    <option value="zero_price">Sin precio asignado ($0)</option>
                  </select>
                </div>
              )}
              {isSuperAdmin && (
                <>
                  <button
                    onClick={() => setShowBulkModal(true)}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer shadow-sm"
                    title={`Cargar o actualizar precios de ${title} masivamente desde archivo Excel`}
                  >
                    <FiUpload size={12} />
                    Cargar Precios Excel
                  </button>
                  <button
                    onClick={handleExportToExcel}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <FiDownload size={12} />
                    Exportar a Excel
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Glass table */}
      <div
        className="rounded-2xl flex-1 min-h-0 overflow-y-auto flex flex-col"
        style={{
          background: 'rgba(255,255,255,0.88)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,0.7)',
          boxShadow: '0 8px 40px 0 rgba(80,100,200,0.10)',
        }}
      >
        <div className="flex-1">
          <table className="min-w-full divide-y divide-gray-200 border-separate border-spacing-0">
            <thead className="sticky top-0 z-10" style={{ background: '#f8fafc' }}>
              <tr style={{ background: 'linear-gradient(90deg,rgba(37,99,235,0.06),rgba(99,102,241,0.03))' }}>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Código</th>
                {!safeConfig.editableFields?.some(f => f.key === safeConfig.descKey) && (
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Descripción</th>
                )}
                {safeConfig.editableFields?.map(f => (
                  <th key={f.key} className={`px-6 py-4 text-xs font-medium text-gray-500 uppercase tracking-wider ${f.type === 'text' || f.key === safeConfig.descKey ? 'text-left' : 'text-right'}`}>{f.label}</th>
                ))}
                {resourceType === 'equipments' && (
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Depreciación</th>
                )}
                {resourceType !== 'items' && (
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Uso en Partidas</th>
                )}
                {(selectedDatabase !== 'master' || adminMode) && (
                  <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan="100%" className="text-center py-8 text-gray-500">Cargando...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan="100%" className="text-center py-8 text-gray-500">No se encontraron resultados</td></tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item[safeConfig.idKey]}
                    className="group cursor-default transition-all duration-150"
                    style={{ borderLeft: '3px solid transparent' }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = 'rgba(239,246,255,0.6)';
                      e.currentTarget.style.borderLeftColor = '#2563eb';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderLeftColor = 'transparent';
                    }}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-blue-700 font-mono">
                      {adminMode ? (
                        <div>
                          <div>{item[safeConfig.idKey]}</div>
                          {item.ref_code && (
                            <div className="text-[10px] text-slate-400 font-normal">ref: {item.ref_code}</div>
                          )}
                        </div>
                      ) : (
                        <div>{item.ref_code || item[safeConfig.idKey]}</div>
                      )}
                    </td>
                    {!safeConfig.editableFields?.some(f => f.key === safeConfig.descKey) && (
                      <td className="px-6 py-4 text-xs text-slate-600 group-hover:text-slate-800">{item[safeConfig.descKey]}</td>
                    )}
                    
                    {safeConfig.editableFields?.map(f => (
                      <td key={f.key} className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${f.type === 'text' || f.key === safeConfig.descKey ? 'text-left min-w-[280px]' : 'text-right'}`}>
                        {editingId === item[safeConfig.idKey] ? (
                          f.type === 'text' || f.key === safeConfig.descKey ? (
                            <input
                              type="text"
                              className="w-full min-w-[200px] text-left border border-slate-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 px-2 py-1 text-xs text-slate-800"
                              value={editForm[f.key] || ''}
                              onChange={(e) => setEditForm({ ...editForm, [f.key]: e.target.value })}
                            />
                          ) : (
                            <DecimalInput
                              className="w-24 text-right border border-slate-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500 px-2 py-1"
                              value={editForm[f.key]}
                              onChange={(val) => setEditForm({ ...editForm, [f.key]: val })}
                            />
                          )
                        ) : (
                          <span className={f.type === 'text' || f.key === safeConfig.descKey ? 'text-slate-800 text-left whitespace-normal text-xs font-medium' : 'text-slate-900 text-xs font-semibold'}>
                            {f.type === 'text' || f.key === safeConfig.descKey ? (item[f.key] || '') : `$${(item[f.key] || 0).toFixed(2)}`}
                          </span>
                        )}
                      </td>
                    ))}
                    {resourceType === 'equipments' && (
                      <td className="px-6 py-4 whitespace-nowrap text-center text-xs">
                        {item.deprec_factor === 1.0 || item.deprec_factor >= 0.99 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200" title="Tarifa diaria directa (Alquiler)">
                            1.0 (Alquiler)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200" title="Tasa de desgaste diario (Equipo propio)">
                            {item.deprec_factor ? `${(item.deprec_factor * 100).toFixed(2)}% / día` : 'N/A'}
                          </span>
                        )}
                      </td>
                    )}
                    {resourceType !== 'items' && (
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        <button 
                          onClick={() => handleViewUses(item)}
                          className="px-3 py-1 bg-blue-50 text-blue-600 text-xs font-semibold rounded-full hover:bg-blue-100 transition-colors"
                        >
                          Ver Partidas
                        </button>
                      </td>
                    )}

                    {(selectedDatabase !== 'master' || adminMode) && (
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        {editingId === item[safeConfig.idKey] ? (
                          <div className="flex justify-end gap-2">
                            <button onClick={handleUpdate} className="text-green-600 hover:text-green-900 bg-green-50 p-2 rounded-full transition-colors" title="Guardar"><FiCheck size={16} /></button>
                            <button onClick={cancelEdit} className="text-gray-600 hover:text-gray-900 bg-gray-100 p-2 rounded-full transition-colors" title="Cancelar"><FiX size={16} /></button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <button onClick={() => startEdit(item)} className="text-blue-600 hover:text-blue-900 bg-blue-50 p-2 rounded-full transition-colors" title="Editar"><FiEdit2 size={16} /></button>
                            <button onClick={() => handleDelete(item[safeConfig.idKey])} className="text-red-600 hover:text-red-900 bg-red-50 p-2 rounded-full transition-colors" title="Eliminar"><FiTrash2 size={16} /></button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
            {hasMore && !loading && items.length > 0 && (
              <div className="flex justify-center py-4 pb-6 shrink-0">
                <button
                  onClick={handleLoadMore}
                  className="px-8 py-2.5 rounded-full text-sm font-semibold text-blue-700 transition-all duration-300 hover:shadow-[0_8px_20px_rgba(37,99,235,0.2)] hover:-translate-y-0.5 hover:bg-white"
                  style={{
                    background: 'rgba(255,255,255,0.8)',
                    border: '1.5px solid rgba(37,99,235,0.3)',
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  Cargar Más
                </button>
              </div>
            )}
          </div>

        {/* Modal de Uso en Partidas */}
        {usesModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl flex flex-col max-h-[85vh] overflow-hidden">
              <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg">Partidas que utilizan este recurso</h3>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {usesModal.item && (
                      <>
                        <span className="font-mono font-bold text-blue-600">
                          {adminMode ? usesModal.item[safeConfig.idKey] : (usesModal.item.ref_code || usesModal.item[safeConfig.idKey])}
                        </span>
                        {usesModal.item.ref_code && (
                          <span className="text-xs text-slate-400 font-normal ml-1">
                            ({adminMode ? `ref: ${usesModal.item.ref_code}` : usesModal.item[safeConfig.idKey]})
                          </span>
                        )} — {usesModal.item[safeConfig.descKey]}
                      </>
                    )}
                  </p>
                </div>
                <button onClick={() => setUsesModal({ isOpen: false, item: null, apus: [], loading: false })} className="text-slate-400 hover:text-slate-600 p-2">
                  <FiX size={20} />
                </button>
              </div>
              
              <div className="p-4 flex-1 overflow-y-auto bg-white">
                {usesModal.loading ? (
                  <div className="text-center py-8 text-slate-500">Cargando partidas...</div>
                ) : usesModal.apus.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="bg-slate-50 text-slate-400 p-4 rounded-full inline-block mb-3">
                      <FiSearch size={24} />
                    </div>
                    <p className="text-slate-600 font-medium">Este recurso no está siendo utilizado</p>
                    <p className="text-sm text-slate-400">Puede ser eliminado sin afectar ninguna partida.</p>
                  </div>
                ) : (
                  <div>
                    <div className="mb-3 px-1 text-sm text-slate-600">
                      Se encontró en <strong>{usesModal.apus.length}</strong> partida{usesModal.apus.length !== 1 ? 's' : ''}:
                    </div>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="px-4 py-2.5 text-left font-semibold text-slate-600 whitespace-nowrap w-48">Cod. COVENIN</th>
                            <th className="px-4 py-2.5 text-left font-semibold text-slate-600">Descripción de la Partida</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {usesModal.apus.map(apu => {
                            const targetId = (selectedDatabase === 'personalizada' || selectedDatabase === 'compartidos' || apu.id) ? (apu.id || apu.CodPar) : apu.CodPar;
                            const apuUrl = `/catalogo/apu/${targetId}${selectedDatabase ? `?db=${selectedDatabase}` : ''}`;
                            return (
                              <tr key={apu.id || apu.CodPar} className="hover:bg-blue-50/50 transition-colors group">
                                <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                                  <a
                                    href={apuUrl}
                                    onClick={(e) => {
                                      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) {
                                        e.preventDefault();
                                        setUsesModal({ isOpen: false, item: null, apus: [], loading: false });
                                        navigate(apuUrl);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-800 hover:underline transition-colors cursor-pointer"
                                    title="Ver APU en APUViewer"
                                  >
                                    <span>{apu.CovPar || apu.CodPar}</span>
                                    <FiExternalLink size={13} className="opacity-60 group-hover:opacity-100 transition-opacity" />
                                  </a>
                                </td>
                                <td className="px-4 py-2.5 text-slate-700 leading-snug">{apu.Descri}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal de Carga Masiva de Precios Excel */}
        {showBulkModal && (
          <BulkPriceModal
            resourceType={resourceType}
            selectedDatabase={selectedDatabase || 'master'}
            title={title}
            onClose={() => setShowBulkModal(false)}
            onSuccess={() => {
              setShowBulkModal(false);
              fetchItems(search.trim(), 0, false);
            }}
          />
        )}
      </div>
  );
};

export default CatalogResourceTab;
