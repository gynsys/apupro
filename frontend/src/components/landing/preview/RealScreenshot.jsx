import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

/**
 * Captura real de Kostos360.
 *
 * En móvil la captura se desplaza verticalmente para mostrar la zona
 * relevante de la pantalla sin deformar la interfaz.
 */
export default function RealScreenshot({ desktop, mobile, mobilePan = 0, desktopPan = 0 }) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#f0f4fd]">
      <picture>
        <source media="(max-width: 639px)" srcSet={mobile} />
        <motion.img
          src={desktop}
          alt=""
          aria-hidden="true"
          className="block w-full max-w-none"
          initial={false}
          animate={{ y: isMobile ? mobilePan : desktopPan }}
          transition={{ duration: 0.85, ease: 'easeInOut' }}
        />
      </picture>
    </div>
  );
}
