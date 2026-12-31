import React, { useState, useEffect, useContext, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import BudgetHomePage from './pages/admin/BudgetHomePage.jsx';
import BudgetWorksheetPage from './pages/admin/BudgetWorksheetPage.jsx';
import BudgetAPUEditorPage from './pages/admin/BudgetAPUEditorPage.jsx';
import ControlObraPage from './modules/control_obra/pages/ControlObraPage.jsx';
import CalculadoraFCASPage from './pages/tools/CalculadoraFCASPage.jsx';
import CostbaseDashboard from './modules/costbase/pages/CostbaseDashboard.jsx';
import APUViewer from './modules/costbase/pages/APUViewer.jsx';
import AIApuGeneratorPage from './modules/costbase/pages/AIApuGeneratorPage.jsx';
import DatabaseManagementPage from './modules/costbase/pages/DatabaseManagementPage.jsx';
import { BudgetReviewPage } from './modules/budget_review/index.js';
import AppLayout from './components/layout/AppLayout.jsx';
import { API_URL } from './services/api';
import { Toaster } from 'react-hot-toast';
import { DatabaseProvider } from './contexts/DatabaseContext.jsx';
import { UserCostosProvider } from './context/UserCostosContext.jsx';
import FloatingWhatsAppButton from './components/FloatingWhatsAppButton.jsx';

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const StudioReelPage = lazy(() => import('./pages/StudioReelPage.jsx'));
const SharedBudgetPage = lazy(() => import('./pages/admin/SharedBudgetPage.jsx'));
const SharedPartidaPage = lazy(() => import('./pages/admin/SharedPartidaPage.jsx'));
const SharedComputosPage = lazy(() => import('./pages/admin/SharedComputosPage.jsx'));
const AdminDatabasePage = lazy(() => import('./modules/costbase/pages/AdminDatabasePage.jsx'));
const MarketAdminPage = lazy(() => import('./modules/market/pages/MarketAdminPage.jsx'));

export const SiteConfigContext = React.createContext(null);

function BudgetReviewGuard() {
  const { user } = useContext(AuthContext) || {};
  const { config } = useContext(SiteConfigContext) || {};
  const isSuperAdmin =
    user?.is_superadmin === true ||
    user?.email === 'admin@arko360.net' ||
    user?.role === 'superadmin' ||
    user?.is_admin === true;

  if (isSuperAdmin || config?.showBudgetReviewButton === true) {
    return <BudgetReviewPage />;
  }
  return <Navigate to="/budgets" replace />;
}

function App() {
  const [config, setConfig] = useState({
    branding: {
      primaryColor: '#0a4275'
    }
  });

  // Cargar configuración del sitio al montar
  useEffect(() => {
    fetchSiteConfig();
  }, []);

  const fetchSiteConfig = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }
    try {
      const response = await fetch(`${API_URL}/arko/config`);
      if (response.ok) {
        const siteConfig = await response.json();
        setConfig(siteConfig);
        window.ARKO_SITE_CONFIG = siteConfig; // Expose to non-React services
        // Aplicar el color primario a las variables CSS
        if (siteConfig.branding?.primaryColor) {
          applyThemeColor(siteConfig.branding.primaryColor);
        }
      }
    } catch (error) {
      console.error('Error fetching site config:', error);
    }
  };

  const applyThemeColor = (color) => {
    // Aplicar el color a las variables CSS globales
    document.documentElement.style.setProperty('--primary-color', color);
    // Calcular variantes del color
    document.documentElement.style.setProperty('--primary-color-light', adjustColorOpacity(color, 0.1));
    document.documentElement.style.setProperty('--primary-color-dark', adjustColorOpacity(color, 0.2));
  };

  const adjustColorOpacity = (hex, opacity) => {
    // Convertir hex a rgb y aplicar opacidad
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };

  return (
    <AuthProvider>
      <Toaster position="top-center" containerStyle={{ zIndex: 999999 }} />
      <DatabaseProvider>
        <UserCostosProvider>
          <SiteConfigContext.Provider value={{ config, setConfig, fetchSiteConfig }}>
            <BrowserRouter
              basename={
                window.location.pathname.startsWith('/app')
                  ? '/app'
                  : window.location.pathname.startsWith('/admin-assets')
                  ? '/admin-assets'
                  : ''
              }
            >
              <Suspense
                fallback={
                  <div className="min-h-screen flex items-center justify-center bg-slate-50">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/studio/instagram-ia-apu" element={<StudioReelPage />} />
                  {/* Redirección retrocompatible de rutas admin obsoletas */}
                  <Route path="/admin/*" element={<Navigate to="/budgets" replace />} />

                  {/* FCAS Calculator Route */}
                  <Route
                    path="/fcas"
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<CalculadoraFCASPage />} />
                  </Route>

                  {/* RUTAS PRINCIPALES DE CATÁLOGO MAESTRO DE PARTIDAS Y APUs */}
                  <Route
                    path="/catalogo"
                    element={
                      <ProtectedRoute allowGuest>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<CostbaseDashboard />} />
                    <Route path="apu/:id" element={<APUViewer />} />
                    <Route
                      path="ai-generator"
                      element={
                        <ProtectedRoute allowGuest>
                          <AIApuGeneratorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="databases"
                      element={
                        <ProtectedRoute>
                          <DatabaseManagementPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="admin-db"
                      element={
                        <ProtectedRoute>
                          <AdminDatabasePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="market-admin"
                      element={
                        <ProtectedRoute>
                          <MarketAdminPage />
                        </ProtectedRoute>
                      }
                    />
                  </Route>

                  {/* ALIAS RETROCOMPATIBLES /costbase -> /catalogo */}
                  <Route path="/costbase" element={<Navigate to="/catalogo" replace />} />
                  <Route path="/costbase/databases" element={<Navigate to="/catalogo/databases" replace />} />
                  <Route path="/costbase/ai-generator" element={<Navigate to="/catalogo/ai-generator" replace />} />
                  <Route path="/costbase/admin-db" element={<Navigate to="/catalogo/admin-db" replace />} />
                  <Route path="/costbase/market-admin" element={<Navigate to="/catalogo/market-admin" replace />} />
                  <Route
                    path="/costbase/apu/:id"
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<APUViewer />} />
                  </Route>

                  {/* ALIAS RETROCOMPATIBLES /cost360 -> /catalogo */}
                  <Route path="/cost360" element={<Navigate to="/catalogo" replace />} />
                  <Route path="/cost360/databases" element={<Navigate to="/catalogo/databases" replace />} />
                  <Route path="/cost360/ai-generator" element={<Navigate to="/catalogo/ai-generator" replace />} />
                  <Route path="/cost360/admin-db" element={<Navigate to="/catalogo/admin-db" replace />} />
                  <Route path="/cost360/market-admin" element={<Navigate to="/catalogo/market-admin" replace />} />
                  <Route
                    path="/cost360/apu/:id"
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<APUViewer />} />
                  </Route>

                  {/* RUTA DE VISTA PREVIA COMPARTIDA (Accesible con y sin sesión) */}
                  <Route path="/budgets/shared/partida/:token" element={<SharedPartidaPage />} />
                  <Route path="/budgets/shared/:token" element={<SharedBudgetPage />} />
                  <Route path="/computos/shared/:token" element={<SharedComputosPage />} />

                  {/* RUTAS DE PRESUPUESTOS (APP - Accesible en modo Free invitado) */}
                  <Route
                    path="/budgets"
                    element={
                      <ProtectedRoute allowGuest>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<BudgetHomePage />} />
                    <Route path=":id" element={<BudgetWorksheetPage />} />
                    <Route path=":id/control-obra" element={<ControlObraPage />} />
                    <Route path=":id/item/:itemId" element={<BudgetAPUEditorPage />} />
                  </Route>

                  {/* RUTA DE REVISIÓN Y AUDITORÍA DE PRESUPUESTOS */}
                  <Route
                    path="/budget-review"
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<BudgetReviewGuard />} />
                  </Route>

                  {/* Rutas retrocompatibles usando el slug */}
                  <Route path="/:slug" element={<Navigate to="/budgets" replace />} />
                  <Route path="/:slug/admin/*" element={<Navigate to="/budgets" replace />} />

                  <Route
                    path="/:slug/costbase"
                    element={
                      <ProtectedRoute>
                        <CostbaseDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/:slug/costbase/apu/:id"
                    element={
                      <ProtectedRoute>
                        <APUViewer />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/:slug/costbase/ai-generator"
                    element={
                      <ProtectedRoute allowGuest>
                        <AIApuGeneratorPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/:slug/cost360"
                    element={
                      <ProtectedRoute>
                        <CostbaseDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/:slug/cost360/apu/:id"
                    element={
                      <ProtectedRoute>
                        <APUViewer />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/:slug/cost360/ai-generator"
                    element={
                      <ProtectedRoute allowGuest>
                        <AIApuGeneratorPage />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </Suspense>
              <FloatingWhatsAppButton />
            </BrowserRouter>
          </SiteConfigContext.Provider>
        </UserCostosProvider>
      </DatabaseProvider>
    </AuthProvider>
  );
}

export default App;
