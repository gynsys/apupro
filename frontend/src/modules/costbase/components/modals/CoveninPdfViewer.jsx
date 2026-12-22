import React, { useEffect, useRef, useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
  FiZoomIn,
  FiZoomOut,
} from 'react-icons/fi';

export default function CoveninPdfViewer({ pdfUrl, initialPage = 1 }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(initialPage);
  const [pageInput, setPageInput] = useState(String(initialPage));
  const [zoom, setZoom] = useState(1);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPageNum(initialPage || 1);
    setPageInput(String(initialPage || 1));
  }, [initialPage]);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc = null;

    const loadPdf = async () => {
      setLoadingDoc(true);
      setError('');
      try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}docs/pdf.worker.min.js`;
        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          loadedDoc.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        console.error('Error cargando PDF de norma COVENIN:', err);
        if (!cancelled) {
          setError('No se pudo cargar el documento PDF de la norma.');
        }
      } finally {
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    };

    loadPdf();
    return () => {
      cancelled = true;
      if (loadedDoc) {
        loadedDoc.destroy().catch(() => {});
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current) return;

    let cancelled = false;

    const renderPage = async () => {
      setRenderingPage(true);
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const safePage = Math.max(1, Math.min(pageNum, pdfDoc.numPages));
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const containerWidth = Math.max((containerRef.current?.clientWidth || 340) - 16, 260);
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = containerWidth / baseViewport.width;
        const finalScale = fitScale * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: finalScale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const ctx = canvas.getContext('2d');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;
        renderTaskRef.current = null;
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          setError('Error al renderizar la página del PDF.');
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNum, zoom]);

  const goToPage = (next) => {
    if (!numPages) return;
    const clamped = Math.max(1, Math.min(next, numPages));
    setPageNum(clamped);
    setPageInput(String(clamped));
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  };

  const handlePageSubmit = (e) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(pageNum));
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100 rounded-xl border border-slate-200 overflow-hidden">
      {/* Barra de controles */}
      <div className="px-2.5 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToPage(pageNum - 1)}
            disabled={pageNum <= 1 || loadingDoc}
            className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
            aria-label="Página anterior"
          >
            <FiChevronLeft size={16} />
          </button>

          <form onSubmit={handlePageSubmit} className="flex items-center gap-1 text-xs font-semibold text-slate-700">
            <span className="hidden sm:inline text-slate-500">Pág.</span>
            <input
              type="number"
              min={1}
              max={numPages || 322}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handlePageSubmit}
              className="w-12 px-1.5 py-1 text-center border border-slate-300 rounded-md text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-blue-500"
              aria-label="Número de página"
            />
            <span className="text-slate-500">/ {numPages || '—'}</span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(pageNum + 1)}
            disabled={!numPages || pageNum >= numPages || loadingDoc}
            className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
            aria-label="Página siguiente"
          >
            <FiChevronRight size={16} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
            disabled={zoom <= 0.75}
            className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
            aria-label="Alejar"
          >
            <FiZoomOut size={15} />
          </button>
          <span className="text-[11px] font-bold text-slate-600 w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
            disabled={zoom >= 2.5}
            className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
            aria-label="Acercar"
          >
            <FiZoomIn size={15} />
          </button>

          <a
            href={`${pdfUrl}#page=${pageNum}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold border border-blue-200 transition-colors"
            title="Abrir PDF en una pestaña nueva"
          >
            <FiExternalLink size={12} />
            <span className="hidden sm:inline">Abrir externa</span>
          </a>
        </div>
      </div>

      {/* Área de renderizado */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-auto p-2 flex flex-col items-center relative"
      >
        {(loadingDoc || renderingPage) && (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            {loadingDoc ? 'Cargando norma…' : 'Renderizando…'}
          </div>
        )}

        {error ? (
          <div className="my-auto text-center p-6 max-w-sm">
            <p className="text-sm font-semibold text-rose-700 mb-2">{error}</p>
            <a
              href={`${pdfUrl}#page=${pageNum}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
            >
              <FiExternalLink size={13} />
              Abrir PDF directamente
            </a>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="bg-white shadow-md rounded border border-slate-200"
          />
        )}
      </div>
    </div>
  );
}
