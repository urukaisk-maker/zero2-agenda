import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Mensajes de Miha según el estado
const MESSAGES = {
  idle: [
    "¡Hola, Darling! ¿List@ para cocinar?",
    "Miha está aquí para ayudarte 🍳",
    "¿Qué receta te apetece hoy?",
    "¡Vamos a cocinar algo delicioso!",
  ],
  happy: [
    "¡Excelente trabajo! 🌸",
    "¡Muy bien hecho, Darling!",
    "¡Eres una chef increíble!",
    "¡Así se hace! 💖",
  ],
  concerned: [
    "¿Estás segura de eso?",
    "Cuidado, Darling...",
    "Tal vez deberías revisar eso",
    "¡No te rindas!",
  ],
  cooking: [
    "¡Estoy cocinando! 🔥",
    "Casi listo...",
    "¡El aroma es increíble!",
    "¡Un momentico más!",
  ],
};

/**
 * Mascota Miha - chibi chef con cuernos rosados que reacciona según las acciones.
 *
 * @param {string} mood - Estado de ánimo: 'idle', 'happy', 'concerned', 'cooking'
 * @param {boolean} showMessage - Si se muestra el mensaje burbuja
 * @param {string} customMessage - Mensaje personalizado (opcional)
 */
export default function MihaPet({ mood = 'idle', showMessage = true, customMessage = null }) {
  const [currentMessage, setCurrentMessage] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const messageTimeoutRef = useRef(null);

  // Seleccionar mensaje según el mood
  useEffect(() => {
    if (customMessage) {
      setCurrentMessage(customMessage);
      return;
    }

    const messages = MESSAGES[mood] || MESSAGES.idle;
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];
    setCurrentMessage(randomMessage);

    // Limpiar timeout anterior
    if (messageTimeoutRef.current) {
      clearTimeout(messageTimeoutRef.current);
    }

    // Ocultar mensaje después de 4 segundos
    if (showMessage) {
      messageTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
      }, 4000);
    }

    return () => {
      if (messageTimeoutRef.current) {
        clearTimeout(messageTimeoutRef.current);
      }
    };
  }, [mood, showMessage, customMessage]);

  // Estado de la expresión según el mood
  const getExpression = () => {
    switch (mood) {
      case 'happy': return '😊';
      case 'concerned': return '😟';
      case 'cooking': return '😋';
      default: return '😌';
    }
  };

  // Color del delantal según el mood
  const getApronColor = () => {
    switch (mood) {
      case 'happy': return 'from-[#7FEFBD] to-[#F472B6]';
      case 'concerned': return 'from-[#C084FC] to-[#F472B6]';
      case 'cooking': return 'from-[#F472B6] to-[#7FEFBD]';
      default: return 'from-[#7FEFBD] to-[#C084FC]';
    }
  };

  return (
    <div className="miha-pet-container">
      {/* Burbuja de mensaje */}
      <AnimatePresence>
        {showMessage && isVisible && currentMessage && (
          <motion.div
            className="miha-speech-bubble"
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.8 }}
            transition={{ duration: 0.3 }}
          >
            <div className="speech-content">
              {currentMessage}
            </div>
            <div className="speech-tail"></div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Miha chibi */}
      <motion.div
        className="miha-chibi"
        animate={{
          y: mood === 'cooking' ? [0, -3, 0] : 0,
        }}
        transition={{
          duration: 0.5,
          repeat: mood === 'cooking' ? Infinity : 0,
          repeatType: 'reverse',
        }}
      >
        {/* Cabello con cuernos rosados */}
        <div className="miha-hair">
          {/* Cabello largo */}
          <div className="miha-hair-main"></div>
          {/* Cuernos rosados */}
          <div className="miha-horn-left"></div>
          <div className="miha-horn-right"></div>
          {/* Flequillo */}
          <div className="miha-bangs"></div>
        </div>

        {/* Cuerpo con delantal de chef */}
        <div className="miha-body">
          {/* Delantal de chef */}
          <div className={`miha-apron bg-gradient-to-br ${getApronColor()}`}></div>
        </div>

        {/* Cara */}
        <div className="miha-face">
          {/* Ojos */}
          <div className="miha-eyes">
            <div className="miha-eye-left"></div>
            <div className="miha-eye-right"></div>
          </div>

          {/* Expresión facial */}
          <div className="miha-expression">
            {getExpression()}
          </div>

          {/* Nariz */}
          <div className="miha-nose"></div>
        </div>

        {/* Patas/brazos */}
        <div className="miha-limbs">
          <div className="miha-arm-left"></div>
          <div className="miha-arm-right"></div>
          <div className="miha-leg-left"></div>
          <div className="miha-leg-right"></div>
        </div>
      </motion.div>
    </div>
  );
}

// Hook para gestionar el estado de Miha
export function useMiha() {
  const [mood, setMood] = useState('idle');
  const [message, setMessage] = useState(null);

  const setHappy = (msg = null) => {
    setMood('happy');
    if (msg) setMessage(msg);
  };

  const setConcerned = (msg = null) => {
    setMood('concerned');
    if (msg) setMessage(msg);
  };

  const setCooking = (msg = null) => {
    setMood('cooking');
    if (msg) setMessage(msg);
  };

  const setIdle = (msg = null) => {
    setMood('idle');
    if (msg) setMessage(msg);
  };

  return {
    mood,
    message,
    setHappy,
    setConcerned,
    setCooking,
    setIdle,
  };
}
