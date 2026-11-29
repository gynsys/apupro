import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiLayers, FiEdit2, FiTrash2, FiDownload, FiBookOpen } from 'react-icons/fi';
import toast from 'react-hot-toast';
import GlassCard from '../../../../components/shared/GlassCard';
import Cost360SearchBar from '../Cost360SearchBar';
import { useCost360Search } from '../../hooks/useCost360Search';
import costbaseService, { fetchItems } from '../../services/costbaseService';
import EditPartidaModal from '../modals/EditPartidaModal';
import PartidaMedicionModal from '../modals/PartidaMedicionModal';
import { AuthContext } from '../../../../context/AuthContext';

const generatePartidasExcel = (items) => {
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
 <Worksheet ss:Name="Partidas">
  <Table>
   <Column ss:Width="40"/>
   <Column ss:Width="100"/>
   <Column ss:Width="450"/>
   <Column ss:Width="60"/>
   <Row ss:Height="20">
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">N°</Data></Cell>
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">Código Covenin</Data></Cell>
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">Descripción</Data></Cell>
    <Cell ss:StyleID="sHeader"><Data ss:Type="String">Unidad</Data></Cell>
   </Row>
   ${items.map((item, index) => {
     const descri = (item.Descri || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
     const cov = (item.CovPar || item.CodPar || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
     const uni = (item.UniPar || item.Unidad || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
     return `<Row ss:Height="24">
    <Cell ss:StyleID="sNumber"><Data ss:Type="Number">${index + 1}</Data></Cell>
    <Cell ss:StyleID="sNormal"><Data ss:Type="String">${cov}</Data></Cell>
    <Cell ss:StyleID="sDesc"><Data ss:Type="String">${descri}</Data></Cell>
    <Cell ss:StyleID="sNormal"><Data ss:Type="String">${uni}</Data></Cell>
   </Row>`;
   }).join('\n')}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob(['\uFEFF' + xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Listado_Partidas_${new Date().toISOString().slice(0, 10)}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const PartidasTab = ({ onlyCoded, selectedDatabase = 'master' }) => {
  const navigate = useNavigate();
  const [editingItem, setEditingItem] = useState(null);
  const [documentacionItem, setDocumentacionItem] = useState(null);

  const { user } = useContext(AuthContext);
  const isSuperAdmin = user?.is_superadmin === true || user?.email === 'admin@arko360.net';

  const {
    searchQuery: search,
    setSearchQuery: setSearch,
    searchCovenin, setSearchCovenin,
    searchDesc, setSearchDesc,
    searchInsumos, setSearchInsumos,
    results: items,
    totalResults: totalItems,
    isSearching: loading,
    hasMore,
    loadMore: handleLoadMore,
    forceSearch: handleSearch,
  } = useCost360Search({
    databaseId: selectedDatabase || 'master',
    limit: 100,
    onlyCoded: onlyCoded,
    autoSearch: true,
  });

  const handleExportToCsv = async () => {
    if (totalItems === 0) {
      toast.error('No hay datos para exportar');
      return;
    }

    const toastId = toast.loading('Obteniendo partidas para exportar...');
    let exportItems = [];
    try {
      const response = await fetchItems(0, 50000, search, '', selectedDatabase, searchDesc, searchInsumos, searchCovenin, onlyCoded);
      exportItems = response.items || [];
    } catch (err) {
      toast.error('Error al obtener los datos completos', { id: toastId });
      return;
    }
    toast.success('Datos obtenidos, generando Excel...', { id: toastId });
    generatePartidasExcel(exportItems);
    toast.success('Listado exportado correctamente a Excel con formato');
  };

  const handleDelete = async (item) => {
    if (window.confirm("¿Estas seguro de eliminar esta partida maestra? Esto es irreversible y afectara a todos.")) {
      try {
        await costbaseService.deleteMasterItem(item.CodPar, selectedDatabase);
        toast.success("Partida eliminada");
        handleSearch();
      } catch (err) {
        toast.error("Error al eliminar partida");
      }
    }
  };

  return (
    <>
      <GlassCard className="rounded-2xl p-4 flex flex-col gap-3 relative">
        <Cost360SearchBar
          searchQuery={search}
          setSearchQuery={setSearch}
          searchCovenin={searchCovenin}
          setSearchCovenin={setSearchCovenin}
          searchDesc={searchDesc}
          setSearchDesc={setSearchDesc}
          searchInsumos={searchInsumos}
          setSearchInsumos={setSearchInsumos}
          isSearching={loading}
          onSearch={handleSearch}
        />

        {totalItems > 0 && (
          <div className="absolute -bottom-3 left-6 z-20 pointer-events-none">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-slate-900/90 text-white rounded-full text-xs font-semibold shadow-lg backdrop-blur border border-slate-700/60 pointer-events-auto select-none transition-all">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
              <span className="font-bold text-white">{new Intl.NumberFormat('es-VE').format(totalItems)}</span>
              <span className="text-slate-300 font-medium">
                {search ? (totalItems === 1 ? 'coincidencia' : 'coincidencias') : (totalItems === 1 ? 'Partida' : 'Partidas')}
              </span>
            </div>
          </div>
        )}

        {isSuperAdmin && totalItems > 0 && (
          <div className="absolute -bottom-3.5 right-6 z-20">
            <button
              onClick={handleExportToCsv}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-emerald-700 bg-white border border-emerald-300 rounded-full shadow-sm hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <FiDownload size={12} />
              Exportar a Excel
            </button>
          </div>
        )}
      </GlassCard>

      <GlassCard strength="strong" className="rounded-2xl overflow-y-auto flex-1 min-h-0 flex flex-col">
        <div className="flex-1">
          {items.length > 0 ? (
            <ul className="divide-y" style={{ borderColor: 'rgba(148,163,255,0.15)' }}>
              {items.map((item) => {
                const targetId = (selectedDatabase === 'personalizada' || selectedDatabase === 'compartidos' || item.id) ? (item.id || item.CodPar) : item.CodPar;
                return (
                <li
                  key={item.id || item.CodPar}
                  className="group transition-all duration-200 border-l-4 border-transparent hover:border-blue-600 hover:bg-blue-50/90 hover:shadow-md hover:translate-x-1"
                >
                  <div className="px-5 py-4 flex items-center justify-between gap-4">
                    <div
                      className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer"
                      onClick={() => navigate(`/catalogo/apu/${targetId}?from=admin-db&db=${selectedDatabase || 'master'}`, { state: { from: '/catalogo/admin-db' } })}
                    >
                      <div
                        className="mt-0.5 p-2 rounded-lg shrink-0 transition-colors duration-150"
                        style={{ background: 'rgba(219,234,254,0.8)', color: '#2563eb' }}
                      >
                        <FiLayers size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 font-mono mb-1">{item.CovPar || item.CodPar}</p>
                        <p className="text-sm text-slate-700 font-medium line-clamp-2 max-w-3xl lg:max-w-[1140px] group-hover:text-slate-900 transition-colors">{item.Descri}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span
                        className="text-xs font-semibold px-2.5 py-1 rounded-full"
                        style={{ background: 'rgba(241,245,249,0.9)', color: '#475569', border: '1px solid rgba(148,163,184,0.3)' }}
                      >
                        {item.UniPar}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); setDocumentacionItem(item); }}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded transition"
                          title="Medición y pago"
                          aria-label={`Ver medición y pago de ${item.CovPar || item.CodPar}`}
                        >
                          <FiBookOpen size={16} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setEditingItem(item); }}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-white rounded transition"
                          title="Editar Partida"
                        >
                          <FiEdit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(item); }}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white rounded transition"
                          title="Eliminar Partida"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          ) : !loading ? (
            <div className="py-20 text-center">
              <FiLayers size={32} className="mx-auto mb-3 text-slate-300" />
              <p className="text-slate-400 text-sm">No se encontraron partidas con ese criterio.</p>
            </div>
          ) : null}

          {loading && (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            </div>
          )}
        </div>

        {hasMore && !loading && items.length > 0 && (
          <div className="flex justify-center py-4 pb-8 shrink-0">
            <button
              onClick={handleLoadMore}
              className="px-8 py-2.5 rounded-full text-sm font-semibold text-blue-700 transition-all duration-300 hover:shadow-[0_8px_20px_rgba(37,99,235,0.2)] hover:-translate-y-0.5 hover:bg-white"
              style={{
                background: 'rgba(255,255,255,0.8)',
                border: '1.5px solid rgba(37,99,235,0.3)',
                backdropFilter: 'blur(8px)',
              }}
            >
              Cargar Mas Partidas
            </button>
          </div>
        )}
      </GlassCard>

      {editingItem && (
        <EditPartidaModal
          item={editingItem}
          selectedDatabase={selectedDatabase}
          onClose={() => setEditingItem(null)}
          onUpdated={handleSearch}
        />
      )}

      {documentacionItem && (
        <PartidaMedicionModal
          item={documentacionItem}
          onClose={() => setDocumentacionItem(null)}
        />
      )}
    </>
  );
};

export default PartidasTab;
