import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';

// Animación de Zero Two bailando (CSS keyframes integrados)
const DancingZeroTwo = ({ onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]">
      <div className="relative">
        {/* Zero Two chibi bailando */}
        <div className="relative w-40 h-52">
          {/* Cabello largo (rizado) */}
          <div
            className="absolute top-0 left-1/2 transform -translate-x-1/2 w-20 h-24 bg-gradient-to-br from-[#ff69b4] to-[#ff1493] rounded-full animate-bounce"
            style={{ animationDuration: '0.5s', animationDelay: '0s' }}
          >
            {/* Mechas del cabello */}
            <div className="absolute -top-2 -left-2 w-4 h-8 bg-[#ff69b4] rounded-full -rotate-45"></div>
            <div className="absolute -top-2 -right-2 w-4 h-8 bg-[#ff69b4] rounded-full rotate-45"></div>
          </div>

          {/* Cuerpo */}
          <div
            className="absolute top-12 left-1/2 transform -translate-x-1/2 w-16 h-24 bg-gradient-to-br from-[#ff69b4] to-[#ffb6c1] rounded-2xl border-2 border-[#8a2be2] animate-bounce"
            style={{ animationDuration: '0.6s', animationDelay: '0.1s' }}
          >
            {/* Delantal */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-18 h-8 bg-[#8B4513] rounded-lg -rotate-2"></div>
          </div>

          {/* Cuernos */}
          <div
            className="absolute top-0 left-1/2 transform -translate-x-1/2 flex gap-1 animate-bounce"
            style={{ animationDuration: '0.4s', animationDelay: '0.2s' }}
          >
            <div className="w-2 h-6 bg-gradient-to-b from-[#ff69b4] to-[#ff1493] clip-triangle animate-pulse"></div>
            <div className="w-2 h-6 bg-gradient-to-b from-[#ff69b4] to-[#ff1493] clip-triangle animate-pulse"></div>
          </div>

          {/* Cara */}
          <div
            className="absolute top-12 left-1/2 transform -translate-x-1/2 w-12 h-12 bg-gradient-to-br from-[#ff69b4] to-[#ffb6c1] rounded-full border-2 border-[#8a2be2] animate-bounce"
            style={{ animationDuration: '0.5s', animationDelay: '0.15s' }}
          >
            {/* Ojos */}
            <div className="absolute top-3 left-1/2 transform -translate-x-1/2 w-6 h-2 bg-black rounded-full box-shadow-[0_0_2px_#000]"></div>
            <div className="absolute top-3 right-2 w-1 h-2 bg-black rounded-full"></div>

            {/* Sonrisa bailando (movida) */}
            <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 w-6 border-b-2 border-black rounded-b-full animate-pulse"></div>
          </div>

          {/* Patas/brazos moviéndose */}
          <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 flex gap-1 animate-bounce" style={{ animationDuration: '0.7s' }}>
            <div className="w-1.5 h-8 bg-[#ff69b4] rounded-full -rotate-45"></div>
            <div className="w-1.5 h-8 bg-[#ff69b4] rounded-full rotate-45"></div>
          </div>

          {/* Burbujas de "¡Woo!" */}
          <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-[#ff69b4] font-bold text-sm animate-pulse">
            ¡Woo!
          </div>
          <div className="absolute -top-4 -right-8 text-[#8a2be2] text-xs animate-bounce">
            🌸
          </div>
          <div className="absolute -top-6 -left-8 text-[#00ff9d] text-xs animate-bounce" style={{ animationDelay: '0.2s' }}>
            💃
          </div>
        </div>

        {/* Botón de cerrar */}
        <button
          onClick={onClose}
          className="absolute -bottom-12 left-1/2 transform -translate-x-1/2 px-4 py-2 bg-gradient-to-r from-[#ff69b4] to-[#da70d6] text-white rounded-lg font-bold hover:shadow-[0_0_15px_rgba(255,105,180,0.5)] transition-all"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

/**
 * Hook para el Easter egg del footer.
 * Detecta 5 clics seguidos en el texto "Hecho con amor..." y activa confeti + Zero Two bailando.
 *
 * @returns {object} { clickCount, footerRef, dancingPopup }
 */
export function useFooterEasterEgg() {
  const [clickCount, setClickCount] = useState(0);
  const [dancingPopup, setDancingPopup] = useState(false);
  const clickTimeoutRef = useRef(null);
  const footerRef = useRef(null);

  // Limpiar el timeout al desmontar
  useEffect(() => {
    return () => {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
    };
  }, []);

  const handleFooterClick = () => {
    setClickCount(prev => {
      const newCount = prev + 1;

      // Si llega a 5 clics, activar el easter egg
      if (newCount >= 5) {
        // Limpiar timeout anterior
        if (clickTimeoutRef.current) {
          clearTimeout(clickTimeoutRef.current);
        }

        // Activar confeti
        const duration = 3 * 1000;
        const end = Date.now() + duration;

        const frame = () => {
          const now = Date.now();
          if (now < end) {
            confetti({
              particleCount: 5,
              angle: 60,
              spread: 55,
              origin: { x: 0 },
              zIndex: 9998,
            });
            confetti({
              particleCount: 5,
              angle: 120,
              spread: 55,
              origin: { x: 1 },
              zIndex: 9998,
            });
            requestAnimationFrame(frame);
          }
        };
        frame();

        // Mostrar popup de Zero Two bailando
        setDancingPopup(true);

        // Resetear contador
        return 0;
      }

      // Reiniciar el timeout de contador
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
      }
      clickTimeoutRef.current = setTimeout(() => {
        setClickCount(0);
      }, 3000); // 3 segundos para hacer clic 5 veces

      return newCount;
    });
  };

  const closeDancingPopup = () => {
    setDancingPopup(false);
    setClickCount(0);
  };

  return {
    clickCount,
    footerRef,
    dancingPopup,
    handleFooterClick,
    closeDancingPopup,
  };
}

export default DancingZeroTwo;



