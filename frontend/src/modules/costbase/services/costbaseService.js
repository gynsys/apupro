import axios from 'axios';
import {
  isDeviceOfflineModeActive,
  saveOfflineCoveninCatalog,
  searchOfflineCoveninCatalog,
} from '../../offline';

// Get the base API URL from environment variables, fallback to generic
const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

const cost360ApiClient = axios.create({
  baseURL: `${API_URL}/cost360`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Include httpOnly cookies
});

const getOrCreateGuestId = () => {
  try {
    let gid = localStorage.getItem('costbase_guest_id');
    if (!gid) {
      gid = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('costbase_guest_id', gid);
    }
    return gid;
  } catch {
    return 'guest-anon';
  }
};

// Adjuntar token Bearer de localStorage si existe (soporte para ambos esquemas de auth)
cost360ApiClient.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  const token = localStorage.getItem('arko_admin_token') || localStorage.getItem('token') || localStorage.getItem('access_token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  config.headers['X-Guest-Id'] = getOrCreateGuestId();
  return config;
});

/**
 * Normaliza un código COVENIN eliminando puntos, comas, guiones y espacios.
 * Normaliza también códigos de Redes Aéreas (ej. RA 2559 o RA2559 -> 2559RA).
 * @param {string} code - Código a normalizar
 * @returns {string} Código normalizado
 */
export const normalizeCoveninCode = (code) => {
  if (!code || typeof code !== 'string') return '';
  let cleaned = code.trim().toUpperCase().replace(/[\.\,\-\s]+/g, '');
  const raMatch = cleaned.match(/^RA(\d+)$/);
  if (raMatch) {
    cleaned = `${raMatch[1]}RA`;
  }
  return cleaned;
};

export const getCatalogStats = async (databaseId = 'master') => {
  const response = await cost360ApiClient.get('/catalog-stats', {
    params: { database_id: databaseId || 'master' },
  });
  return response.data;
};

export const getComplementarySummary = async (targetDatabaseId) => {
  const response = await cost360ApiClient.get('/complementary-summary', {
    params: { target_database_id: targetDatabaseId },
  });
  return response.data;
};

export const syncComplementaryItems = async (payload) => {
  const response = await cost360ApiClient.post('/complementary-sync', payload);
  return response.data;
};

/**
 * Fetch a list of cost items (Partidas)
 * @param {number} skip - Offset for pagination
 * @param {number} limit - Limit of items to fetch
 * @param {string} search - Search keyword
 * @param {string} chapter - Chapter prefix filter (e.g., 'E', 'I')
 * @returns {Promise<Array>} List of items
 */
export const fetchItems = async (skip = 0, limit = 50, search = '', chapter = '', database_id = 'master', search_desc = true, search_insumos = false, covenin = '', only_coded = null) => {
  if (isDeviceOfflineModeActive() && typeof navigator !== 'undefined' && navigator.onLine === false) {
    const q = search || covenin || '';
    const localItems = await searchOfflineCoveninCatalog(q, limit);
    return { items: localItems, total: localItems.length, offline: true };
  }
  try {
    let final_only_coded = only_coded;
    if (final_only_coded === null && database_id === 'master') {
      final_only_coded = window.ARKO_SITE_CONFIG?.forceOnlyCodedMaster === true;
    }
    const hidden_categories = (final_only_coded === false) ? '' : (window.ARKO_SITE_CONFIG?.hiddenCategories?.join(',') || '');
    const params = { skip, limit, database_id, search_desc, search_insumos, only_coded: final_only_coded, hidden_categories };
    if (search) params.search = search;
    if (chapter) params.chapter = chapter;
    if (covenin) params.covenin = normalizeCoveninCode(covenin);
    
    const response = await cost360ApiClient.get('/items', { params });
    const data = response.data;
    if (isDeviceOfflineModeActive() && data?.items?.length > 0) {
      saveOfflineCoveninCatalog(data.items);
    }
    return data;
  } catch (error) {
    if (isDeviceOfflineModeActive()) {
      const q = search || covenin || '';
      const localItems = await searchOfflineCoveninCatalog(q, limit);
      if (localItems && localItems.length > 0) {
        return { items: localItems, total: localItems.length, offline: true };
      }
    }
    console.error("Error fetching cost items:", error);
    throw error;
  }
};

/**
 * Fetch detailed APU (Análisis de Precio Unitario) for a specific item
 * @param {string} itemCode - The unique code of the item (CodPar)
 * @returns {Promise<Object>} APU details including materials, labor, and equipment
 */
export const fetchApuDetails = async (itemCode, database_id = 'master') => {
  if (isDeviceOfflineModeActive() && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      item: { CodPar: itemCode },
      materiales: [],
      equipos: [],
      mano_obra: [],
      offline: true,
    };
  }
  try {
    const response = await cost360ApiClient.get(`/items/${itemCode}/apu`, {
      params: { database_id }
    });
    return response.data;
  } catch (error) {
    if (isDeviceOfflineModeActive()) {
      return {
        item: { CodPar: itemCode },
        materiales: [],
        equipos: [],
        mano_obra: [],
        offline: true,
      };
    }
    throw error;
  }
};

export const updateApuDetails = async (itemCode, apuData, database_id = 'master') => {
  const response = await cost360ApiClient.put(`/items/${itemCode}/apu`, apuData, {
    params: { database_id }
  });
  return response.data;
};

export const fetchCategoriesTree = async () => {
  if (isDeviceOfflineModeActive() && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return [];
  }
  try {
    const response = await cost360ApiClient.get('/categories_tree');
    return response.data;
  } catch (error) {
    if (isDeviceOfflineModeActive()) {
      return [];
    }
    throw error;
  }
};

export const generateAIApu = async (
  description,
  coveninPrefix = '',
  coveninContext = '',
  history = [],
  onlyPreprocess = false,
  bypassExactMatch = false,
  acceptExactMatchCode = null,
  unit = null,
  generationMode = 'rag',
  executionDays = null,
  useTypesafeJev = false,
  bypassOntology = false
) => {
  const payload = {
    description,
    covenin_prefix: coveninPrefix,
    covenin_context: coveninContext,
    history,
    only_preprocess: onlyPreprocess,
    bypass_exact_match: bypassExactMatch,
    accept_exact_match_code: acceptExactMatchCode,
    generation_mode: generationMode,
    use_typesafe_jev: useTypesafeJev,
    bypass_ontology: bypassOntology,
  };
  if (unit) {
    payload.unit = unit;
  }
  if (executionDays !== null && executionDays !== undefined) {
    payload.execution_days = parseFloat(executionDays);
  }
  const response = await cost360ApiClient.post('/generate-ai-apu', payload);
  return response.data;
};

export const smartSelect = async (description, coveninPrefix, coveninContext, answers = {}) => {
  const response = await cost360ApiClient.post('/smart-select', {
    description,
    covenin_prefix: coveninPrefix,
    covenin_context: coveninContext,
    answers,
  });
  return response.data;
};

export const generateAIApuFromBase = async (description, coveninPrefix, coveninContext, basePartidaCode, smartAnswers = {}) => {
  const response = await cost360ApiClient.post('/generate-ai-apu', {
    description,
    covenin_prefix: coveninPrefix,
    covenin_context: coveninContext,
    base_partida_code: basePartidaCode,
    smart_answers: smartAnswers,
    history: [],
  });
  return response.data;
};

export const saveCustomApu = async (payload) => {
  const response = await cost360ApiClient.post('/custom-apus', payload);
  return response.data;
};

export const updateMasterItem = async (itemCode, data, databaseId = 'master') => {
  const response = await cost360ApiClient.put(`/items/${encodeURIComponent(itemCode)}`, data, {
    params: { database_id: databaseId }
  });
  return response.data;
};

export const deleteMasterItem = async (itemCode, databaseId = 'master') => {
  const response = await cost360ApiClient.delete(`/items/${encodeURIComponent(itemCode)}`, {
    params: { database_id: databaseId }
  });
  return response.data;
};

export const deleteCustomApu = async (itemId) => {
  const response = await cost360ApiClient.delete(`/custom-apus/${itemId}`);
  return response.data;
};

export const exportApuExcelCustom = async (payload) => {
  const response = await cost360ApiClient.post('/apu/export-excel-custom', payload, {
    responseType: 'blob'
  });
  
  // Download the file
  const blob = response.data;
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  
  // Get filename from headers if possible, otherwise fallback
  let filename = `APU_${payload.item?.CodPar || payload.item?.cod_par || 'Export'}.xlsx`;
  const contentDisposition = response.headers['content-disposition'];
  if (contentDisposition && contentDisposition.includes('filename=')) {
    filename = contentDisposition.split('filename=')[1].replace(/"/g, '');
  }
  
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  
  return true;
};

export const getMasterItems = async (limit = 10000, search = '', database_id = 'master', covenin = '', only_coded = null) => {
  return await fetchItems(0, limit, search, '', database_id, true, false, covenin, only_coded);
};

export const getGlobalAiEngineMode = async () => {
  const response = await cost360ApiClient.get('/ai-engine-mode');
  return response.data;
};

export const getGuestAiQuota = async () => {
  const response = await cost360ApiClient.get('/guest-ai-quota');
  return response.data;
};

export const getAiApuStats = async () => {
  const response = await cost360ApiClient.get('/ai-apu-stats');
  return response.data;
};

export const setGlobalAiEngineMode = async (generationMode) => {
  const response = await cost360ApiClient.put('/ai-engine-mode', {
    generation_mode: generationMode,
  });
  return response.data;
};

const costbaseService = {
  fetchItems,
  fetchApuDetails,
  updateApuDetails,
  fetchCategoriesTree,
  generateAIApu,
  generateAIApuFromBase,
  smartSelect,
  saveCustomApu,
  deleteCustomApu,
  updateMasterItem,
  deleteMasterItem,
  exportApuExcelCustom,
  getMasterItems,
  getGlobalAiEngineMode,
  setGlobalAiEngineMode
};

export const cost360Service = costbaseService;
export default costbaseService;
