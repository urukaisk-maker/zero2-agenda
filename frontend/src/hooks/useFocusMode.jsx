import { useState, useEffect, createContext, useContext } from 'react';

const FocusModeContext = createContext();

/**
 * useFocusMode - Hook para gestionar el modo concentración/noche
 *
 * Características:
 * - Oscurece el fondo con un overlay negro
 * - Muestra solo la tarea actual en un overlay centrado
 * - Bloquea interacciones distractivas
 * - Se activa/desactiva con toggle
 *
 * @returns {object} { isActive, toggleFocusMode, currentTask, setCurrentTask, exitFocusMode }
 */
export function useFocusMode() {
  const [isActive, setIsActive] = useState(false);
  const [currentTask, setCurrentTask] = useState(null);
  const [tasks, setTasks] = useState([]);

  // Cargar estado desde localStorage
  useEffect(() => {
    const saved = localStorage.getItem('focusMode');
    if (saved === 'true') {
      setIsActive(true);
    }
    const savedTask = localStorage.getItem('focusCurrentTask');
    if (savedTask) {
      setCurrentTask(JSON.parse(savedTask));
    }
  }, []);

  // Guardar estado en localStorage
  useEffect(() => {
    localStorage.setItem('focusMode', isActive.toString());
  }, [isActive]);

  useEffect(() => {
    if (currentTask) {
      localStorage.setItem('focusCurrentTask', JSON.stringify(currentTask));
    }
  }, [currentTask]);

  const toggleFocusMode = () => {
    setIsActive(!isActive);
  };

  const setTask = (task) => {
    setCurrentTask(task);
  };

  const setTasksList = (taskList) => {
    setTasks(taskList);
  };

  const exitFocusMode = () => {
    setIsActive(false);
  };

  const startFocusOnTask = (task) => {
    setCurrentTask(task);
    setIsActive(true);
  };

  return {
    isActive,
    toggleFocusMode,
    currentTask,
    setCurrentTask: setTask,
    tasks,
    setTasks: setTasksList,
    exitFocusMode,
    startFocusOnTask,
  };
}

/**
 * FocusModeOverlay - Overlay que oscurece la pantalla y muestra solo la tarea actual
 */
export function FocusModeOverlay({ focusMode, onClose }) {
  const { currentTask, exitFocusMode } = focusMode;

  if (!focusMode.isActive) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex items-center justify-center">
      {/* Fondo oscuro con partículas sutiles */}
      <div className="absolute inset-0 bg-gradient-to-br from-black via-[#0F0A1A] to-black" />

      {/* Partículas de fondo */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-mint/30 rounded-full animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${2 + Math.random() * 2}s`,
            }}
          />
        ))}
      </div>

      {/* Tarea actual centrada */}
      <div className="relative z-10 max-w-2xl mx-4 text-center">
        {/* Título de modo concentración */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-rosa mb-2 title-miha">
            🎯 Modo Concentración
          </h1>
          <p className="text-gray-400">
            Enfócate en la tarea actual, Darling
          </p>
        </div>

        {/* Tarjeta de la tarea actual */}
        {currentTask ? (
          <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-md border-2 border-mint/30 rounded-3xl p-8 shadow-[0_0_40px_rgba(127,239,189,0.3)]">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="text-2xl">{currentTask.category === 'trabajo' ? '💼' : currentTask.category === 'estudio' ? '📚' : currentTask.category === 'salud' ? '💪' : '📌'}</span>
              <span className="text-sm text-mint font-medium uppercase">
                {currentTask.category || 'Tarea'}
              </span>
            </div>

            <h2 className="text-2xl font-bold text-white mb-4">
              {currentTask.title}
            </h2>

            {currentTask.description && (
              <p className="text-gray-300 mb-4">
                {currentTask.description}
              </p>
            )}

            {currentTask.start_time && (
              <p className="text-sm text-gray-400">
                ⏰ {currentTask.start_time} - {currentTask.end_time}
              </p>
            )}

            {/* Frase motivacional de Zero Two */}
            <div className="mt-6 p-4 bg-[#0F0A1A]/50 rounded-xl border border-rosa/20">
              <p className="text-rosa italic text-sm">
                "No necesitas ser perfecto para ser valioso, Darling. - Zero Two"
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-4">
              No hay tarea seleccionada. Selecciona una tarea para enfocarte.
            </p>
            <button
              onClick={onClose}
              className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-full font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all card-hover"
            >
              Salir del modo concentración
            </button>
          </div>
        )}

        {/* Botón de salida */}
        <button
          onClick={exitFocusMode}
          className="mt-8 px-4 py-2 text-sm text-gray-400 hover:text-mint transition-colors"
          title="Salir del modo concentración (Esc)"
        >
          ✕ Salir
        </button>
      </div>
    </div>
  );
}

export default useFocusMode;
