import React, { useState, useEffect, useCallback } from 'react';

// Frases de Zero Two según estado
const PHRASES = {
  happy: [
    "Darling, hoy completaste todo",
    "¡Excelente trabajo, mi amor!",
    "Eres más hermoso que siempre, Darling",
    "Me alegra verte así de productivo",
  ],
  neutral: [
    "¿Listo para trabajar, Darling?",
    "Necesitas algo de ayuda?",
    "Las tareas no se van a completar solas, ¿verdad?",
    "Vamos, puedes hacerlo",
  ],
  concerned: [
    "Aún tienes tareas pendientes, Darling",
    "No deberías procrastinar, mi amor",
    "¿Estás seguro de que puedes terminarlo?",
    "Necesitas concentración, Darling",
  ],
  excited: [
    "¡Vamos, Darling! ¡Tú puedes!",
    "¡Estoy emocionada de verte trabajar!",
    "¡Eres mi inspiración, mi amor!",
    "¡Hora de mostrarles lo que eres capaz!",
  ],
};

// Expresiones faciales según estado
const EXPRESSIONS = {
  happy: "😊",
  neutral: "😐",
  concerned: "😟",
  excited: "😍",
  focused: "😌",
};

export default function ZeroTwoAvatar({ events = [], onPhraseSpeak }) {
  const [expression, setExpression] = useState('neutral');
  const [showDialogue, setShowDialogue] = useState(false);
  const [currentPhrase, setCurrentPhrase] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [outfit, setOutfit] = useState('pilot'); // pilot, redDress, combatSuit

  // Calcular estado según tareas pendientes
  useEffect(() => {
    const pendingTasks = events.filter(e => !e.completed).length;
    const totalTasks = events.length;
    
    if (pendingTasks === 0 && totalTasks > 0) {
      setExpression('happy');
    } else if (pendingTasks > 5) {
      setExpression('concerned');
    } else if (pendingTasks > 0) {
      setExpression('neutral');
    } else {
      setExpression('neutral');
    }
  }, [events]);

  // Función para hablar con Web Speech API
  const speakPhrase = useCallback((phrase) => {
    if ('speechSynthesis' in window) {
      // Cancelar cualquier habla anterior
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.rate = 0.9; // Velocidad suave
      utterance.pitch = 1.2; // Tono más agudo (femenino)
      utterance.volume = 0.8;
      
      utterance.onend = () => {
        setIsSpeaking(false);
      };
      
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
      
      if (onPhraseSpeak) {
        onPhraseSpeak(phrase);
      }
    }
  }, [onPhraseSpeak]);

  // Manejar clic en el avatar
  const handleClick = () => {
    const pendingTasks = events.filter(e => !e.completed).length;
    let phraseType = 'neutral';
    
    if (pendingTasks === 0 && events.length > 0) {
      phraseType = 'happy';
    } else if (pendingTasks > 5) {
      phraseType = 'concerned';
      // Personalizar frase con número de tareas
      const randomPhrase = PHRASES.concerned[Math.floor(Math.random() * PHRASES.concerned.length)];
      setCurrentPhrase(`${randomPhrase} Tienes ${pendingTasks} tareas pendientes.`);
    } else if (pendingTasks > 0) {
      phraseType = 'neutral';
      const randomPhrase = PHRASES.neutral[Math.floor(Math.random() * PHRASES.neutral.length)];
      setCurrentPhrase(`${randomPhrase} Tienes ${pendingTasks} tareas por completar.`);
    } else {
      phraseType = 'happy';
    }
    
    if (phraseType !== 'concerned' || pendingTasks > 0) {
      const phrases = PHRASES[phraseType];
      const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)];
      setCurrentPhrase(randomPhrase);
    }
    
    setShowDialogue(true);
    speakPhrase(currentPhrase || PHRASES[phraseType][0]);
    
    // Ocultar diálogo después de un tiempo
    setTimeout(() => {
      setShowDialogue(false);
    }, 5000);
  };

  // Cambiar vestimenta
  const changeOutfit = (newOutfit) => {
    setOutfit(newOutfit);
  };

  return (
    <div className="zero-two-avatar-container">
      <div 
        className={`zero-two-avatar ${expression} outfit-${outfit}`}
        onClick={handleClick}
        role="button"
        aria-label="Avatar de Zero Two - Haz clic para interactuar"
      >
        <div className="avatar-face">
          <span className="expression">{EXPRESSIONS[expression]}</span>
        </div>
        <div className="avatar-body"></div>
        {isSpeaking && <div className="speaking-indicator">🔊</div>}
      </div>
      
      {showDialogue && (
        <div className="dialogue-bubble">
          <div className="dialogue-content">{currentPhrase}</div>
          <div className="dialogue-tail"></div>
        </div>
      )}
      
      {/* Selector de vestimenta */}
      <div className="outfit-selector">
        <button 
          onClick={() => changeOutfit('pilot')}
          className={`outfit-btn ${outfit === 'pilot' ? 'active' : ''}`}
          title="Uniforme de piloto"
        >
          👕
        </button>
        <button 
          onClick={() => changeOutfit('redDress')}
          className={`outfit-btn ${outfit === 'redDress' ? 'active' : ''}`}
          title="Vestido rojo"
        >
          👗
        </button>
        <button 
          onClick={() => changeOutfit('combatSuit')}
          className={`outfit-btn ${outfit === 'combatSuit' ? 'active' : ''}`}
          title="Traje de combate"
        >
          🛡️
        </button>
      </div>
    </div>
  );
}

// Hook para usar el avatar desde cualquier componente
export function useZeroTwoAvatar() {
  const [lastPhrase, setLastPhrase] = useState('');
  
  const handlePhraseSpeak = (phrase) => {
    setLastPhrase(phrase);
  };
  
  return { lastPhrase, handlePhraseSpeak };
}