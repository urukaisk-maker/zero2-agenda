import React, { useState, useEffect } from 'react';

export default function MagicalFooter() {
  const [clickCount, setClickCount] = useState(0);
  const [showMemoryGame, setShowMemoryGame] = useState(false);
  const [showSecretMessage, setShowSecretMessage] = useState(false);
  const [daysWithoutProcrastinate, setDaysWithoutProcrastinate] = useState(0);
  const [memoryGame, setMemoryGame] = useState({
    cards: [],
    flipped: [],
    matched: [],
    gameComplete: false,
  });

  // Personajes de Darling in the FranXX para el juego de memoria
  const CHARACTERS = [
    { id: 1, name: 'Zero Two', emoji: '🌸' },
    { id: 2, name: 'Hiro', emoji: '🐉' },
    { id: 3, name: 'Ichigo', emoji: '🌷' },
    { id: 4, name: 'Goro', emoji: '🦁' },
    { id: 5, name: 'Oni', emoji: '👹' },
    { id: 6, name: 'Miku', emoji: '🎵' },
  ];

  // Cargar contador de días
  useEffect(() => {
    const savedDays = localStorage.getItem('daysWithoutProcrastinate') || '0';
    setDaysWithoutProcrastinate(parseInt(savedDays));
  }, []);

  // Inicializar juego de memoria
  const initMemoryGame = () => {
    const shuffled = [...CHARACTERS, ...CHARACTERS]
      .sort(() => Math.random() - 0.5)
      .map((card, index) => ({ ...card, position: index }));
    
    setMemoryGame({
      cards: shuffled,
      flipped: [],
      matched: [],
      gameComplete: false,
    });
  };

  // Manejar clic en footer
  const handleFooterClick = () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);
    
    if (newCount === 3) {
      setShowMemoryGame(true);
      initMemoryGame();
      setTimeout(() => setShowSecretMessage(true), 500);
    }
    
    // Resetear contador después de 3 segundos
    setTimeout(() => {
      if (newCount < 3) setClickCount(0);
    }, 3000);
  };

  // Manejar clic en carta del juego de memoria
  const handleCardClick = (cardId) => {
    if (memoryGame.flipped.length === 2) return;
    if (memoryGame.flipped.includes(cardId)) return;
    if (memoryGame.matched.includes(cardId)) return;

    const newFlipped = [...memoryGame.flipped, cardId];
    setMemoryGame(prev => ({ ...prev, flipped: newFlipped }));

    if (newFlipped.length === 2) {
      const [firstId, secondId] = newFlipped;
      const firstCard = memoryGame.cards.find(c => c.id === firstId);
      const secondCard = memoryGame.cards.find(c => c.id === secondId);
      
      if (firstCard.name === secondCard.name) {
        setMemoryGame(prev => ({
          ...prev,
          matched: [...prev.matched, firstId, secondId],
          flipped: [],
        }));
        
        // Verificar si el juego está completo
        const allMatched = [...CHARACTERS, ...CHARACTERS]
          .map(c => c.id)
          .every(id => 
            [...memoryGame.matched, firstId, secondId].filter(m => m === id).length === 2
          );
        
        if (allMatched) {
          setMemoryGame(prev => ({ ...prev, gameComplete: true }));
        }
      } else {
        setTimeout(() => {
          setMemoryGame(prev => ({ ...prev, flipped: [] }));
        }, 1000);
      }
    }
  };

  // Frase secreta al completar el juego
  const SECRET_PHRASE = "¡Eres mi Darling, siempre y para siempre! 🌸";

  return (
    <footer className="magical-footer" onClick={handleFooterClick}>
      <div className="footer-content">
        {/* Fondo con silueta de Zero Two */}
        <div className="footer-silhouette"></div>
        
        <div className="footer-columns">
          {/* Columna: Sobre el proyecto */}
          <div className="footer-column">
            <h4>💮 Sobre el Proyecto</h4>
            <p className="poetic-text">
              Hecho con amor para la mejor Darling, conectando humanos y tareas como estambres y pistilos.
            </p>
          </div>

          {/* Columna: Enlaces sociales con íconos custom */}
          <div className="footer-column">
            <h4>🌸 Redes</h4>
            <div className="social-links">
              <a href="#" className="social-link" title="GitHub">
                <span className="social-icon">👓</span> GitHub
              </a>
              <a href="#" className="social-link" title="Twitter">
                <span className="social-icon">💖</span> Twitter
              </a>
              <a href="#" className="social-link" title="Discord">
                <span className="social-icon">🎧</span> Discord
              </a>
              <a href="#" className="social-link" title="Email">
                <span className="social-icon">💌</span> Email
              </a>
            </div>
          </div>

          {/* Columna: Contador de días */}
          <div className="footer-column">
            <h4>🔥 Días sin procrastinar</h4>
            <div className="days-counter">
              <span className="days-number">{daysWithoutProcrastinate}</span>
              <span className="days-label">días</span>
            </div>
            <p className="counter-note">
              * Se reinicia si fallas una tarea
            </p>
          </div>
        </div>

        {/* Comentario oculto para inspección */}
        {/* Para la mejor hija, que siempre revisa hasta el último píxel. – Papá/Mamá */}
        <div className="footer-bottom">
          <p>© 2024 AGENDA MIHA - Hecho con 💮 para mi Darling</p>
          <span className="click-hint">Haz clic 3 veces para un Easter Egg ✨</span>
        </div>
      </div>

      {/* Juego de memoria */}
      {showMemoryGame && (
        <div className="memory-game-overlay" onClick={(e) => e.stopPropagation()}>
          <div className="memory-game">
            <h3>🎴 Juego de Memoria - Darling in the FranXX</h3>
            <p>Encuentra todas las parejas</p>
            
            <div className="memory-grid">
              {memoryGame.cards.map((card) => {
                const isFlipped = memoryGame.flipped.includes(card.id) || memoryGame.matched.includes(card.id);
                const isMatched = memoryGame.matched.includes(card.id);
                
                return (
                  <div
                    key={`${card.id}-${card.position}`}
                    className={`memory-card ${isFlipped ? 'flipped' : ''} ${isMatched ? 'matched' : ''}`}
                    onClick={() => handleCardClick(card.id)}
                  >
                    <div className="card-inner">
                      <div className="card-front">❓</div>
                      <div className="card-back">{card.emoji}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {memoryGame.gameComplete && (
              <div className="secret-message">
                <h2>🎉 ¡Felicidades!</h2>
                <p>{SECRET_PHRASE}</p>
                <button onClick={() => setShowMemoryGame(false)} className="btn-primary">
                  Cerrar
                </button>
              </div>
            )}

            {showSecretMessage && !memoryGame.gameComplete && (
              <div className="secret-hint">
                💡 Consejo: ¡Haz clic en las cartas para encontrar las parejas!
              </div>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}

// Hook para gestionar el contador de días sin procrastinar
export function useProcrastinationCounter() {
  const [days, setDays] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem('daysWithoutProcrastinate') || '0';
    setDays(parseInt(saved));
  }, []);

  const incrementDay = () => {
    const newDays = days + 1;
    setDays(newDays);
    localStorage.setItem('daysWithoutProcrastinate', newDays.toString());
  };

  const resetCounter = () => {
    setDays(0);
    localStorage.setItem('daysWithoutProcrastinate', '0');
  };

  return { days, incrementDay, resetCounter };
}