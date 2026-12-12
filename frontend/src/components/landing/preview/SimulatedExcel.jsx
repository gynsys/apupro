import React from 'react';
import { motion } from 'framer-motion';
import { Check, Download, FileSpreadsheet, X } from 'lucide-react';

const rows = [
  ['E12140000', 'DEFORESTACIÓN LIVIANA Y LIMPIEZA PARA TERRACEO', 'ha', '1', '1.062,31', '1.062,31'],
  ['E21120000', 'EXCAVACIÓN PARA BANQUEOS INCLUYENDO CARGA', 'm3', '1', '12,47', '12,47'],
  ['E22100000', 'CONSTRUCCIÓN DE TERRAPLENES', 'm3', '1', '13,22', '13,22'],
  ['A41321000', 'CARGA CON EQUIPO LIVIANO DE MATERIAL', 'm3', '100', '1,55', '155,00'],
  ['', 'TOTAL', '', '', '', '1.568,62'],
];

export function DownloadToast({ phase }) {
  const done = phase === 'file-created';

  return (
    <motion.div
      className="absolute bottom-3 right-3 z-[70] w-[min(270px,calc(100%-24px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
          <FileSpreadsheet size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-extrabold text-slate-800">
            Presupuesto_Ejemplo_Kostos360.xlsx
          </p>
          <p className="text-[9px] text-slate-500">
            {done ? 'Archivo creado correctamente' : 'Generando archivo Excel...'}
          </p>
        </div>
        <span className="mt-0.5 text-emerald-600">
          {done ? <Check size={15} /> : <Download size={15} className="animate-bounce" />}
        </span>
      </div>
      <div className="h-1 bg-slate-100">
        <motion.div
          className="h-full bg-emerald-500"
          initial={{ width: '8%' }}
          animate={{ width: done ? '100%' : '72%' }}
          transition={{ duration: done ? 0.25 : 1.2, ease: 'easeOut' }}
        />
      </div>
    </motion.div>
  );
}

export default function SimulatedExcel() {
  return (
    <motion.div
      className="absolute inset-0 z-[75] flex items-center justify-center bg-slate-950/65 p-2 backdrop-blur-[2px] sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="w-full max-w-[760px] overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl"
        initial={{ opacity: 0, scale: 0.95, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      >
        <div className="flex h-9 items-center gap-2 bg-[#217346] px-3 text-white">
          <FileSpreadsheet size={15} />
          <span className="min-w-0 truncate text-[10px] font-semibold sm:text-[11px]">
            Presupuesto_Ejemplo_Kostos360.xlsx - Excel
          </span>
          <div className="ml-auto flex items-center gap-3 text-[13px]">
            <span>−</span><span>□</span><X size={14} />
          </div>
        </div>

        <div className="flex h-7 items-center gap-3 border-b border-slate-200 bg-[#f3f3f3] px-3 text-[8px] text-slate-600">
          <span className="font-bold text-[#217346]">Archivo</span>
          <span>Inicio</span><span>Insertar</span><span>Disposición</span>
          <span className="hidden sm:inline">Fórmulas</span><span className="hidden sm:inline">Datos</span>
        </div>

        <div className="flex h-7 items-center gap-2 border-b border-slate-200 px-2 text-[8px] text-slate-500">
          <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-serif italic">fx</span>
          <span className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
            SUMA(F2:F6)
          </span>
        </div>

        <div className="overflow-hidden bg-white">
          <div className="grid grid-cols-[20px_58px_1fr_26px_24px_48px_56px] border-b border-slate-300 bg-slate-100 text-[7px] font-bold text-slate-500 sm:grid-cols-[26px_88px_1fr_42px_38px_70px_76px] sm:text-[8px]">
            <div className="border-r border-slate-300 px-1 py-1" />
            {['A', 'B', 'C', 'D', 'E', 'F'].map((col) => (
              <div key={col} className="border-r border-slate-300 px-1 py-1 text-center">{col}</div>
            ))}
          </div>

          {rows.map((row, index) => (
            <div
              key={index}
              className={`grid grid-cols-[20px_58px_1fr_26px_24px_48px_56px] border-b border-slate-200 text-[7px] sm:grid-cols-[26px_88px_1fr_42px_38px_70px_76px] sm:text-[8px] ${
                index === rows.length - 1 ? 'bg-emerald-50 font-bold text-slate-800' : 'text-slate-600'
              }`}
            >
              <div className="border-r border-slate-200 bg-slate-50 px-1 py-[5px] text-center text-slate-400">
                {index + 1}
              </div>
              <div className="border-r border-slate-200 px-1.5 py-[5px] font-mono">{row[0]}</div>
              <div className="truncate border-r border-slate-200 px-1.5 py-[5px]">{row[1]}</div>
              <div className="border-r border-slate-200 px-1 py-[5px] text-center">{row[2]}</div>
              <div className="border-r border-slate-200 px-1 py-[5px] text-right">{row[3]}</div>
              <div className="border-r border-slate-200 px-1 py-[5px] text-right">{row[4]}</div>
              <div className="px-1 py-[5px] text-right">{row[5]}</div>
            </div>
          ))}
        </div>

        <div className="flex h-8 items-center border-t border-slate-300 bg-[#f3f3f3] px-3 text-[8px] text-slate-600">
          <span className="border-b-2 border-[#217346] px-2 py-1 font-semibold text-[#217346]">Hoja1</span>
          <span className="ml-auto flex items-center gap-1 text-emerald-700">
            <Check size={11} /> Archivo listo
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
