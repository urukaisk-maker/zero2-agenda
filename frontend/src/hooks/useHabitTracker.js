import { useState, useEffect } from 'react';

// Hábitos por defecto
const DEFAULT_HABITS = [
  { id: 'water', name: 'Beber agua', emoji: '💧', color: 'mint', target: 8, unit: 'vasos' },
  { id: 'exercise', name: 'Hacer ejercicio', emoji: '💪', color: 'rosa', target: 1, unit: 'sesiones' },
  { id: 'read', name: 'Leer', emoji: '📚', color: 'lilac', target: 30, unit: 'min' },
  { id: 'language', name: 'Estudiar idiomas', emoji: '🌍', color: 'mint', target: 20, unit: 'min' },
  { id: 'skincare', name: 'Cuidado de la piel', emoji: '🌸', color: 'rosa', target: 1, unit: 'rutinas' },
];

// Plantas coleccionables desbloqueadas por rachas
const COLLECTIBLE_PLANTS = [
  { id: 'rose-wind', name: 'Rosa de los Vientos', emoji: '🌪️🌹', minStreak: 7, color: 'lilac' },
  { id: 'cosmic-lily', name: 'Lirio Cósmico', emoji: '🌌🌺', minStreak: 14, color: 'mint' },
  { id: 'kawaii-cactus', name: 'Cactus Kawaii', emoji: '🌵💖', minStreak: 21, color: 'rosa' },
  { id: 'star-blossom', name: 'Flor de Estrella', emoji: '⭐🌸', minStreak: 30, color: 'lilac' },
  { id: 'moon-bloom', name: 'Flor de Luna', emoji: '🌙🌼', minStreak: 50, color: 'mint' },
];

/**
 * useHabitTracker - Hook para gestionar hábitos y el jardín zen
 *
 * @returns {object} Estado y funciones del habit tracker
 */
export function useHabitTracker() {
  const [habits, setHabits] = useState([]);
  const [completedHabits, setCompletedHabits] = useState({});
  const [streaks, setStreaks] = useState({});
  const [unlockedPlants, setUnlockedPlants] = useState([]);
  const [gardenPlants, setGardenPlants] = useState([]);

  // Cargar datos desde localStorage
  useEffect(() => {
    const savedHabits = JSON.parse(localStorage.getItem('habitTracker_habits') || '[]');
    const savedCompleted = JSON.parse(localStorage.getItem('habitTracker_completed') || '{}');
    const savedStreaks = JSON.parse(localStorage.getItem('habitTracker_streaks') || '{}');
    const savedPlants = JSON.parse(localStorage.getItem('habitTracker_unlockedPlants') || '[]');
    const savedGarden = JSON.parse(localStorage.getItem('habitTracker_garden') || '[]');

    setHabits(savedHabits.length > 0 ? savedHabits : DEFAULT_HABITS);
    setCompletedHabits(savedCompleted);
    setStreaks(savedStreaks);
    setUnlockedPlants(savedPlants);
    setGardenPlants(savedGarden.length > 0 ? savedGarden : []);
  }, []);

  // Guardar en localStorage
  useEffect(() => {
    localStorage.setItem('habitTracker_habits', JSON.stringify(habits));
  }, [habits]);

  useEffect(() => {
    localStorage.setItem('habitTracker_completed', JSON.stringify(completedHabits));
  }, [completedHabits]);

  useEffect(() => {
    localStorage.setItem('habitTracker_streaks', JSON.stringify(streaks));
  }, [streaks]);

  useEffect(() => {
    localStorage.setItem('habitTracker_unlockedPlants', JSON.stringify(unlockedPlants));
  }, [unlockedPlants]);

  useEffect(() => {
    localStorage.setItem('habitTracker_garden', JSON.stringify(gardenPlants));
  }, [gardenPlants]);

  // Obtener la fecha actual en formato YYYY-MM-DD
  const today = new Date().toISOString().split('T')[0];

  // Marcar/desmarcar un hábito como completado
  const toggleHabit = (habitId) => {
    const key = `${today}_${habitId}`;
    setCompletedHabits(prev => {
      const newCompleted = { ...prev };
      if (newCompleted[key]) {
        delete newCompleted[key];
      } else {
        newCompleted[key] = true;
      }
      return newCompleted;
    });

    // Actualizar racha
    setStreaks(prev => {
      const newStreaks = { ...prev };
      if (completedHabits[key]) {
        // Se desmarcó, reducir racha
        newStreaks[habitId] = Math.max(0, (newStreaks[habitId] || 0) - 1);
      } else {
        // Se marcó, aumentar racha
        newStreaks[habitId] = (newStreaks[habitId] || 0) + 1;
      }
      return newStreaks;
    });

    // Añadir planta al jardín si se completó
    if (!completedHabits[key]) {
      const habit = habits.find(h => h.id === habitId);
      if (habit) {
        addPlantToGarden(habit);
      }
    }
  };

  // Añadir una planta al jardín
  const addPlantToGarden = (habit) => {
    const newPlant = {
      id: Date.now() + Math.random(),
      habitId: habit.id,
      habitName: habit.name,
      emoji: habit.emoji,
      color: habit.color,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: 40 + Math.random() * 30,
      bloom: false,
      plantedAt: Date.now(),
    };

    setGardenPlants(prev => [...prev, newPlant]);

    // Verificar si se desbloquean plantas coleccionables
    const totalStreaks = Object.values(streaks).reduce((a, b) => a + b, 0);
    COLLECTIBLE_PLANTS.forEach(plant => {
      if (totalStreaks >= plant.minStreak && !unlockedPlants.includes(plant.id)) {
        setUnlockedPlants(prev => [...prev, plant.id]);
      }
    });
  };

  // Verificar si todos los hábitos del día están completados
  const allHabitsCompleted = () => {
    return habits.every(habit => {
      const key = `${today}_${habit.id}`;
      return completedHabits[key];
    });
  };

  // Añadir un nuevo hábito
  const addHabit = (habit) => {
    const newHabit = {
      id: Date.now().toString(),
      name: habit.name,
      emoji: habit.emoji || '✨',
      color: habit.color || 'mint',
      target: habit.target || 1,
      unit: habit.unit || 'veces',
    };
    setHabits(prev => [...prev, newHabit]);
  };

  // Eliminar un hábito
  const removeHabit = (habitId) => {
    setHabits(prev => prev.filter(h => h.id !== habitId));
    setGardenPlants(prev => prev.filter(p => p.habitId !== habitId));
  };

  // Limpiar el jardín
  const clearGarden = () => {
    setGardenPlants([]);
  };

  // Verificar si un hábito está completado hoy
  const isHabitCompleted = (habitId) => {
    const key = `${today}_${habitId}`;
    return !!completedHabits[key];
  };

  // Obtener racha de un hábito
  const getStreak = (habitId) => {
    return streaks[habitId] || 0;
  };

  // Obtener plantas coleccionables desbloqueadas
  const getUnlockedCollectibles = () => {
    return COLLECTIBLE_PLANTS.filter(p => unlockedPlants.includes(p.id));
  };

  return {
    habits,
    completedHabits,
    streaks,
    unlockedPlants,
    gardenPlants,
    addHabit,
    removeHabit,
    toggleHabit,
    isHabitCompleted,
    getStreak,
    allHabitsCompleted,
    addPlantToGarden,
    clearGarden,
    getUnlockedCollectibles,
    COLLECTIBLE_PLANTS,
  };
}

export default useHabitTracker;
