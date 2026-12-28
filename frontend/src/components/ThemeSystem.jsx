import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { useTheme as useThemeHook } from '../hooks/useTheme';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'agenda-miha';
  });

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.body.className = `theme-${theme}`;
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => {
      if (prev === 'agenda-miha') return 'strelizia';
      if (prev === 'strelizia') return 'dark';
      return 'agenda-miha';
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};

// Componente de partículas espaciales para Agenda Miha
export function SpaceParticles() {
  const { theme } = useTheme();
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const particleCount = 150;

    // Limpiar partículas existentes
    container.replaceChildren();

    const colors = [
      { class: 'pink', color: 'rgba(244, 114, 182, 0.5)' },
      { class: 'purple', color: 'rgba(192, 132, 252, 0.5)' },
      { class: 'green', color: 'rgba(127, 239, 189, 0.6)' },
    ];

    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('div');
      particle.className = 'space-particle';

      // Tamaño aleatorio
      const sizeType = Math.random();
      if (sizeType < 0.1) {
        particle.classList.add('large');
      } else if (sizeType < 0.4) {
        particle.classList.add('medium');
      } else {
        particle.classList.add('small');
      }

      // Color aleatorio
      const colorChoice = colors[Math.floor(Math.random() * colors.length)];
      particle.classList.add(colorChoice.class);

      // Posición aleatoria
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.top = `${Math.random() * 100}%`;

      // Animación con delay y duración aleatorios
      particle.style.animationDelay = `${Math.random() * 8}s`;
      particle.style.animationDuration = `${5 + Math.random() * 10}s`;

      container.appendChild(particle);
    }

    return () => {
      if (container) {
        container.replaceChildren();
      }
    };
  }, [theme]);

  return <div ref={containerRef} className="space-particles" />;
}

// Componente de partículas para el modo Strelizia
export function StreliziaParticles() {
  const { theme } = useTheme();

  if (theme !== 'strelizia') return null;

  return (
    <div className="strelizia-particles">
      {Array.from({ length: 50 }).map((_, i) => (
        <div
          key={i}
          className="particle"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 5}s`,
            animationDuration: `${3 + Math.random() * 4}s`,
            width: `${2 + Math.random() * 4}px`,
            height: `${2 + Math.random() * 4}px`,
          }}
        />
      ))}
      {/* Estelas del mecha */}
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={`trail-${i}`}
          className="mecha-trail"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 8}s`,
          }}
        />
      ))}
    </div>
  );
}

// Componente de borde con aurora bicolor
export function AuroraBorder({ children, className = '' }) {
  return (
    <div className={`aurora-border ${className}`}>
      <div className="aurora-border-content">{children}</div>
      <div className="aurora-border-glow"></div>
    </div>
  );
}

// Hook para gestionar el tema
export function useThemeToggle() {
  return useThemeHook();
}
