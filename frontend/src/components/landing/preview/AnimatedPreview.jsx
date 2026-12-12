import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import DemoChrome from './DemoChrome';
import AnimatedCursor from './AnimatedCursor';
import ExportModal from './ExportModal';
import RealScreenshot from './RealScreenshot';
import ApuScreen from './screens/ApuScreen';

const asset = (name) => `${import.meta.env.BASE_URL}preview/${name}`;

const PHASES = [
  { id: 'budgets', duration: 2400 },
  { id: 'budget-click', duration: 750 },
  { id: 'partidas', duration: 2600 },
  { id: 'partidas-scroll', duration: 1400 },
  { id: 'partida-click', duration: 750 },
  { id: 'apu', duration: 2600 },
  { id: 'apu-scroll', duration: 1400 },
  { id: 'export-click', duration: 750 },
  { id: 'modal', duration: 2200 },
  { id: 'close-click', duration: 750 },
  { id: 'rewind', duration: 900 },
];

const CURSOR_TARGETS = {
  'budget-click': 'budget-1',
  'partida-click': 'partida-gear',
  'export-click': 'export',
  'close-click': 'close',
};

const CURSOR_POSITIONS = {
  budgets: { x: 72, y: 26 },
  'budget-click': { x: 56, y: 44 },
  partidas: { x: 61, y: 52 },
  'partidas-scroll': { x: 58, y: 50 },
  'partida-click': { x: 82, y: 57 },
  apu: { x: 77, y: 64 },
  'apu-scroll': { x: 78, y: 67 },
  'export-click': { x: 84, y: 10 },
  modal: { x: 69, y: 45 },
  'close-click': { x: 75, y: 27 },
  rewind: { x: 78, y: 35 },
};

const CLICK_PHASES = new Set(['budget-click', 'partida-click', 'export-click', 'close-click']);

function screenForPhase(phase) {
  if (phase === 'budgets' || phase === 'budget-click' || phase === 'rewind') return 'budgets';
  if (phase === 'partidas' || phase === 'partidas-scroll' || phase === 'partida-click') return 'partidas';
  return 'apu';
}

export default function AnimatedPreview() {
  const prefersReducedMotion = useReducedMotion();
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [manualModal, setManualModal] = useState(false);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(CURSOR_POSITIONS.budgets);
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const isInView = useInView(containerRef, { amount: 0.35 });

  const phase = PHASES[phaseIndex].id;
  const screen = screenForPhase(phase);
  const showModal = !modalDismissed && (manualModal || phase === 'modal' || phase === 'close-click');

  const updateCursorPosition = useCallback(() => {
    const fallback = CURSOR_POSITIONS[phase];
    const targetName = CURSOR_TARGETS[phase];
    const stageEl = stageRef.current;

    if (!targetName || !stageEl) {
      setCursorPosition(fallback);
      return;
    }

    const targetEl = stageEl.querySelector(`[data-demo-target="${targetName}"]`);
    if (!targetEl) {
      setCursorPosition(fallback);
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    if (stageRect.width === 0 || stageRect.height === 0) {
      setCursorPosition(fallback);
      return;
    }

    const x = ((targetRect.left + targetRect.width / 2 - stageRect.left - 2) / stageRect.width) * 100;
    const y = ((targetRect.top + targetRect.height / 2 - stageRect.top - 2) / stageRect.height) * 100;
    setCursorPosition({ x, y });
  }, [phase]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(updateCursorPosition);
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(frameId);
    }

    const observer = new ResizeObserver(updateCursorPosition);
    observer.observe(stageEl);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [updateCursorPosition]);

  useEffect(() => {
    if (!isInView) setPhaseIndex(0);
  }, [isInView]);

  useEffect(() => {
    if (phase !== 'modal' && phase !== 'close-click') setModalDismissed(false);
  }, [phase]);

  useEffect(() => {
    if (prefersReducedMotion || !isInView) return undefined;
    const timer = window.setTimeout(() => {
      setPhaseIndex((current) => (current + 1) % PHASES.length);
    }, PHASES[phaseIndex].duration);
    return () => window.clearTimeout(timer);
  }, [phaseIndex, prefersReducedMotion, isInView]);

  const screenContent = useMemo(() => {
    if (screen === 'budgets') {
      return (
        <RealScreenshot
          desktop={asset('real-budgets-desktop.png')}
          mobile={asset('real-budgets-mobile.png')}
          mobilePan={phase === 'budget-click' ? -95 : -55}
        />
      );
    }
    if (screen === 'partidas') {
      return (
        <RealScreenshot
          desktop={asset('real-budget-detail-desktop.png')}
          mobile={asset('real-budget-detail-mobile.png')}
          mobilePan={phase === 'partidas-scroll' || phase === 'partida-click' ? -130 : -60}
        />
      );
    }
    return (
      <ApuScreen
        scrolled={phase === 'apu-scroll' || phase === 'export-click' || showModal}
        exportActive={phase === 'export-click'}
        onExportClick={() => {
          setManualModal(true);
          setModalDismissed(false);
        }}
      />
    );
  }, [screen, phase, showModal]);

  if (prefersReducedMotion) {
    return (
      <DemoChrome>
        <RealScreenshot
          desktop={asset('real-budgets-desktop.png')}
          mobile={asset('real-budgets-mobile.png')}
        />
      </DemoChrome>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <DemoChrome>
        <div ref={stageRef} className="relative h-full w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              className="absolute inset-0"
              initial={{ opacity: 0, x: phase === 'rewind' ? -140 : 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: phase === 'rewind' ? 140 : -16 }}
              transition={{ duration: phase === 'rewind' ? 0.55 : 0.38, ease: 'easeInOut' }}
            >
              {screenContent}
            </motion.div>
          </AnimatePresence>

          <AnimatePresence>
            {showModal && (
              <ExportModal
                closeActive={phase === 'close-click'}
                onClose={() => {
                  setManualModal(false);
                  setModalDismissed(true);
                }}
              />
            )}
          </AnimatePresence>

          {screen === 'apu' && (
            <AnimatedCursor
              position={cursorPosition}
              visible={phase !== 'rewind'}
              clicking={CLICK_PHASES.has(phase)}
            />
          )}
        </div>
      </DemoChrome>
    </div>
  );
}
