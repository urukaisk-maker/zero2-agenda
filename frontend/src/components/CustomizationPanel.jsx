import React, { useState, useEffect } from 'react';

export default function CustomizationPanel() {
  const [selectedOutfit, setSelectedOutfit] = useState('pilot');
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [welcomePhrase, setWelcomePhrase] = useState('');
  const [showPanel, setShowPanel] = useState(false);

  const outfits = [
    { id: 'pilot', name: 'Uniforme de piloto', color: 'rosa', filter: 'pink' },
    { id: 'redDress', name: 'Vestido rojo', color: 'rojo', filter: 'red' },
    { id: 'combatSuit', name: 'Traje de combate', color: 'gris', filter: 'gray' },
  ];

  const tracks = [
    { name: 'Kiss of Death (Lo-fi)', duration: '3:45' },
    { name: 'Darling Theme (Lo-fi)', duration: '4:20' },
    { name: 'Strelizia (Lo-fi)', duration: '3:55' },
  ];

  // Frases de bienvenida según la hora
  useEffect(() => {
    const getWelcomePhrase = () => {
      const hour = new Date().getHours();
      if (hour >= 6 && hour < 12) return 'Buenos días, Darling';
      if (hour >= 12 && hour < 18) return '¿Listo para pilotar esta tarde?';
      if (hour >= 18 && hour < 22) return 'Hora de brillar, mi amor';
      return 'Es de noche, descansa conmigo';
    };

    setWelcomePhrase(getWelcomePhrase());

    // Actualizar cada minuto
    const interval = setInterval(() => {
      setWelcomePhrase(getWelcomePhrase());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // Cargar preferencias guardadas
  useEffect(() => {
    const savedOutfit = localStorage.getItem('zeroTwoOutfit') || 'pilot';
    const savedMusic = localStorage.getItem('zeroTwoMusic') === 'true';
    setSelectedOutfit(savedOutfit);
    setMusicEnabled(savedMusic);
  }, []);

  // Guardar preferencias
  useEffect(() => {
    localStorage.setItem('zeroTwoOutfit', selectedOutfit);
  }, [selectedOutfit]);

  const handleOutfitChange = (outfitId) => {
    setSelectedOutfit(outfitId);
    // Aplicar filtro de color a la interfaz
    document.body.className = document.body.className.replace(/outfit-\w+/g, '');
    document.body.classList.add(`outfit-${outfitId}`);
  };

  const toggleMusic = () => {
    setMusicEnabled(!musicEnabled);
    localStorage.setItem('zeroTwoMusic', (!musicEnabled).toString());
  };

  const nextTrack = () => {
    setCurrentTrack((prev) => (prev + 1) % tracks.length);
  };

  const prevTrack = () => {
    setCurrentTrack((prev) => (prev - 1 + tracks.length) % tracks.length);
  };

  return (
    <div className="customization-panel">
      <button 
        onClick={() => setShowPanel(!showPanel)}
        className="customization-toggle"
      >
        {showPanel ? '🌸 Cerrar' : '🌸 Personalizar'}
      </button>

      {showPanel && (
        <div className="customization-content">
          {/* Selector de vestimenta */}
          <div className="customization-section">
            <h4>👗 Vestimenta de Zero Two</h4>
            <div className="outfit-selector-custom">
              {outfits.map(outfit => (
                <div
                  key={outfit.id}
                  className={`outfit-option ${selectedOutfit === outfit.id ? 'selected' : ''} card-hover`}
                  onClick={() => handleOutfitChange(outfit.id)}
                >
                  <div 
                    className="outfit-color"
                    style={{ 
                      background: outfit.id === 'pilot' ? '#ff69b4' : 
                                 outfit.id === 'redDress' ? '#dc143c' : 
                                 '#2c3e50' 
                    }}
                  />
                  <span>{outfit.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Reproductor de música */}
          <div className="customization-section">
            <h4>🎵 Música Ambiente</h4>
            <div className="music-player">
              <div className="music-info">
                <span className="music-track">{tracks[currentTrack].name}</span>
                <span className="music-duration">{tracks[currentTrack].duration}</span>
              </div>
              <div className="music-controls">
                <button onClick={prevTrack} className="music-btn">⏮</button>
                <button 
                  onClick={toggleMusic}
                  className={`music-btn play ${musicEnabled ? 'playing' : ''}`}
                >
                  {musicEnabled ? '⏸' : '▶'}
                </button>
                <button onClick={nextTrack} className="music-btn">⏭</button>
              </div>
            </div>
            <div className="music-note">
              {musicEnabled && '🎶'}
            </div>
          </div>

          {/* Frase de bienvenida */}
          <div className="customization-section">
            <h4>🌅 Mensaje del Día</h4>
            <div className="welcome-message">
              <p>{welcomePhrase}</p>
              <p className="welcome-subtitle">
                {new Date().toLocaleDateString('es-ES', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Hook para gestionar la combinación de teclas del panel de admin
export function useAdminPanel() {
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        setIsActive(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return { isActive };
}

// Panel de administración oculto
export function AdminPanel({ onExpressionChange, onThemeChange }) {
  const [expression, setExpression] = useState('neutral');
  const [theme, setTheme] = useState('dark');

  const expressions = ['happy', 'neutral', 'concerned', 'excited', 'focused'];
  const themes = ['dark', 'strelizia', 'light'];

  return (
    <div className="admin-panel">
      <h3>🎮 Panel de Administración Zero Two</h3>
      <p>Activado con Ctrl+Shift+Z</p>
      
      <div className="admin-section">
        <label>Expresión del avatar:</label>
        <div className="admin-options">
          {expressions.map(expr => (
            <button
              key={expr}
              onClick={() => {
                setExpression(expr);
                onExpressionChange?.(expr);
              }}
              className={`admin-btn ${expression === expr ? 'active' : ''}`}
            >
              {expr}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-section">
        <label>Tema:</label>
        <div className="admin-options">
          {themes.map(t => (
            <button
              key={t}
              onClick={() => {
                setTheme(t);
                onThemeChange?.(t);
              }}
              className={`admin-btn ${theme === t ? 'active' : ''}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-section">
        <label>Combinaciones de colores:</label>
        <div className="color-presets">
          <button className="color-preset" style={{background: 'linear-gradient(45deg, #00ff9d, #8a2be2)'}}>Verde-Lila</button>
          <button className="color-preset" style={{background: 'linear-gradient(45deg, #ff69b4, #da70d6)'}}>Rosa-Púrpura</button>
          <button className="color-preset" style={{background: 'linear-gradient(45deg, #8a2be2, #ff69b4)'}}>Lila-Rosa</button>
          <button className="color-preset" style={{background: 'linear-gradient(45deg, #00ff9d, #ff69b4)'}}>Verde-Rosa</button>
        </div>
      </div>
    </div>
  );
}