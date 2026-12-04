import React, { useState, useEffect, createContext, useContext } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const NotificationContext = createContext();

// Mensajes de Miha para las notificaciones
const MIHA_MESSAGES = {
  success: ['¡Bien hecho, Darling! 🌸', '¡Eres increíble! 💖', '¡Así se hace! ✨'],
  error: ['¡Ups! Algo salió mal 😟', 'No te preocupes, inténtalo de nuevo 💮', '¡Error! Pero tú puedes 😌'],
  info: ['¡Hola, Darling! 🌸', 'Aquí tienes información útil 💡', '¡Miha te manda saludos! 🍳'],
  warning: ['¡Cuidado! ⚠️', 'Tal vez deberías revisar eso 🤔', '¡Atención, mi amor! 💗'],
};

/**
 * NotificationProvider - Proveedor de notificaciones
 * Las notificaciones aparecen como burbujas que flotan desde la esquina inferior derecha
 * con un mensaje y la carita de Miha
 */
export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);

  const addNotification = (message, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random();
    const mihaMessage = MIHA_MESSAGES[type]?.[Math.floor(Math.random() * MIHA_MESSAGES[type].length)] || message;

    const notification = {
      id,
      message,
      mihaMessage,
      type,
    };

    setNotifications((prev) => [...prev, notification]);

    // Auto-cerrar después del duration
    if (duration > 0) {
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, duration);
    }

    return id;
  };

  const removeNotification = (id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <NotificationContext.Provider value={{ addNotification, removeNotification }}>
      {children}
      <NotificationContainer notifications={notifications} removeNotification={removeNotification} />
    </NotificationContext.Provider>
  );
}

// Hook para usar notificaciones
export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification debe usarse dentro de NotificationProvider');
  }
  return context;
}

// Contenedor de notificaciones (esquina inferior derecha)
function NotificationContainer({ notifications, removeNotification }) {
  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
      <AnimatePresence>
        {notifications.map((notification, index) => (
          <NotificationBubble
            key={notification.id}
            notification={notification}
            index={index}
            onRemove={removeNotification}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

// Burbuja de notificación individual
function NotificationBubble({ notification, index, onRemove }) {
  const typeColors = {
    success: 'from-mint to-lilac',
    error: 'from-rosa to-pink-400',
    info: 'from-lilac to-mint',
    warning: 'from-rosa to-lilac',
  };

  const typeIcons = {
    success: '✅',
    error: '❌',
    info: 'ℹ️',
    warning: '⚠️',
  };

  return (
    <motion.div
      className="pointer-events-auto"
      initial={{ opacity: 0, x: 100, y: 20, scale: 0.8 }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 100, y: -20, scale: 0.8 }}
      transition={{
        type: 'spring',
        damping: 20,
        stiffness: 300,
        delay: index * 0.1,
      }}
    >
      <div
        className={`relative max-w-sm bg-gradient-to-br ${typeColors[notification.type] || typeColors.info} text-[#0F0A1A] rounded-2xl p-4 shadow-[0_0_20px_rgba(244,114,182,0.3)] cursor-pointer card-hover`}
        onClick={() => onRemove(notification.id)}
      >
        {/* Borde brillante */}
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-mint via-lilac to-rosa opacity-20 blur-sm" />

        <div className="relative flex items-start gap-3">
          {/* Carita de Miha */}
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-pink-300 to-pink-400 flex items-center justify-center border-2 border-white shadow-[0_0_5px_rgba(255,255,255,0.5)]">
            <span className="text-lg">{typeIcons[notification.type] || '💬'}</span>
            {/* Pequeños cuernos de Zero Two */}
            <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 flex gap-0.5">
              <div className="w-1 h-2 bg-rosa rounded-full -rotate-15" />
              <div className="w-1 h-2 bg-rosa rounded-full rotate-15" />
            </div>
          </div>

          {/* Contenido */}
          <div className="flex-1">
            <p className="font-bold text-sm mb-1">
              {notification.mihaMessage}
            </p>
            <p className="text-xs opacity-80">
              {notification.message}
            </p>
          </div>
        </div>

        {/* Indicador de tiempo */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/20 rounded-b-2xl overflow-hidden">
          <motion.div
            className="h-full bg-white/50"
            initial={{ width: '100%' }}
            animate={{ width: '0%' }}
            transition={{ duration: 4, ease: 'linear' }}
          />
        </div>
      </div>
    </motion.div>
  );
}

export default NotificationProvider;
