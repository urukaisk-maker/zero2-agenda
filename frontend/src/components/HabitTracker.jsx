import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ZenGarden from './ZenGarden';
import { useHabitTracker } from '../hooks/useHabitTracker';

/**
 * HabitTracker - Panel de hábitos diarios con jardín zen
 *
 * Características:
 * - Hábitos personalizables (beber agua, ejercicio, leer, etc.)
 * - Cada hábito completado florece en el jardín virtual
 * - Rachas y progreso visual
 * - Plantas coleccionables desbloqueadas por rachas
 * - Miha aparece regando cuando completas todos los hábitos
 */
export default function HabitTracker() {
  const {
    habits,
    toggleHabit,
    isHabitCompleted,
    getStreak,
    allHabitsCompleted,
    addHabit,
    removeHabit,
    gardenPlants,
    addPlantToGarden,
    clearGarden,
    getUnlockedCollectibles,
  } = useHabitTracker();

  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitEmoji, setNewHabitEmoji] = useState('✨');
  const [newHabitColor, setNewHabitColor] = useState('mint');

  const today = new Date().toISOString().split('T')[0];
  const allCompleted = allHabitsCompleted();
  const unlockedCollectibles = getUnlockedCollectibles();

  // Añadir nuevo hábito
  const handleAddHabit = () => {
    if (!newHabitName.trim()) return;
    addHabit({
      name: newHabitName,
      emoji: newHabitEmoji,
      color: newHabitColor,
    });
    setNewHabitName('');
    setNewHabitEmoji('✨');
    setNewHabitColor('mint');
    setShowAddHabit(false);
  };

  // Colores disponibles para hábitos
  const COLOR_OPTIONS = [
    { value: 'mint', label: 'Mint', color: 'bg-mint' },
    { value: 'lilac', label: 'Lilac', color: 'bg-lilac' },
    { value: 'rosa', label: 'Rosa', color: 'bg-rosa' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          🌱 Habit Tracker
        </h2>
        <button
          onClick={() => setShowAddHabit(true)}
          className="px-4 py-2 bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] rounded-full font-bold hover:shadow-[0_0_15px_rgba(127,239,189,0.5)] transition-all card-hover"
          title="Añadir hábito"
        >
          + Añadir hábito
        </button>
      </div>

      {/* Estado de completado del día */}
      {allCompleted && habits.length > 0 && (
        <motion.div
          className="p-4 bg-gradient-to-r from-mint/20 to-lilac/20 border border-mint/30 rounded-xl text-center"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
        >
          <p className="text-mint font-bold">
            🎉 ¡Has completado todos los hábitos del día!
          </p>
          <p className="text-sm text-gray-300 mt-1">
            Tu jardín se está iluminando con luciérnagas ✨
          </p>
        </motion.div>
      )}

      {/* Lista de hábitos */}
      <div className="space-y-3">
        {habits.map((habit) => {
          const completed = isHabitCompleted(habit.id);
          const streak = getStreak(habit.id);

          return (
            <motion.div
              key={habit.id}
              className={`p-4 rounded-xl border transition-all card-hover ${
                completed
                  ? 'bg-gradient-to-r from-mint/20 to-lilac/20 border-mint/30'
                  : 'bg-[#1a1a2e]/50 border-lilac/20 hover:border-lilac/50'
              }`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {/* Checkbox personalizado */}
                  <motion.button
                    onClick={() => toggleHabit(habit.id)}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                      completed
                        ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                        : 'bg-[#0F0A1A] border-2 border-lilac'
                    }`}
                    whileHover={{ scale: 1.2 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    {completed && '✓'}
                  </motion.button>

                  {/* Emoji del hábito */}
                  <span className="text-2xl">{habit.emoji}</span>

                  {/* Nombre del hábito */}
                  <div>
                    <span className={`font-medium ${
                      completed ? 'text-mint' : 'text-gray-300'
                    }`}>
                      {habit.name}
                    </span>
                    <div className="text-xs text-gray-500">
                      Objetivo: {habit.target} {habit.unit}
                    </div>
                  </div>
                </div>

                {/* Racha */}
                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <div className="text-xs text-gray-500">Racha</div>
                    <div className={`font-bold ${
                      streak > 0 ? 'text-rosa' : 'text-gray-600'
                    }`}>
                      🔥 {streak}
                    </div>
                  </div>

                  {/* Botón de eliminar */}
                  <button
                    onClick={() => removeHabit(habit.id)}
                    className="text-gray-500 hover:text-rosa transition-colors text-sm"
                    title="Eliminar hábito"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Barra de progreso del hábito */}
              <div className="mt-2 h-2 bg-[#0F0A1A] rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${
                    habit.color === 'mint'
                      ? 'from-mint to-green-400'
                      : habit.color === 'lilac'
                      ? 'from-lilac to-purple-400'
                      : 'from-rosa to-pink-400'
                  } transition-all`}
                  style={{
                    width: completed ? '100%' : '0%',
                  }}
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Jardín zen */}
      <div className="mt-8">
        <h3 className="text-lg font-bold text-lilac mb-4">
          🌸 Mi Jardín Zen
        </h3>
        <ZenGarden
          gardenPlants={gardenPlants}
          allCompleted={allCompleted}
          unlockedCollectibles={unlockedCollectibles}
        />
      </div>

      {/* Plantas coleccionables desbloqueadas */}
      {unlockedCollectibles.length > 0 && (
        <div className="mt-6">
          <h3 className="text-lg font-bold text-rosa mb-3">
            🌟 Plantas Coleccionables
          </h3>
          <div className="flex flex-wrap gap-3">
            {unlockedCollectibles.map((plant) => (
              <motion.div
                key={plant.id}
                className="flex items-center gap-2 px-3 py-2 bg-[#0F0A1A]/50 border border-lilac/30 rounded-lg"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
              >
                <span className="text-xl">{plant.emoji}</span>
                <div>
                  <div className="font-medium text-sm">{plant.name}</div>
                  <div className="text-xs text-gray-500">
                    Racha mínima: {plant.minStreak} días
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Botón para limpiar el jardín */}
      {gardenPlants.length > 0 && (
        <div className="text-center">
          <button
            onClick={clearGarden}
            className="px-4 py-2 text-sm text-gray-400 hover:text-rosa transition-colors card-hover"
            title="Limpiar jardín"
          >
            🧹 Limpiar jardín
          </button>
        </div>
      )}

      {/* Modal para añadir hábito */}
      <AnimatePresence>
        {showAddHabit && (
          <motion.div
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-2xl p-6 max-w-md w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa mb-4">
                ✨ Nuevo Hábito
              </h3>

              <div className="space-y-4">
                {/* Nombre */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">
                    Nombre del hábito
                  </label>
                  <input
                    type="text"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0A1A] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                    placeholder="Ej: Beber agua"
                  />
                </div>

                {/* Emoji */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">
                    Emoji
                  </label>
                  <input
                    type="text"
                    value={newHabitEmoji}
                    onChange={(e) => setNewHabitEmoji(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0A1A] border border-lilac rounded-lg text-center text-2xl focus:outline-none focus:border-mint transition-colors"
                    maxLength="2"
                  />
                </div>

                {/* Color */}
                <div>
                  <label className="block text-sm text-gray-300 mb-1">
                    Color
                  </label>
                  <div className="flex gap-2">
                    {COLOR_OPTIONS.map((color) => (
                      <button
                        key={color.value}
                        onClick={() => setNewHabitColor(color.value)}
                        className={`w-8 h-8 rounded-full ${color.color} ${
                          newHabitColor === color.value
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1a1a2e]'
                            : 'opacity-50'
                        } transition-all`}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddHabit(false)}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAddHabit}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all"
                >
                  Añadir
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
