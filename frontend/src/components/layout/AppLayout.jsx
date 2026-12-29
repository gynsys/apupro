import React, { useState, useContext, useRef } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Layout, LogOut, Menu, X, Home, Settings,
  FileText, Database, Server, Cpu, ChevronRight, ChevronUp, ChevronDown, Copy, Calculator, ShieldAlert,
  LogIn, UserPlus
} from 'lucide-react';
import { FaTools, FaFileUpload } from 'react-icons/fa';
import { AuthContext } from '../../context/AuthContext';
import { SiteConfigContext } from '../../App';
import LoginModal from '../landing/LoginModal';
import RegisterModal from '../landing/RegisterModal';
import SubscriptionRequestModal from '../SubscriptionRequestModal';
import ReportPaymentModal from '../ReportPaymentModal';
import BudgetFileImportModal from '../modals/BudgetFileImportModal';
import BudgetFromComputosModal from '../modals/BudgetFromComputosModal';
import AccountSettingsModal from '../modals/AccountSettingsModal';
import BudgetImportChoiceModal from '../modals/BudgetImportChoiceModal';
import { Crown, Receipt, HelpCircle, ClipboardList } from 'lucide-react';
import NotificationBell from './NotificationBell';
import HelpDrawer from '../help/HelpDrawer';
import { OfflineStatusBanner } from '../../modules/offline';

const NAV_ITEMS = [
  { name: 'Presupuestos', href: '/budgets',           Icon: FileText, free: true },
  { name: 'Revisor de Presupuestos', href: '/budget-review', Icon: ShieldAlert },
  { name: 'Visor Bases de Datos', href: '/catalogo',   altHrefs: ['/costbase', '/cost360'], Icon: Database, exact: true, free: true },
  { name: 'Gestion Bases de Datos', href: '/catalogo/databases', altHrefs: ['/costbase/databases', '/cost360/databases'], Icon: Server   },
  { name: 'Crear APU nuevo', href: '/catalogo/ai-generator?mode=manual', altHrefs: ['/costbase/ai-generator?mode=manual', '/cost360/ai-generator?mode=manual', '/cost360/ai-generator'], Icon: FileText },
  { name: 'Crear APU desde existente', href: '/catalogo/ai-generator?mode=import', altHrefs: ['/costbase/ai-generator?mode=import', '/cost360/ai-generator?mode=import'], Icon: Copy },
  { name: 'Crear APU con IA', href: '/catalogo/ai-generator?mode=ia', altHrefs: ['/costbase/ai-generator?mode=ia', '/cost360/ai-generator?mode=ia'], Icon: Cpu }
];

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, logout, checkAuth, authModalMode, openAuthModal, closeAuthModal } = useContext(AuthContext);
  const siteConfig = useContext(SiteConfigContext)?.config || window.ARKO_SITE_CONFIG || {};
  const isSuperAdmin =
    user?.is_superadmin === true ||
    user?.email === 'admin@arko360.net' ||
    user?.role === 'superadmin' ||
    user?.is_admin === true;
  const canSeeBudgetReview = isSuperAdmin || siteConfig?.showBudgetReviewButton === true;
  const canSeeComputos = isSuperAdmin || siteConfig?.showComputosButton === true;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileBottomNavOpen, setMobileBottomNavOpen] = useState(false);
  const isCostbaseViewer =
    (location.pathname === '/catalogo' ||
      location.pathname === '/costbase' ||
      location.pathname === '/cost360') &&
    !location.pathname.includes('ai-generator');
  const isApuViewer = location.pathname.includes('/apu/');
  const useMobileBottomAccordion = isCostbaseViewer || isApuViewer;
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showHelpDrawer, setShowHelpDrawer] = useState(false);
  const [showImportChoiceModal, setShowImportChoiceModal] = useState(false);
  const [showBudgetImportModal, setShowBudgetImportModal] = useState(false);
  const [showBudgetComputosModal, setShowBudgetComputosModal] = useState(false);
  const [budgetImportFile, setBudgetImportFile] = useState(null);
  const [budgetImportMode, setBudgetImportMode] = useState('budget');

  const handleLogout = () => { logout(); navigate('/'); };

  const handleImportChoice = (selectedFile, mode) => {
    setShowImportChoiceModal(false);
    setBudgetImportMode(mode || 'budget');
    setBudgetImportFile(selectedFile);
    setShowBudgetImportModal(true);
  };

  const budgetFileInputRef = useRef(null);

  const handleBudgetFileSelected = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBudgetImportMode('budget');
    setBudgetImportFile(file);
    setShowBudgetImportModal(true);
  };

  const isActive = (item) => {
    if (item.exact) {
      return location.pathname === item.href || item.altHrefs?.includes(location.pathname);
    }
    return location.pathname.startsWith(item.href) || item.altHrefs?.some(alt => location.pathname.startsWith(alt.split('?')[0]));
  };

  // Extend NAV_ITEMS conditionally based on admin status
  const getNavItems = () => {
    let items = NAV_ITEMS.filter((item) => item.href !== '/budget-review' || canSeeBudgetReview);
    if (user?.email === 'admin@arko360.net') {
      items.push({ name: 'Mantenimiento BD', href: '/catalogo/admin-db', altHrefs: ['/costbase/admin-db', '/cost360/admin-db'], Icon: FaTools });
    }
    return items;
  };

  /* ── Sidebar nav list ───────────────────────────────────────── */
  const SidebarContent = ({ isMobile = false }) => (
    <nav className={`flex flex-col h-full py-4 ${isMobile ? 'items-start px-3' : 'items-center'} w-full`}>
      {/* Mobile logo header inside drawer */}
      {isMobile && (
        <div className="flex items-center gap-2.5 px-3 mb-5 w-full">
          <img src={`${import.meta.env.BASE_URL}kosto-logo.png`} alt="Kostos360" className="w-8 h-8 object-contain" />
          <span className="font-extrabold text-lg text-slate-800 tracking-tight">Kostos360</span>
        </div>
      )}

      <div className={`space-y-2 flex-1 pb-4 w-full flex flex-col ${isMobile ? 'items-stretch' : 'items-center'}`}>
        {getNavItems().map(({ name, href, Icon, exact, altHrefs, free: isFree }) => {
          const currentUrl = location.pathname + location.search;
          let active = false;
          if (href.includes('?')) {
            active = currentUrl === href || (altHrefs && altHrefs.includes(currentUrl));
          } else if (exact) {
            active = location.pathname === href || (altHrefs && altHrefs.includes(location.pathname));
          } else {
            active = location.pathname.startsWith(href) || (altHrefs && altHrefs.some(alt => location.pathname.startsWith(alt)));
          }

          return (
            <div key={href} className="group relative w-full">
              <Link
                to={href}
                onClick={(e) => {
                  setSidebarOpen(false);
                  if (!isAuthenticated && !isFree) {
                    e.preventDefault();
                    openAuthModal('login');
                    return;
                  }
                  e.preventDefault();
                  navigate(href);
                }}
                className={`flex items-center ${
                  isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
                } rounded-xl transition-all duration-200 ${
                  active ? 'bg-blue-50 text-blue-700 font-semibold shadow-xs' : 'text-slate-600 hover:bg-[#FEF3C7] hover:text-slate-900'
                } min-h-[44px] touch-target`}
              >
                {typeof Icon === 'function' ? (
                  <Icon
                    size={22}
                    className={active ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'}
                  />
                ) : (
                  <Icon
                    className={`${active ? 'text-blue-600' : 'text-slate-400'} w-5 h-5 shrink-0`}
                  />
                )}
                {isMobile && (
                  <span className="text-sm font-medium tracking-tight truncate">{name}</span>
                )}
              </Link>
              
              {!isMobile && (
                <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
                  {name}
                  <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
                </div>
              )}
            </div>
          );
        })}

        {/* Botón Importar Presupuesto desde Archivo */}
        <div className="group relative w-full">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              if (!isAuthenticated) {
                openAuthModal('register');
                return;
              }
              setShowImportChoiceModal(true);
            }}
            aria-label="Importar Presupuesto desde Archivo"
            className={`flex items-center ${
              isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
            } rounded-xl transition-all duration-200 text-slate-600 hover:bg-[#FEF3C7] hover:text-slate-900 w-full min-h-[44px] touch-target cursor-pointer`}
          >
            <FaFileUpload size={22} className="text-slate-400 shrink-0" />
            {isMobile && (
              <span className="text-sm font-medium tracking-tight truncate">Importar Presupuesto</span>
            )}
          </button>
          {!isMobile && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
              Importar Presupuesto
              <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
            </div>
          )}
        </div>

        {/* Botón Planilla de Cómputos */}
        {canSeeComputos && (
        <div className="group relative w-full">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              if (!isAuthenticated) {
                openAuthModal('register');
                return;
              }
              setShowBudgetComputosModal(true);
            }}
            aria-label="Planilla de Cómputos"
            className={`flex items-center ${
              isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
            } rounded-xl transition-all duration-200 text-slate-600 hover:bg-[#FEF3C7] hover:text-amber-900 w-full min-h-[44px] touch-target cursor-pointer`}
          >
            <ClipboardList size={22} className="text-amber-500 shrink-0" />
            {isMobile && (
              <span className="text-sm font-medium tracking-tight truncate">Planilla de Cómputos</span>
            )}
          </button>
          {!isMobile && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
              Planilla de Cómputos
              <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
            </div>
          )}
        </div>
        )}

        {/* Botón Calculadora FCAS */}
        <div className="group relative w-full">
          <Link
            to="/fcas"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center ${
              isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
            } rounded-xl transition-all duration-200 ${
              location.pathname.startsWith('/fcas') ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-[#FEF3C7] hover:text-slate-900'
            } min-h-[44px] touch-target`}
          >
            <Calculator size={22} className={location.pathname.startsWith('/fcas') ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'} />
            {isMobile && (
              <span className="text-sm font-medium tracking-tight truncate">Cálculo FCAS</span>
            )}
          </Link>
          {!isMobile && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
              Cálculo FCAS
              <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
            </div>
          )}
        </div>

        {/* Separator to push the next item to bottom */}
        <div className="flex-1 min-h-[12px]"></div>

        {/* Botón Mi Plan / Premium */}
        <div className="group relative w-full mt-auto pb-1">
          <button
            onClick={() => {
              setSidebarOpen(false);
              setShowSubscriptionModal(true);
            }}
            className={`flex items-center ${
              isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
            } rounded-xl transition-all duration-200 text-slate-600 hover:bg-[#FEF3C7] hover:text-amber-600 w-full min-h-[44px] touch-target cursor-pointer`}
          >
            <Crown size={22} className="text-amber-500 shrink-0" />
            {isMobile && (
              <span className="text-sm font-medium tracking-tight truncate">Planes y Beneficios</span>
            )}
          </button>
          {!isMobile && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
              Planes y Beneficios
              <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
            </div>
          )}
        </div>

        {/* Botón Reportar Pago */}
        <div className="group relative w-full pb-1">
          <button
            onClick={() => {
              setSidebarOpen(false);
              setShowPaymentModal(true);
            }}
            className={`flex items-center ${
              isMobile ? 'justify-start px-3.5 py-2.5 gap-3' : 'justify-center p-3'
            } rounded-xl transition-all duration-200 text-slate-600 hover:bg-green-50 hover:text-green-600 w-full min-h-[44px] touch-target cursor-pointer`}
          >
            <Receipt size={22} className="text-emerald-500 shrink-0" />
            {isMobile && (
              <span className="text-sm font-medium tracking-tight truncate">Reportar Pago</span>
            )}
          </button>
          {!isMobile && (
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-3 py-2 bg-white text-slate-500 border border-slate-200 text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[9999]">
              Reportar Pago
              <div className="absolute top-1/2 -translate-y-1/2 right-full border-4 border-transparent border-r-white"></div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );

  return (
    /* ── Root: gradient mesh background ──────────────────────── */
    <div
      className="h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col print:block print:overflow-visible print:h-auto animate-fade-in"
      style={{
        background: 'linear-gradient(135deg, #f0f4ff 0%, #e8f0fe 40%, #f5f3ff 100%)',
      }}
    >
      {/* ── ZONE 2: TOP HEADER — glass bar ────────────────────── */}
      <header
        className={`print:hidden min-h-[3.5rem] pt-safe sticky top-0 z-50 ${isCostbaseViewer ? 'hidden md:flex' : 'flex'} items-center px-3 sm:px-4 gap-2 sm:gap-3`}
        style={{
          background: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(255,255,255,0.6)',
          boxShadow: '0 1px 24px 0 rgba(80,100,200,0.07)',
        }}
      >
        {/* Logo / Brand */}
        <button
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => navigate('/budgets')}
        >
          <img src={`${import.meta.env.BASE_URL}kosto-logo.png`} alt="Kostos360" className="w-8 h-8 object-contain" />
          <span className="text-base sm:text-lg font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-blue-700 block">
            Kostos360
          </span>
        </button>

        <div className="flex-1 min-w-0" />
        <div id="header-actions-portal" className="flex items-center" />
        {isAuthenticated && <OfflineStatusBanner user={user} />}

        {/* Right controls */}
        {isAuthenticated ? (
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Solo en desktop: Ayuda, Home y Logout visible */}
            <button
              onClick={() => setShowHelpDrawer(true)}
              className="hidden md:flex p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50/70 transition-colors cursor-pointer min-w-[38px] min-h-[38px] items-center justify-center"
              title="Centro de Ayuda"
            >
              <HelpCircle size={19} />
            </button>
            <NotificationBell />
            <button
              onClick={() => navigate('/budgets')}
              className="hidden md:flex p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50/70 transition-colors min-w-[38px] min-h-[38px] items-center justify-center cursor-pointer"
              title="Inicio"
            >
              <Home size={19} />
            </button>
            <button
              onClick={() => setShowAccountModal(true)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-white/80 transition-colors cursor-pointer min-w-[38px] min-h-[38px] flex items-center justify-center"
              title="Configuración de la Cuenta"
            >
              <Settings size={19} />
            </button>
            <button
              onClick={handleLogout}
              className="hidden md:flex p-2 rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-50/70 transition-colors cursor-pointer min-w-[38px] min-h-[38px] items-center justify-center"
              title="Cerrar Sesión"
            >
              <LogOut size={19} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              aria-label="Iniciar sesión"
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <LogIn size={18} className="sm:hidden" />
              <span className="hidden sm:inline">Iniciar sesión</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              aria-label="Crear cuenta gratis"
              className="p-2 sm:px-3.5 sm:py-1.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
            >
              <UserPlus size={18} className="sm:hidden" />
              <span className="hidden sm:inline">Crear cuenta gratis</span>
            </button>
          </div>
        )}
      </header>

      {/* ── BODY ──────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden print:h-auto print:block print:overflow-visible">

        {/* ── ZONE 1: SIDEBAR — glass panel (lg+) ────────────── */}
        <aside
          className="print:hidden hidden lg:flex lg:flex-col w-[80px] shrink-0 sticky top-14 h-[calc(100dvh-3.5rem)] z-40"
          style={{
            background: 'rgba(255,255,255,0.65)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderRight: '1px solid rgba(255,255,255,0.7)',
            boxShadow: '1px 0 20px 0 rgba(80,100,200,0.06)',
          }}
        >
          <SidebarContent isMobile={false} />
        </aside>

        {/* ── SIDEBAR Mobile Overlay ─────────────────────────── */}
        {sidebarOpen && (
          <>
            <div
              className="print:hidden fixed inset-0 z-40 lg:hidden"
              style={{ background: 'rgba(30,40,80,0.35)', backdropFilter: 'blur(4px)' }}
              onClick={() => setSidebarOpen(false)}
            />
            <div
              className="print:hidden fixed top-0 left-0 h-full max-h-[100dvh] w-[85vw] max-w-xs z-50 flex flex-col lg:hidden shadow-2xl pt-safe pb-safe"
              style={{
                background: 'rgba(255,255,255,0.92)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderRight: '1px solid rgba(255,255,255,0.7)',
              }}
            >
              <div className="flex items-center justify-between h-14 px-4 border-b border-slate-200/60">
                <span className="text-sm font-bold text-slate-700">Navegación</span>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 touch-target flex items-center justify-center cursor-pointer"
                  aria-label="Cerrar menú"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarContent isMobile={true} />
              </div>
              {/* Pie del menú móvil con opciones rápidas */}
              <div className="p-3 border-t border-slate-200/70 bg-slate-50/80 flex flex-col gap-2 shrink-0">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setSidebarOpen(false);
                      setShowHelpDrawer(true);
                    }}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <HelpCircle size={15} className="text-blue-600" />
                    Ayuda
                  </button>
                  <button
                    onClick={() => {
                      setSidebarOpen(false);
                      setShowAccountModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Settings size={15} className="text-slate-600" />
                    Ajustes
                  </button>
                </div>
                {isAuthenticated && (
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-100"
                  >
                    <LogOut size={15} />
                    Cerrar Sesión
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* ── MAIN CONTENT ──────────────────────────────────── */}
        <main className={`flex-1 overflow-y-auto print:h-auto print:block print:overflow-visible min-w-0 relative ${useMobileBottomAccordion ? 'pb-7 md:pb-16 lg:pb-0' : 'pb-16 lg:pb-0'}`}>
          <Outlet />
        </main>

      </div>

      {/* ── MOBILE BOTTOM NAVIGATION BAR (lg:hidden) ────────── */}
      <nav
        aria-label="Navegación móvil inferior"
        className="print:hidden lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-safe transition-transform duration-200"
      >
        {useMobileBottomAccordion && (
          <button
            type="button"
            onClick={() => setMobileBottomNavOpen((prev) => !prev)}
            aria-expanded={mobileBottomNavOpen}
            className="md:hidden w-full h-7 px-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-colors cursor-pointer"
          >
            {mobileBottomNavOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            <span>{mobileBottomNavOpen ? 'Ocultar menú' : 'Menú'}</span>
          </button>
        )}
        <div className={`grid grid-cols-5 h-14 items-center px-1 ${useMobileBottomAccordion && !mobileBottomNavOpen ? 'hidden md:grid' : ''}`}>
          {/* 1. Presupuestos */}
          <Link
            to="/budgets"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] touch-target rounded-lg transition-colors ${
              location.pathname.startsWith('/budgets') && !location.pathname.includes('/costbase')
                ? 'text-blue-600 font-bold'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <FileText size={20} className={location.pathname.startsWith('/budgets') && !location.pathname.includes('/costbase') ? 'stroke-[2.4]' : 'stroke-[1.8]'} />
            <span className="text-[10px] leading-tight truncate">Presupuestos</span>
          </Link>

          {/* 2. Bases de Datos */}
          <Link
            to="/catalogo"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] touch-target rounded-lg transition-colors ${
              (location.pathname === '/catalogo' || location.pathname === '/catalogo/databases' || location.pathname === '/costbase' || location.pathname === '/costbase/databases' || location.pathname.startsWith('/cost360')) && !location.pathname.includes('ai-generator')
                ? 'text-blue-600 font-bold'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <Database size={20} className={(location.pathname === '/catalogo' || location.pathname === '/catalogo/databases' || location.pathname === '/costbase' || location.pathname === '/costbase/databases' || location.pathname.startsWith('/cost360')) && !location.pathname.includes('ai-generator') ? 'stroke-[2.4]' : 'stroke-[1.8]'} />
            <span className="text-[10px] leading-tight truncate">Bases</span>
          </Link>

          {/* 3. Crear APU con IA */}
          <Link
            to="/catalogo/ai-generator?mode=ia"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] touch-target rounded-lg transition-colors ${
              location.pathname.includes('ai-generator')
                ? 'text-indigo-600 font-bold'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <div className={`p-1 rounded-full ${location.pathname.includes('ai-generator') ? 'bg-indigo-100 text-indigo-600' : 'text-slate-500'}`}>
              <Cpu size={19} className={location.pathname.includes('ai-generator') ? 'stroke-[2.4]' : 'stroke-[1.8]'} />
            </div>
            <span className="text-[10px] leading-tight truncate">Crear APU</span>
          </Link>

          {/* 4. Importar Presupuesto */}
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                openAuthModal('register');
                return;
              }
              setShowImportChoiceModal(true);
            }}
            aria-label="Importar Presupuesto desde Archivo"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] touch-target rounded-lg transition-colors cursor-pointer ${
              showImportChoiceModal || showBudgetImportModal
                ? 'text-blue-600 font-bold'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <FaFileUpload size={19} />
            <span className="text-[10px] leading-tight truncate">Importar</span>
          </button>

          {/* 5. Menú Más */}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] touch-target rounded-lg transition-colors cursor-pointer ${
              sidebarOpen ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <Menu size={20} className={sidebarOpen ? 'stroke-[2.4]' : 'stroke-[1.8]'} />
            <span className="text-[10px] leading-tight truncate">Más</span>
          </button>
        </div>
      </nav>
      
      {/* Input oculto para Crear Presupuesto desde Archivo */}
      <input
        ref={budgetFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp"
        onChange={handleBudgetFileSelected}
        className="hidden"
      />

      {/* Modals Globales */}
      <BudgetImportChoiceModal
        isOpen={showImportChoiceModal}
        onClose={() => setShowImportChoiceModal(false)}
        onSelectMode={handleImportChoice}
      />

      <BudgetFileImportModal
        isOpen={showBudgetImportModal}
        file={budgetImportFile}
        initialMode={budgetImportMode}
        onClose={() => {
          setShowBudgetImportModal(false);
          setBudgetImportFile(null);
        }}
        onCreated={(budgetId) => {
          setShowBudgetImportModal(false);
          setBudgetImportFile(null);
          navigate(`/budgets/${budgetId}`);
        }}
        onShowPlans={() => setShowSubscriptionModal(true)}
      />

      <BudgetFromComputosModal
        isOpen={showBudgetComputosModal}
        onClose={() => setShowBudgetComputosModal(false)}
        onCreated={(result) => {
          setShowBudgetComputosModal(false);
          const targetId = result?.budget_id || result;
          if (targetId) {
            navigate(`/budgets/${targetId}`);
          }
        }}
      />

      <SubscriptionRequestModal 
        isOpen={showSubscriptionModal} 
        onClose={() => setShowSubscriptionModal(false)}
        limitType="manual"
      />

      <ReportPaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
      />

      <AccountSettingsModal
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        user={user}
        onRefreshUser={checkAuth}
        onOpenReportPayment={() => setShowPaymentModal(true)}
      />

      {/* Panel Deslizante de Ayuda */}
      <HelpDrawer
        isOpen={showHelpDrawer}
        onClose={() => setShowHelpDrawer(false)}
      />

      <LoginModal
        isOpen={authModalMode === 'login'}
        onClose={closeAuthModal}
        onSwitchToRegister={() => openAuthModal('register')}
      />

      <RegisterModal
        isOpen={authModalMode === 'register'}
        onClose={closeAuthModal}
        onSwitchToLogin={() => openAuthModal('login')}
      />
    </div>
  );
}
