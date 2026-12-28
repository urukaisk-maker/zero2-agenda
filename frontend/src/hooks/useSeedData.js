import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { format, startOfWeek, eachDayOfInterval, addDays, subDays } from 'date-fns';
import { es } from 'date-fns/locale';
import logger from '../lib/logger';

// Días de la semana en español (lunes = 0)
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// Estados de ánimo de ejemplo
const MOOD_OPTIONS = ['happy', 'tired', 'energetic', 'sad', 'romantic'];

// Contenido de diario de ejemplo personalizado para Miha Casimiro Marín
const SAMPLE_DIARY_ENTRIES = [
  {
    title: 'Bienvenida a tu espacio, Miha ✨',
    content: '<p>Este es tu rincón personal en miha.es: agenda, estudio de peluquería, lookbook, música, proyectos y tu asistente Miha IA siempre lista para ti.</p>',
    mood: 'happy',
  },
  {
    title: 'Inspiración de color y visagismo',
    content: '<p>Anotar las fórmulas que mejor quedan y guardar fotos de cada cambio de look ayuda a construir un portfolio increíble.</p>',
    mood: 'energetic',
  },
  {
    title: 'Momento de calma',
    content: '<p>Entre cita y cita, recuerda respirar hondo, hidratarte y disfrutar de tu música favorita.</p>',
    mood: 'romantic',
  },
];

// Eventos de ejemplo para la semana
const SAMPLE_EVENTS = [
  { title: 'Revisar fórmulas y stock del salón', description: 'Comprobar tintes, matices y tratamientos', category: 'trabajo', priority: 'alta' },
  { title: 'Subir nuevo look a Miha.es', description: 'Foto antes/después para el Lookbook', category: 'trabajo', priority: 'media' },
  { title: 'Momento relax y música', description: 'Desconectar con tu playlist favorita', category: 'personal', priority: 'alta' },
  { title: 'Organizar citas de la semana', description: 'Confirmar horarios y tiempos de coloración', category: 'trabajo', priority: 'alta' },
  { title: 'Practicar nueva técnica de balayage', description: 'Prueba de matiz y cuidado capilar', category: 'estudio', priority: 'media' },
  { title: 'Cuidarme y estirar espalda', description: '20 minutos de bienestar después del salón', category: 'salud', priority: 'baja' },
  { title: 'Planificar la próxima semana', description: 'Revisar metas en Proyectos', category: 'personal', priority: 'media' },
];

// Receta mock para el día actual
const MOCK_RECIPE_ID = 716429; // ID de Spoonacular (Tortilla de patatas)

// Bandera persistente por usuario: una vez sembrado (o si ya tenía datos),
// nunca se vuelve a sembrar, aunque la usuaria borre después todos sus
// eventos. Antes la única señal era events==0, así que borrar la agenda
// resucitaba los datos de ejemplo en el siguiente login.
export function seedFlagKey(userId) {
  return `miha:seeded:${userId}`;
}

function hasSeedFlag(userId) {
  try {
    return localStorage.getItem(seedFlagKey(userId)) === '1';
  } catch {
    return false;
  }
}

function markSeeded(userId) {
  try {
    localStorage.setItem(seedFlagKey(userId), '1');
  } catch {
    /* almacenamiento no disponible: se reintentará en el próximo login */
  }
}

export function clearSeedFlag(userId) {
  try {
    localStorage.removeItem(seedFlagKey(userId));
  } catch {
    /* ignorar */
  }
}

/**
 * Hook que ejecuta el seeding automático después del primer login.
 * Verifica si el usuario tiene datos; si no, inserta datos de ejemplo.
 *
 * @param {object} user - El usuario autenticado
 * @returns {object} { hasSeeded, isSeeding, error }
 */
// Evitar doble seeding concurrente (e.g. React.StrictMode)
const activeSeedUsers = new Set();

export function useSeedData(user) {
  const [hasSeeded, setHasSeeded] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState(null);
  // Un intento por usuario por sesión: evita bucles de reintento si la API
  // falla, y permite seedear a otro usuario tras logout/login en el mismo SPA
  // (antes el estado era global y el segundo usuario nunca seedeaba).
  const attemptedRef = useRef(null);

  const checkAndSeed = useCallback(async () => {
    // Ojo: no usar `hasSeeded` en la guardia — es estado global del provider
    // y bloquearía el seed de un segundo usuario tras logout/login.
    if (!user || isSeeding) return;
    if (attemptedRef.current === user.id) return;
    if (activeSeedUsers.has(user.id)) return;

    // Bandera persistente: si ya se sembró en este navegador, no hacer
    // nada (ni consultar Supabase), aunque ahora events==0.
    if (hasSeedFlag(user.id)) {
      attemptedRef.current = user.id;
      setHasSeeded(true);
      return;
    }

    if (!supabase) {
      attemptedRef.current = user.id;
      setHasSeeded(true);
      return;
    }

    attemptedRef.current = user.id;
    activeSeedUsers.add(user.id);
    setIsSeeding(true);
    setError(null);

    try {
      // Verificar si ya tiene datos (eventos, diario, meal_plan)
      const { count: eventCount, error: eventError } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      if (eventError) throw eventError;

      // Si ya tiene eventos, no seedear (y marcar la bandera para no
      // volver a consultar ni resembrar si luego borra todo)
      if (eventCount > 0) {
        markSeeded(user.id);
        setHasSeeded(true);
        setIsSeeding(false);
        return;
      }

      // === 1. Insertar 5 entradas de diario de ejemplo ===
      const today = new Date();
      const diaryEntries = SAMPLE_DIARY_ENTRIES.map((entry, index) => ({
        user_id: user.id,
        title: entry.title,
        content: entry.content,
        mood: entry.mood,
        date: format(subDays(today, index), 'yyyy-MM-dd'),
        created_at: subDays(today, index).toISOString(),
      }));

      const { error: diaryError } = await supabase
        .from('diary_entries')
        .insert(diaryEntries);

      if (diaryError) throw diaryError;

      // === 2. Insertar 7 eventos de muestra para la semana en curso ===
      const weekStart = startOfWeek(today, { weekStartsOn: 1 }); // Lunes
      const weekDays = eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) });

      const events = weekDays.map((day, index) => {
        const sample = SAMPLE_EVENTS[index % SAMPLE_EVENTS.length];
        const dateStr = format(day, 'yyyy-MM-dd');
        const hour = 9 + (index * 2);
        const startHour = hour < 24 ? hour : 23;
        const endHour = startHour + 1;

        return {
          user_id: user.id,
          title: sample.title,
          description: sample.description,
          date: dateStr,
          start_time: `${String(startHour).padStart(2, '0')}:00`,
          end_time: `${String(endHour).padStart(2, '0')}:00`,
          category: sample.category,
          priority: sample.priority,
          reminder: false,
          completed: index < 2, // Las primeras 2 ya están completadas
          recurring: false,
          created_at: day.toISOString(),
        };
      });

      const { error: eventsError } = await supabase
        .from('events')
        .insert(events);

      if (eventsError) throw eventsError;

      // === 3. Insertar receta planificada para el día actual ===
      const todayDayName = WEEKDAY_NAMES[today.getDay() === 0 ? 6 : today.getDay() - 1];

      const { error: mealPlanError } = await supabase
        .from('meal_plan')
        .insert({
          user_id: user.id,
          day: todayDayName,
          recipe_id: MOCK_RECIPE_ID,
          created_at: today.toISOString(),
        });

      if (mealPlanError) throw mealPlanError;

      // === 4. Insertar hábitos de ejemplo ===
      const sampleHabits = [
        { title: 'Beber agua', description: 'Beber 8 vasos de agua al día', streak: 3, completed: false },
        { title: 'Ejercicio matutino', description: '30 minutos de ejercicio', streak: 5, completed: false },
        { title: 'Escribir en el diario', description: 'Reflexionar sobre el día', streak: 2, completed: false },
      ];

      const habits = sampleHabits.map(habit => ({
        user_id: user.id,
        ...habit,
        created_at: today.toISOString(),
      }));

      const { error: habitsError } = await supabase
        .from('habits')
        .insert(habits);

      if (habitsError) throw habitsError;

      // === 5. Insertar misiones de ejemplo ===
      const sampleMissions = [
        { title: 'Completar 5 tareas hoy', description: 'Marca todas las tareas de hoy como completadas', points: 50, completed: false },
        { title: 'Escribir en el diario', description: 'Añade una entrada al diario', points: 30, completed: false },
        { title: 'Planificar comidas', description: 'Planifica al menos un día de comidas', points: 40, completed: false },
      ];

      const missions = sampleMissions.map(mission => ({
        user_id: user.id,
        ...mission,
        created_at: today.toISOString(),
      }));

      const { error: missionsError } = await supabase
        .from('missions')
        .insert(missions);

      if (missionsError) throw missionsError;

      markSeeded(user.id);
      setHasSeeded(true);
      logger.info('[useSeedData] Seeding completado para el usuario:', user.id);
    } catch (err) {
      logger.error('[useSeedData] Error durante el seeding:', err);
      setError(err.message || 'Error desconocido durante el seeding');
    } finally {
      activeSeedUsers.delete(user.id);
      setIsSeeding(false);
    }
  }, [user, hasSeeded, isSeeding]);

  useEffect(() => {
    if (user) {
      checkAndSeed();
    }
  }, [user, checkAndSeed]);

  return { hasSeeded, isSeeding, error };
}

export default useSeedData;
