import React from 'react';
import { useLocation } from 'react-router-dom';
import whatsappLogo from '../assets/whatsapp-logo.png';

const WHATSAPP_URL = 'https://wa.me/584129972355';

/**
 * Botón flotante de WhatsApp ubicado en la esquina inferior derecha.
 * En la landing pública (`/`) se muestra en todas las pantallas; dentro de la app
 * se mantiene solo en escritorio (`hidden md:flex`) para no obstruir la barra inferior móvil.
 */
export default function FloatingWhatsAppButton() {
  const { pathname } = useLocation();

  if (pathname.startsWith('/studio')) {
    return null;
  }

  const isLanding = pathname === '/' || pathname === '';
  const visibilityClass = isLanding ? 'flex' : 'hidden md:flex';

  return (
    <div className={`${visibilityClass} fixed bottom-6 right-6 z-50 items-center`}>
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`${visibilityClass} transition-transform transform hover:scale-110 active:scale-95 items-center justify-center bg-transparent p-0 z-50`}
        title="Chatear por WhatsApp"
        aria-label="Chatear por WhatsApp"
      >
        <img
          src={whatsappLogo}
          alt="WhatsApp"
          className="w-[45px] h-[45px] drop-shadow-xl"
        />
      </a>
    </div>
  );
}
