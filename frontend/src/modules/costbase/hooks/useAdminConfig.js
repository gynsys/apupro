import { useContext, useCallback } from 'react';
import toast from 'react-hot-toast';
import { SiteConfigContext } from '../../../App';
import { apiPut } from '../../../lib/apiHelper';

const updateAdminConfig = async (config) => {
  const response = await apiPut('/arko/admin/config', config);
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const msg =
      response.status === 401 || response.status === 403
        ? 'Sesión expirada o sin permisos de administrador. Inicia sesión nuevamente.'
        : (errBody?.detail || `Failed to update config (${response.status})`);
    throw new Error(msg);
  }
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
      window.ARKO_SITE_CONFIG = updatedConfig;
      if (successMessage) {
        toast.success(successMessage);
      }
      return updatedConfig;
    } catch (err) {
      toast.error(err?.message || "Error al actualizar la configuracion publica");
      return null;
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

  const toggleBudgetReviewButton = useCallback(async (isVisible) => {
    return updateConfigFields(
      { showBudgetReviewButton: Boolean(isVisible) },
      isVisible
        ? 'Revisor de Presupuestos ACTIVADO al público'
        : 'Revisor de Presupuestos restringido a SUPER ADMIN'
    );
  }, [updateConfigFields]);

  const toggleComputosButton = useCallback(async (isVisible) => {
    return updateConfigFields(
      { showComputosButton: Boolean(isVisible) },
      isVisible
        ? 'Planilla de Cómputos ACTIVADA al público'
        : 'Planilla de Cómputos restringida a SUPER ADMIN'
    );
  }, [updateConfigFields]);

  const toggleAiBudgetBuilder = useCallback(async (isVisible) => {
    return updateConfigFields(
      { showAiBudgetBuilder: Boolean(isVisible) },
      isVisible
        ? 'Asistente IA de Presupuestos ACTIVADO al público'
        : 'Asistente IA de Presupuestos restringido a SUPER ADMIN'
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
    toggleBudgetReviewButton,
    toggleComputosButton,
    toggleAiBudgetBuilder,
    toggleCategory,
  };
};
