import React, { useState, useEffect, useRef } from 'react';

// Ilustraciones de Zero Two para cada ciclo completado
const ZERO_TWO_ILLUSTRATIONS = [
  '🌸', // Ciclo 1
  '💮', // Ciclo 2
  '🌺', // Ciclo 3
  '🌼', // Ciclo 4
  '🌷', // Ciclo 5
  '🌹', // Ciclo 6
];

// Frases de aliento cada 25 minutos
const FOCUS_PHRASES = [
  "¡Vamos, Darling! Estoy orgullosa de ti",
  "Eres más fuerte que cualquier klaxosaurio",
  "No te rindas, mi amor",
  "Tu determinación me emociona",
  "¡Sé mi guerrero hoy!",
  "Conecta conmigo, siente la energía",
  "Eres mi inspiración, Darling",
  "¡Completa este ciclo por mí!",
];

export default function PomodoroTimer() {
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState('work');
  const [cycles, setCycles] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [currentPhrase, setCurrentPhrase] = useState('');
  const [showIllustration, setShowIllustration] = useState(false);
  const [currentIllustration, setCurrentIllustration] = useState('🌸');
  const intervalRef = useRef();

  const workTime = 25 * 60;
  const breakTime = 5 * 60;

  // Frases de bienvenida según la hora
  const getWelcomePhrase = () => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) return "Buenos días, Darling";
    if (hour >= 12 && hour < 18) return "¿Listo para pilotar esta tarde?";
    if (hour >= 18 && hour < 22) return "Hora de brillar, mi amor";
    return "Es de noche, descansa conmigo";
  };

  useEffect(() => {
    // Mostrar frase de bienvenida al cargar
    setCurrentPhrase(getWelcomePhrase());
    
    // Cambiar frase cada 5 minutos durante el trabajo
    if (isActive && mode === 'work') {
      const phraseInterval = setInterval(() => {
        const randomPhrase = FOCUS_PHRASES[Math.floor(Math.random() * FOCUS_PHRASES.length)];
        setCurrentPhrase(randomPhrase);
      }, 5 * 60 * 1000); // Cada 5 minutos
      
      return () => clearInterval(phraseInterval);
    }
  }, [isActive, mode]);

  useEffect(() => {
    if (isActive) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            setIsActive(false);
            if (mode === 'work') {
              setMode('break');
              setTimeLeft(breakTime);
              setCycles(c => {
                const newCycles = c + 1;
                
                // Mostrar ilustración cada ciclo completado
                setShowIllustration(true);
                setCurrentIllustration(ZERO_TWO_ILLUSTRATIONS[Math.min(newCycles - 1, ZERO_TWO_ILLUSTRATIONS.length - 1)]);
                
                setTimeout(() => {
                  setShowIllustration(false);
                }, 5000);
                
                // Frase de aliento
                const randomPhrase = FOCUS_PHRASES[Math.floor(Math.random() * FOCUS_PHRASES.length)];
                setCurrentPhrase(randomPhrase);
                
                return newCycles;
              });
              playSound();
            } else {
              setMode('work');
              setTimeLeft(workTime);
              setCurrentPhrase(getWelcomePhrase());
              playSound();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isActive, mode]);

  function playSound() {
    // Sonido suave de "Jian" (grito de klaxosaurio versión cute)
    const audio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');
    audio.play().catch(() => {});
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function toggle() {
    setIsActive(!isActive);
  }

  function reset() {
    setIsActive(false);
    setMode('work');
    setTimeLeft(workTime);
    setCurrentPhrase(getWelcomePhrase());
  }

  function switchMode(newMode) {
    setIsActive(false);
    setMode(newMode);
    setTimeLeft(newMode === 'work' ? workTime : breakTime);
  }

  function toggleFocusMode() {
    setFocusMode(!focusMode);
  }

  return (
    <div className={`pomodoro ${focusMode ? 'focus-mode' : ''}`}>
      {/* Modo Zero Two Focus */}
      <div className="focus-mode-toggle">
        <button 
          onClick={toggleFocusMode}
          className={`focus-btn ${focusMode ? 'active' : ''}`}
        >
          {focusMode ? '🎯 Zero Two Focus ON' : '🎯 Activar Focus'}
        </button>
      </div>

      {focusMode && (
        <>
          {/* Avatar de Zero Two en esquina durante focus */}
          <div className="focus-avatar">
            <div className="avatar-chibi">
              <div className="chibi-horns">
                <span className="horn"></span>
                <span className="horn"></span>
              </div>
              <div className="chibi-face">
                <div className="chibi-eyes"></div>
                <div className="chibi-mouth"></div>
              </div>
            </div>
            <div className="focus-phrase">{currentPhrase}</div>
          </div>

          {/* Ilustración al completar ciclo */}
          {showIllustration && (
            <div className="cycle-illustration">
              <div className="illustration-content">
                <span className="illustration-emoji">{currentIllustration}</span>
                <p>¡Ciclo completado! 🌸</p>
              </div>
            </div>
          )}
        </>
      )}

      <div className="pomodoro-mode">
        <button 
          className={`mode-btn ${mode === 'work' ? 'active' : ''}`}
          onClick={() => switchMode('work')}
        >Trabajo</button>
        <button 
          className={`mode-btn ${mode === 'break' ? 'active' : ''}`}
          onClick={() => switchMode('break')}
        >Descanso</button>
      </div>
      
      <div className={`pomodoro-timer ${mode === 'work' ? 'work' : 'break'}`}>
        {formatTime(timeLeft)}
      </div>
      
      <div className="pomodoro-controls">
        <button onClick={toggle} className="pomodoro-btn">
          {isActive ? '⏸' : '▶'}
        </button>
        <button onClick={reset} className="pomodoro-btn reset">↺</button>
      </div>
      
      <div className="pomodoro-cycles">Ciclos completados: {cycles}</div>
      
      {focusMode && currentPhrase && (
        <div className="focus-phrase-display">
          {currentPhrase}
        </div>
      )}
    </div>
  );
}

// Hook para música ambiente
export function useAmbientMusic() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(0);
  
  const tracks = [
    { name: 'Kiss of Death (Lo-fi)', duration: '3:45' },
    { name: 'Darling Theme (Lo-fi)', duration: '4:20' },
    { name: 'Strelizia (Lo-fi)', duration: '3:55' },
  ];

  const toggle = () => {
    setIsPlaying(!isPlaying);
  };

  const nextTrack = () => {
    setCurrentTrack((prev) => (prev + 1) % tracks.length);
  };

  const prevTrack = () => {
    setCurrentTrack((prev) => (prev - 1 + tracks.length) % tracks.length);
  };

  return { isPlaying, currentTrack, tracks, toggle, nextTrack, prevTrack };
}