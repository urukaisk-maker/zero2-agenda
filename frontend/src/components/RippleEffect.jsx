import React, { useState, useCallback } from 'react';

/**
 * useRippleEffect - Hook para generar efecto de onda expansiva al hacer clic
 * Crea ondas concéntricas que se expanden desde el punto de clic
 *
 * @returns {object} { RippleContainer, createRipple }
 */
export function useRippleEffect() {
  const [ripples, setRipples] = useState([]);

  const createRipple = useCallback((event, color = '#F472B6') => {
    const rect = event.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const newRipple = {
      id: Date.now() + Math.random(),
      x,
      y,
      size,
      color,
    };

    setRipples((prev) => [...prev.slice(-4), newRipple]);

    // Limpiar la onda después de la animación
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== newRipple.id));
    }, 800);
  }, []);

  const RippleContainer = ({ children, color = '#F472B6', className = '' }) => {
    const handleClick = (event) => {
      createRipple(event, color);
      // Propagar el onClick original si existe
      if (event.currentTarget?.onClick) {
        // No llamamos onClick aquí para evitar doble disparo
      }
    };

    return (
      <div
        className={`relative overflow-hidden cursor-pointer ${className}`}
        onClick={handleClick}
      >
        {children}
        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            className="absolute rounded-full pointer-events-none opacity-30"
            style={{
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
              backgroundColor: ripple.color,
              animation: 'ripple-expand 0.8s ease-out forwards',
            }}
          />
        ))}
      </div>
    );
  };

  return { RippleContainer, createRipple, ripples };
}

/**
 * RotatingIcon - Icono que rota 15 grados y vuelve al hacer clic
 */
export function RotatingIcon({ children, className = '', onClick }) {
  const [rotation, setRotation] = useState(0);

  const handleClick = (event) => {
    setRotation(15);
    setTimeout(() => setRotation(0), 300);
    if (onClick) onClick(event);
  };

  return (
    <span
      className={`inline-block transition-transform duration-300 ${className}`}
      style={{ transform: `rotate(${rotation}deg)` }}
      onClick={handleClick}
    >
      {children}
    </span>
  );
}

// CSS para la animación de ripple
const rippleStyles = `
@keyframes ripple-expand {
  0% {
    transform: scale(0.1);
    opacity: 0.4;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}
`;

// Inyectar estilos si no están ya
if (typeof document !== 'undefined' && !document.getElementById('ripple-styles')) {
  const style = document.createElement('style');
  style.id = 'ripple-styles';
  style.textContent = rippleStyles;
  document.head.appendChild(style);
}

export default useRippleEffect;
