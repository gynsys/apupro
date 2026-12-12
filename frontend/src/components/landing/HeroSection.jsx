import React, { useContext, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { getCatalogStats } from '../../modules/costbase/services/costbaseService';
import { SiteConfigContext } from '../../App';
import coveninTreeData from '../../modules/costbase/data/covenin_tree.json';

export default function HeroSection({ onLoginClick }) {
  const [catalogStats, setCatalogStats] = useState({ total_items: 16859 });
  const { config } = useContext(SiteConfigContext);
  const activeSpecialtiesCount = coveninTreeData.filter(
    (category) => !(config?.hiddenCategories || []).includes(category.code)
  ).length;

  useEffect(() => {
    let active = true;
    getCatalogStats()
      .then((data) => {
        if (active && data?.total_items) {
          setCatalogStats({
            total_items: Number(data.total_items),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const formattedTotal = Number(catalogStats.total_items || 16859).toLocaleString('es-VE');

  return (
    <section className="relative overflow-hidden bg-slate-950 text-white min-h-[100dvh] flex items-center pt-24 pb-12">
      {/* Background gradients */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-600/30 blur-[120px]" />
        <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-600/20 blur-[100px]" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm mb-6 sm:mb-8 animate-fade-in">
            <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse shrink-0" />
            <span className="text-xs sm:text-sm font-medium text-slate-300">
              Catálogo maestro más completo de Venezuela · {formattedTotal} partidas APU en {activeSpecialtiesCount} especialidades
            </span>
          </div>
          
          <h1 className="text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight mb-6 sm:mb-8 leading-tight">
            Presupuestos de Obra <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
              Impulsados por IA
            </span>
          </h1>
          
          <p className="text-sm sm:text-lg md:text-xl text-slate-400 mb-8 sm:mb-12 max-w-2xl mx-auto leading-relaxed">
            Kostos360 transforma la manera en que los profesionales de la construcción calculan, gestionan y exportan sus APUs. Precisión total, bases de datos en la nube y generación inteligente.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={onLoginClick}
              className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-lg transition-all duration-300 hover:scale-105 hover:shadow-[0_0_40px_-10px_rgba(37,99,235,0.5)] flex items-center justify-center gap-2"
            >
              Iniciar Sesión
              <ArrowRight size={20} />
            </button>
            <button 
              onClick={() => {
                document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full sm:w-auto px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl font-bold text-lg transition-all duration-300 flex items-center justify-center gap-2"
            >
              Descubrir Funciones
            </button>
          </div>

          <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl mx-auto">
            <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 backdrop-blur-sm">
              <div className="text-2xl sm:text-3xl font-extrabold text-blue-400 tabular-nums">{formattedTotal}</div>
              <div className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">Partidas APU únicas</div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 backdrop-blur-sm">
              <div className="text-2xl sm:text-3xl font-extrabold text-indigo-400 tabular-nums">{activeSpecialtiesCount}</div>
              <div className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">Especialidades</div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 backdrop-blur-sm">
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400">IA + PDF</div>
              <div className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">Importación inteligente</div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 backdrop-blur-sm">
              <div className="text-2xl sm:text-3xl font-extrabold text-amber-400">100%</div>
              <div className="text-xs sm:text-sm text-slate-300 font-medium mt-0.5">Control de Obra y Cómputos</div>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap justify-center gap-6 sm:gap-12 text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={20} className="text-blue-500" />
              <span>Base de Datos Sincronizada</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={20} className="text-blue-500" />
              <span>Cálculos Inmediatos</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={20} className="text-blue-500" />
              <span>Exportabilidad a Excel</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
