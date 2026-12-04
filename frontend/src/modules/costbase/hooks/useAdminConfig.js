import { useContext, useCallback } from 'react';
import toast from 'react-hot-toast';
import { SiteConfigContext } from '../../../App';
import { apiPut } from '../../../lib/apiHelper';

const updateAdminConfig = async (config) => {
  const response = await apiPut('/admin/config', config);
  if (!response.ok) throw new Error('Failed to update config');
  return response.json();
};

export const useAdminConfig = () => {
  const { config, setConfig } = useContext(SiteConfigContext);

  const updateConfigFields = useCallback(async (patch, successMessage) => {
    const newConfig = { ...config, ...patch };
    try {
      const result = await updateAdminConfig(newConfig);
      const updatedConfig = result.config || newConfig;
      setConfig(updatedConfig);
      if (window.ARKO_SITE_CONFIG) {
        window.ARKO_SITE_CONFIG = updatedConfig;
      }
      if (successMessage) {
        toast.success(successMessage);
      }
      return updatedConfig;
    } catch (err) {
      toast.error("Error al actualizar la configuracion publica");
      throw err;
    }
  }, [config, setConfig]);

  const toggleGlobalCoded = useCallback(async (isChecked) => {
    return updateConfigFields(
      { forceOnlyCodedMaster: isChecked },
      isChecked ? "Filtro publico ACTIVADO" : "Filtro publico DESACTIVADO (El publico vera basura)"
    );
  }, [updateConfigFields]);

  const toggleControlObraButton = useCallback(async (isVisible) => {
    return updateConfigFields(
      { showControlObraButton: Boolean(isVisible) },
      isVisible ? 'Botón "Control de Obra" VISIBLE' : 'Botón "Control de Obra" OCULTO'
    );
  }, [updateConfigFields]);

  const toggleCategory = useCallback(async (code, isVisible) => {
    const hiddenCategories = config?.hiddenCategories || [];
    let newHidden = [...hiddenCategories];

    if (isVisible) {
      newHidden = newHidden.filter(c => c !== code);
    } else {
      if (!newHidden.includes(code)) {
        newHidden.push(code);
      }
    }

    return updateConfigFields(
      { hiddenCategories: newHidden },
      `Categoria ${code} ${isVisible ? 'ACTIVADA' : 'OCULTADA'} en el Buscador Publico`
    );
  }, [config, updateConfigFields]);

  return {
    config,
    toggleGlobalCoded,
    toggleControlObraButton,
    toggleCategory,
  };
};
