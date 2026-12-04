import { useState, useEffect } from 'react';

/**
 * Hook para gestionar el tema de la aplicación.
 * Temas disponibles: 'agenda-miha' (default), 'strelizia', 'dark', 'light'
 *
 * @returns {object} { theme, setTheme, toggleTheme }
 */
export function useTheme() {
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

  return { theme, setTheme, toggleTheme };
}

export default useTheme;
