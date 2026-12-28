import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, subDays, startOfWeek, eachDayOfInterval, parseISO, differenceInHours } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { useTheme } from './ThemeSystem';
import { useMiha } from './MihaPet';
import logger from '../lib/logger';

// Mini-rutinas de estiramientos (2 minutos cada una)
const STRETCH_ROUTINES = [
  {
    id: 'wings',
    name: 'Estirar las alas',
    description: '¡Estira las alas, piloto!',
    duration: 120,
    steps: [
      { time: 0, instruction: 'Levanta los brazos por encima de la cabeza', emoji: '👐' },
      { time: 20, instruction: 'Gira las manos hacia afuera, como alas de mariposa', emoji: '🦋' },
      { time: 40, instruction: 'Inclina a la derecha, siente el estiramiento', emoji: '➡️' },
      { time: 60, instruction: 'Inclina a la izquierda, siente el estiramiento', emoji: '⬅️' },
      { time: 80, instruction: 'Gira los hombros hacia atrás', emoji: '🔄' },
      { time: 100, instruction: 'Respira hondo, relaja los hombros', emoji: '🌬️' },
    ],
    mihaMessage: '¡Estira las alas, piloto! Miha te espera con energía renovada',
  },
  {
    id: 'neck',
    name: 'Relajación cervical',
    description: 'Alivia la tensión del cuello',
    duration: 120,
    steps: [
      { time: 0, instruction: 'Inclina la cabeza hacia la derecha', emoji: '➡️' },
      { time: 20, instruction: 'Inclina la cabeza hacia la izquierda', emoji: '⬅️' },
      { time: 40, instruction: 'Gira la cabeza lentamente hacia adelante', emoji: '🔽' },
      { time: 60, instruction: 'Levanta la mirada hacia el techo', emoji: '🔼' },
      { time: 80, instruction: 'Haz círculos con la barbilla', emoji: '🔄' },
      { time: 100, instruction: 'Respira profundamente y relaja', emoji: '🌬️' },
    ],
    mihaMessage: 'El cuello cargado de penas se aligera con un estiramiento, Darling',
  },
  {
    id: 'breathing',
    name: 'Respiración de energía',
    description: 'Recarga tu energía con respiración consciente',
    duration: 120,
    steps: [
      { time: 0, instruction: 'Respira por la nariz contando hasta 4', emoji: '👃' },
      { time: 20, instruction: 'Retén la respiración contando hasta 4', emoji: '⏸️' },
      { time: 40, instruction: 'Exhala por la boca contando hasta 6', emoji: '👄' },
      { time: 60, instruction: 'Repite 3 ciclos más', emoji: '🔁' },
      { time: 100, instruction: 'Siente la energía fluir por tu cuerpo', emoji: '⚡' },
    ],
    mihaMessage: 'La respiración es la llama que enciende tu espíritu, piloto',
  },
];

// Recetas reconfortantes para días grises
const COMFORT_RECIPES = [
  { id: 1, name: 'Sopa de fideos con huevo', emoji: '🍜', time: '15 min', mood: 'triste' },
  { id: 2, name: 'Té de manzanilla con miel', emoji: '🍵', time: '5 min', mood: 'cansado' },
  { id: 3, name: 'Pan de plátano', emoji: '🍌', time: '30 min', mood: 'triste' },
  { id: 4, name: 'Batido de frutas', emoji: '🥤', time: '10 min', mood: 'cansado' },
  { id: 5, name: 'Muffins de avena', emoji: ' 🧁', time: '25 min', mood: 'triste' },
];

// Preguntas de gratitud para journaling guiado
const GRATITUDE_QUESTIONS = [
  '¿Qué pequeña cosa te hizo sonreír hoy?',
  '¿Quién en tu vida te apoya incondicionalmente?',
  '¿Qué logro pequeño puedes celebrar hoy?',
  '¿Qué belleza natural observaste hoy?',
  '¿Qué aprendiste de una dificultad reciente?',
  '¿Qué te hace sentir seguro/a?',
  '¿Qué gesto amable recibiste hoy?',
  '¿Qué te hace sentir agradecido/a por tu cuerpo?',
];

// Duración de la meditación
const MEDITATION_DURATION = 300; // 5 minutos

// Mensajes de Miha para el sueño
const SLEEP_MESSAGES = [
  'Duerme bien, piloto. Mañana es otro día para brillar',
  'Las estrellas te observan mientras descansas, Darling',
  'Tu cuerpo necesita recargar energía para la próxima misión',
  'El sueño es el mejor combustible para el espíritu',
  'Descansa, que Miha vigila mientras sueñas',
];

export default function WellnessCenter({ user, miha: propMiha }) {
  const internalMiha = useMiha();
  const miha = propMiha || internalMiha;
  const [activeSection, setActiveSection] = useState('pauses'); // 'pauses', 'mood', 'meditation', 'sleep'
  const [showStretch, setShowStretch] = useState(false);
  const [currentRoutine, setCurrentRoutine] = useState(null);
  const [stretchTime, setStretchTime] = useState(0);
  const [stretchActive, setStretchActive] = useState(false);
  const [showMeditation, setShowMeditation] = useState(false);
  const [meditationTime, setMeditationTime] = useState(0);
  const [meditationActive, setMeditationActive] = useState(false);
  const [sleepEntries, setSleepEntries] = useState([]);
  const [sleepHours, setSleepHours] = useState(7);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [sleepDate, setSleepDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showGratitude, setShowGratitude] = useState(false);
  const [gratitudeAnswer, setGratitudeAnswer] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [showMoodSuggestion, setShowMoodSuggestion] = useState(false);
  const [moodSuggestion, setMoodSuggestion] = useState(null);
  const stretchIntervalRef = useRef(null);
  const meditationIntervalRef = useRef(null);
  const { theme, setTheme } = useTheme();

  // Cargar datos de sueño
  useEffect(() => {
    if (user) {
      loadSleepData();
    }
  }, [user]);

  // Verificar pausas activas periódicamente
  useEffect(() => {
    const interval = setInterval(() => {
      checkForBreakReminder();
    }, 60000); // Cada minuto

    return () => clearInterval(interval);
  }, []);

  // Limpiar intervals al desmontar
  useEffect(() => {
    return () => {
      if (stretchIntervalRef.current) clearInterval(stretchIntervalRef.current);
      if (meditationIntervalRef.current) clearInterval(meditationIntervalRef.current);
    };
  }, []);

  const loadSleepData = async () => {
    if (!user || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('sleep')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (error) throw error;
      setSleepEntries(data || []);
    } catch (error) {
      logger.error('Error cargando datos de sueño:', error);
    }
  };

  const checkForBreakReminder = () => {
    // Simular detección de inactividad (en una app real usaría timestamps)
    const lastActivity = localStorage.getItem('lastActivity');
    const now = Date.now();
    const lastActivityTime = lastActivity ? parseInt(lastActivity) : now;
    const minutesSince = (now - lastActivityTime) / 60000;

    if (minutesSince > 45 && minutesSince < 47) {
      // Recordatorio de pausa
      const randomRoutine = STRETCH_ROUTINES[Math.floor(Math.random() * STRETCH_ROUTINES.length)];
      miha.setHappy(randomRoutine.mihaMessage);
    }
  };

  // Iniciar rutina de estiramiento
  const startStretch = (routine) => {
    setCurrentRoutine(routine);
    setStretchTime(0);
    setStretchActive(true);
    setShowStretch(true);
    miha.setHappy(routine.mihaMessage);

    stretchIntervalRef.current = setInterval(() => {
      setStretchTime(prev => {
        if (prev >= routine.duration) {
          clearInterval(stretchIntervalRef.current);
          setStretchActive(false);
          miha.setHappy('¡Buen trabajo, piloto! ¿Te sientes mejor?');
          return routine.duration;
        }
        return prev + 1;
      });
    }, 1000);
  };

  // Iniciar meditación
  const startMeditation = () => {
    setShowMeditation(true);
    setMeditationTime(0);
    setMeditationActive(true);

    // Activar tema Strelizia
    setTheme('strelizia');
    miha.setIdle('Entrando en la cápsula Strelizia... respira hondo, Darling');

    meditationIntervalRef.current = setInterval(() => {
      setMeditationTime(prev => {
        if (prev >= MEDITATION_DURATION) {
          clearInterval(meditationIntervalRef.current);
          setMeditationActive(false);
          miha.setHappy('La meditación ha terminado. Te sientes en paz, piloto');
          return MEDITATION_DURATION;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const stopMeditation = () => {
    if (meditationIntervalRef.current) clearInterval(meditationIntervalRef.current);
    setMeditationActive(false);
    setShowMeditation(false);
    setTheme('agenda-miha');
  };

  // Guardar registro de sueño
  const saveSleep = async () => {
    if (!user) return;
    if (!supabase) {
      miha.setHappy('¡Sueño registrado localmente! Miha te desea dulces sueños');
      return;
    }
    try {
      const { error } = await supabase
        .from('sleep')
        .upsert({
          user_id: user.id,
          date: sleepDate,
          hours: sleepHours,
          quality: sleepQuality,
          createdAt: new Date().toISOString(),
        }, { on: ['user_id', 'date'] });

      if (error) throw error;
      loadSleepData();
      miha.setHappy('¡Gracias por registrar tu sueño! Miha te desea dulces sueños');
    } catch (error) {
      logger.error('Error guardando sueño:', error);
    }
  };

  // Verificar estado de ánimo y sugerir bienestar
  const checkMoodAndSuggest = async () => {
    if (!user || !supabase) return;
    try {
      // Obtener las últimas 7 entradas del diario
      const { data, error } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(7);

      if (error) throw error;

      const sadMoods = ['triste', 'cansado', 'sad', 'tired'];
      const recentMoods = data || [];
      const sadCount = recentMoods.filter(e => sadMoods.includes(e.mood)).length;

      if (sadCount >= 3) {
        // Sugerir bienestar
        const randomRecipe = COMFORT_RECIPES[Math.floor(Math.random() * COMFORT_RECIPES.length)];
        const randomQuestion = GRATITUDE_QUESTIONS[Math.floor(Math.random() * GRATITUDE_QUESTIONS.length)];
        const randomSleepMsg = SLEEP_MESSAGES[Math.floor(Math.random() * SLEEP_MESSAGES.length)];

        setMoodSuggestion({
          recipe: randomRecipe,
          question: randomQuestion,
          sleepMsg: randomSleepMsg,
          sadDays: sadCount,
        });
        setShowMoodSuggestion(true);
        miha.setConcerned(`He notado ${sadCount} días grises... Miha quiere ayudarte`);
      } else {
        miha.setHappy('¡Tu ánimo se ve bien, Darling! Sigue así');
      }
    } catch (error) {
      logger.error('Error verificando estado de ánimo:', error);
    }
  };

  // Guardar respuesta de gratitud
  const saveGratitude = () => {
    if (!gratitudeAnswer.trim()) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    localStorage.setItem(`gratitude_${today}`, gratitudeAnswer);
    setShowGratitude(false);
    setGratitudeAnswer('');
    miha.setHappy('Gracias por compartir, Darling. La gratitud nutre el alma');
  };

  // Formatear tiempo
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Calcular promedio de sueño
  const getSleepStats = () => {
    if (sleepEntries.length === 0) return { avgHours: 0, avgQuality: 0, streak: 0 };

    const recent = sleepEntries.slice(0, 7);
    const avgHours = recent.reduce((sum, s) => sum + (s.hours || 0), 0) / recent.length;
    const avgQuality = recent.reduce((sum, s) => sum + (s.quality || 0), 0) / recent.length;

    // Calcular racha de días con registro
    let streak = 0;
    const today = format(new Date(), 'yyyy-MM-dd');
    for (let i = 0; i < 30; i++) {
      const date = format(new Date(Date.now() - i * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');
      const hasEntry = sleepEntries.some(s => s.date === date);
      if (hasEntry) streak++;
      else if (date !== today) break;
    }

    return { avgHours, avgQuality, streak };
  };

  const sleepStats = getSleepStats();

  // Obtener paso actual de la rutina
  const getCurrentStep = () => {
    if (!currentRoutine) return null;
    return currentRoutine.steps.find(s => s.time <= stretchTime) || currentRoutine.steps[0];
  };

  const currentStep = getCurrentStep();

  return (
    <div className="space-y-6">
      {/* Header con navegación por secciones */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          🌿 Centro de Bienestar
        </h2>
        <div className="flex gap-2">
          <motion.button
            onClick={() => setActiveSection('pauses')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
              activeSection === 'pauses'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
            }`}
          >
            ☕ Pausas activas
          </motion.button>
          <motion.button
            onClick={() => setActiveSection('mood')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
              activeSection === 'mood'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
            }`}
          >
            🧠 Bienestar emocional
          </motion.button>
          <motion.button
            onClick={() => setActiveSection('meditation')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
              activeSection === 'meditation'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
            }`}
          >
            🧘 Meditación
          </motion.button>
          <motion.button
            onClick={() => setActiveSection('sleep')}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
              activeSection === 'sleep'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
                : 'bg-[#1a1a2e] text-gray-400 hover:text-white'
            }`}
          >
            🌙 Ciclo de sueño
          </motion.button>
        </div>
      </div>

      {/* ===== PAUSAS ACTIVAS ===== */}
      {activeSection === 'pauses' && (
        <motion.div
          key="pauses"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4 mb-4">
            <p className="text-gray-300 text-sm">
              Miha te recordará pausas activas cada 45 minutos de trabajo.
              Cada rutina dura 2 minutos y te ayuda a recargar energía.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STRETCH_ROUTINES.map(routine => (
              <motion.div
                key={routine.id}
                className="bg-gradient-to-br from-[#1a1a2e]/50 to-[#2a1a3e]/50 border border-lilac/30 rounded-xl p-4 card-hover"
                whileHover={{ scale: 1.03 }}
              >
                <div className="text-3xl mb-3">{routine.id === 'wings' ? '🦋' : routine.id === 'neck' ? '🤸' : '🌬️'}</div>
                <h3 className="text-lg font-bold text-rosa mb-1">{routine.name}</h3>
                <p className="text-sm text-gray-400 mb-3">{routine.description}</p>
                <p className="text-xs text-gray-500 mb-3">Duración: {routine.duration / 60} min</p>
                <motion.button
                  onClick={() => startStretch(routine)}
                  className="w-full px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  🧘‍♀️ Comenzar
                </motion.button>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* ===== BIENESTAR EMOCIONAL ===== */}
      {activeSection === 'mood' && (
        <motion.div
          key="mood"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          <div className="space-y-4">
            <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
              <p className="text-gray-300 text-sm mb-4">
                Analiza tus últimas entradas del diario para detectar patrones de estado de ánimo.
                Si detecta varios días grises, sugiere automáticamente cuidado personal.
              </p>
              <motion.button
                onClick={checkMoodAndSuggest}
                className="px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                🔍 Analizar estado de ánimo
              </motion.button>
            </div>

            <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
              <h3 className="text-lg font-bold text-rosa mb-3">📝 Journaling guiado</h3>
              <p className="text-sm text-gray-400 mb-3">
                Responde preguntas de gratitud para cultivar bienestar emocional.
              </p>
              <motion.button
                onClick={() => {
                  const randomQ = GRATITUDE_QUESTIONS[Math.floor(Math.random() * GRATITUDE_QUESTIONS.length)];
                  setCurrentQuestion(randomQ);
                  setShowGratitude(true);
                }}
                className="px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-rosa transition-all card-hover"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                💭 Pregunta de gratitud
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}

      {/* ===== MEDITACIÓN GUIADA ===== */}
      {activeSection === 'meditation' && (
        <motion.div
          key="meditation"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 border-2 border-mint/30 rounded-2xl p-6 text-center">
            <div className="text-5xl mb-4">🧘‍♀️</div>
            <h3 className="text-xl font-bold text-rosa mb-2">
              Meditación guiada con Zero Two
            </h3>
            <p className="text-gray-300 text-sm mb-4">
              Sesión de respiración de 5 minutos. El fondo se convertirá en el
              interior de Strelizia y una voz suave te guiará.
            </p>
            <p className="text-xs text-gray-400 mb-6">
              Duración: {MEDITATION_DURATION / 60} minutos
            </p>
            <motion.button
              onClick={startMeditation}
              className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-full font-bold text-lg hover:shadow-[0_0-20px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              🚀 Entrar en la cápsula Strelizia
            </motion.button>
          </div>
        </motion.div>
      )}

      {/* ===== CICLO DE SUEÑO ===== */}
      {activeSection === 'sleep' && (
        <motion.div
          key="sleep"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          <div className="space-y-6">
            {/* Estadísticas de sueño */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4 text-center">
                <div className="text-2xl mb-1">😴</div>
                <div className="text-xl font-bold text-mint">
                  {sleepStats.avgHours.toFixed(1)}h
                </div>
                <div className="text-xs text-gray-400">Promedio semanal</div>
              </div>
              <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4 text-center">
                <div className="text-2xl mb-1">⭐</div>
                <div className="text-xl font-bold text-rosa">
                  {sleepStats.avgQuality.toFixed(1)}/5
                </div>
                <div className="text-xs text-gray-400">Calidad promedio</div>
              </div>
              <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4 text-center">
                <div className="text-2xl mb-1">🔥</div>
                <div className="text-xl font-bold text-lilac">
                  {sleepStats.streak}
                </div>
                <div className="text-xs text-gray-400">Días registrados</div>
              </div>
            </div>

            {/* Registro de sueño */}
            <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
              <h3 className="text-lg font-bold text-rosa mb-4">📝 Registrar sueño</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={sleepDate}
                    onChange={(e) => setSleepDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white text-sm focus:outline-none focus:border-rosa"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Horas</label>
                  <input
                    type="range"
                    min="0"
                    max="12"
                    step="0.5"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(parseFloat(e.target.value))}
                    className="w-full"
                  />
                  <div className="text-center text-sm text-gray-300">{sleepHours}h</div>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Calidad</label>
                  <div className="flex gap-1 justify-center">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        onClick={() => setSleepQuality(star)}
                        className={`text-lg transition-colors ${
                          star <= sleepQuality ? 'text-rosa' : 'text-gray-600'
                        }`}
                      >
                        ⭐
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-end">
                  <motion.button
                    onClick={saveSleep}
                    className="w-full px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    💾 Guardar
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Consejos de Miha */}
            <div className="bg-gradient-to-r from-mint/10 to-rosa/10 border border-mint/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <span className="text-2xl">🌸</span>
                <div>
                  <p className="text-rosa font-medium mb-1">Consejo de Miha:</p>
                  <p className="text-sm text-gray-300">
                    {sleepStats.avgHours < 6
                      ? 'Duermes menos de lo recomendado, piloto. Intenta acostarte 30 minutos antes.'
                      : sleepStats.avgHours > 9
                      ? 'Duermes bastante, ¡pero no te excedas! El sueño de calidad es mejor que cantidad.'
                      : '¡Tu sueño es ideal, Darling! Continúa así.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Historial de sueño */}
            {sleepEntries.length > 0 && (
              <div className="bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-4">
                <h3 className="text-lg font-bold text-rosa mb-3">📊 Historial</h3>
                <div className="space-y-2">
                  {sleepEntries.slice(0, 7).map(entry => (
                    <div
                      key={entry.id}
                      className="flex justify-between items-center p-2 bg-[#0f0f23]/30 rounded-lg"
                    >
                      <span className="text-sm text-gray-300">
                        {format(parseISO(entry.date), 'EEEE d', { locale: es })}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-400">{entry.hours}h</span>
                        <div className="flex">
                          {[1, 2, 3, 4, 5].map(star => (
                            <span
                              key={star}
                              className={`text-xs ${star <= entry.quality ? 'text-rosa' : 'text-gray-600'}`}
                            >
                              ⭐
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ===== MODAL: RUTINA DE ESTIRAMIENTO ===== */}
      <AnimatePresence>
        {showStretch && currentRoutine && (
          <motion.div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/50 rounded-3xl p-8 max-w-md w-full mx-4 relative overflow-hidden"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              {/* Fondo con partículas de energía */}
              <div className="absolute inset-0 opacity-20 pointer-events-none">
                {Array.from({ length: 20 }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute w-1 h-1 bg-mint rounded-full animate-pulse"
                    style={{
                      left: `${Math.random() * 100}%`,
                      top: `${Math.random() * 100}%`,
                      animationDelay: `${Math.random() * 3}s`,
                    }}
                  />
                ))}
              </div>

              {/* Header */}
              <div className="text-center mb-6 relative z-10">
                <h3 className="text-xl font-bold text-rosa mb-2">{currentRoutine.name}</h3>
                <p className="text-gray-300 text-sm mb-2">{currentRoutine.description}</p>

                {/* Temporizador */}
                <div className="text-3xl font-bold text-mint my-4">
                  {formatTime(currentRoutine.duration - stretchTime)}
                </div>

                {/* Barra de progreso */}
                <div className="w-full h-2 bg-[#0f0f23] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-mint to-rosa transition-all duration-1000"
                    style={{ width: `${(stretchTime / currentRoutine.duration) * 100}%` }}
                  />
                </div>
              </div>

              {/* Paso actual */}
              {currentStep && (
                <motion.div
                  className="text-center mb-6 relative z-10"
                  key={currentStep.time}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                >
                  <div className="text-4xl mb-3">{currentStep.emoji}</div>
                  <p className="text-gray-200 font-medium">{currentStep.instruction}</p>
                </motion.div>
              )}

              {/* Mensaje de Miha */}
              <div className="bg-[#0F0A1A]/50 border border-rosa/20 rounded-xl p-3 mb-4 relative z-10">
                <p className="text-rosa text-sm italic text-center">
                  "{currentRoutine.mihaMessage}"
                </p>
              </div>

              {/* Botón de cerrar */}
              <div className="text-center relative z-10">
                <motion.button
                  onClick={() => {
                    if (stretchIntervalRef.current) clearInterval(stretchIntervalRef.current);
                    setShowStretch(false);
                    setStretchActive(false);
                  }}
                  className="px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {stretchActive ? '⏹️ Detener' : '✕ Cerrar'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MODAL: MEDITACIÓN EN STRELIZIA ===== */}
      <AnimatePresence>
        {showMeditation && (
          <motion.div
            className="fixed inset-0 bg-black/95 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Fondo de Strelizia (interior de la nave) */}
            <div className="absolute inset-0">
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a1a] via-[#1a1a3e] to-[#0a0a1a]" />
              {/* Panel de control de Strelizia */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-80 h-80">
                  {/* Hexágono central */}
                  <div className="absolute inset-0 border-2 border-mint/30 rounded-3xl transform rotate-45 flex items-center justify-center">
                    <div className="w-60 h-60 border border-lilac/20 rounded-2xl transform -rotate-45 flex items-center justify-center">
                      <div className="text-center">
                        <div className="text-4xl mb-4">⚡</div>
                        <div className="text-mint font-bold text-xl">
                          {formatTime(MEDITATION_DURATION - meditationTime)}
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* Luces de la nave */}
                  {Array.from({ length: 12 }).map((_, i) => {
                    const angle = (i / 12) * Math.PI * 2;
                    const x = Math.cos(angle) * 140;
                    const y = Math.sin(angle) * 140;
                    return (
                      <div
                        key={i}
                        className="absolute w-2 h-2 bg-rosa rounded-full animate-pulse"
                        style={{
                          left: `calc(50% + ${x}px)`,
                          top: `calc(50% + ${y}px)`,
                          animationDelay: `${i * 0.2}s`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Contenido de meditación */}
            <div className="relative z-10 text-center text-white max-w-md">
              <h3 className="text-2xl font-bold text-rosa mb-4 title-miha">
                🧘 Meditación guiada
              </h3>

              {/* Instrucción actual */}
              <div className="bg-[#0F0A1A]/50 border border-mint/30 rounded-2xl p-6 mb-6">
                <p className="text-lg text-gray-200 mb-4">
                  {meditationTime < 30
                    ? 'Siéntate cómodamente, piloto. Cierra los ojos.'
                    : meditationTime < 60
                    ? 'Respira por la nariz... lentamente...'
                    : meditationTime < 120
                    ? 'Exhala por la boca... suelta el estrés.'
                    : meditationTime < 180
                    ? 'Siente la energía fluir por tu cuerpo...'
                    : meditationTime < 240
                    ? 'Las estrellas brillan en tu interior...'
                    : 'Estás en paz, Darling. Eres infinito.'}
                </p>
                <div className="text-mint text-sm">
                  {Math.floor(meditationTime / 60)}:{(meditationTime % 60).toString().padStart(2, '0')} / 5:00
                </div>
              </div>

              {/* Barra de progreso */}
              <div className="w-full h-2 bg-[#0f0f23] rounded-full overflow-hidden mb-6">
                <div
                  className="h-full bg-gradient-to-r from-mint to-rosa transition-all duration-1000"
                  style={{ width: `${(meditationTime / MEDITATION_DURATION) * 100}%` }}
                />
              </div>

              {/* Botón de salida */}
              <motion.button
                onClick={stopMeditation}
                className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-full font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {meditationActive ? '⏹️ Salir de la cápsula' : '✕ Cerrar'}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MODAL: JOURNALING GUIADO ===== */}
      <AnimatePresence>
        {showGratitude && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-3xl p-8 max-w-lg w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa mb-4">💭 Pregunta de gratitud</h3>
              <p className="text-gray-300 mb-6">{currentQuestion}</p>
              <textarea
                value={gratitudeAnswer}
                onChange={(e) => setGratitudeAnswer(e.target.value)}
                placeholder="Escribe tu respuesta aquí..."
                className="w-full h-32 px-4 py-3 bg-[#0f0f23] border border-lilac rounded-xl text-gray-200 resize-none focus:outline-none focus:border-rosa transition-colors"
                style={{ fontFamily: 'Caveat, cursive', fontSize: '15px' }}
              />
              <div className="flex gap-3 mt-4">
                <motion.button
                  onClick={saveGratitude}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  💾 Guardar
                </motion.button>
                <motion.button
                  onClick={() => setShowGratitude(false)}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Cancelar
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MODAL: SUGERENCIA DE BIENESTAR ===== */}
      <AnimatePresence>
        {showMoodSuggestion && moodSuggestion && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/50 rounded-3xl p-8 max-w-lg w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <div className="text-center mb-6">
                <div className="text-5xl mb-4">🌸</div>
                <h3 className="text-xl font-bold text-rosa">
                  Miha detectó días grises...
                </h3>
                <p className="text-gray-300 text-sm mt-2">
                  Has tenido {moodSuggestion.sadDays} días con estado de ánimo bajo.
                  Miha quiere ayudarte:
                </p>
              </div>

              <div className="space-y-4">
                {/* Receta reconfortante */}
                <div className="bg-[#0F0A1A]/50 border border-rosa/20 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{moodSuggestion.recipe.emoji}</span>
                    <div>
                      <p className="text-rosa font-medium">Receta reconfortante</p>
                      <p className="text-sm text-gray-300">
                        {moodSuggestion.recipe.name} ({moodSuggestion.recipe.time})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pregunta de gratitud */}
                <div className="bg-[#0F0A1A]/50 border border-lilac/20 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">💭</span>
                    <div>
                      <p className="text-lilac font-medium">Journaling guiado</p>
                      <p className="text-sm text-gray-300">{moodSuggestion.question}</p>
                    </div>
                  </div>
                </div>

                {/* Consejo de sueño */}
                <div className="bg-[#0F0A1A]/50 border border-mint/20 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">🌙</span>
                    <div>
                      <p className="text-mint font-medium">Consejo de Miha</p>
                      <p className="text-sm text-gray-300">{moodSuggestion.sleepMsg}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 text-center">
                <motion.button
                  onClick={() => {
                    setShowMoodSuggestion(false);
                    setShowGratitude(true);
                    setCurrentQuestion(moodSuggestion.question);
                  }}
                  className="px-6 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-10px_rgba(244,114,182,0.5)] transition-all card-hover btn-animated"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  💭 Escribir gratitud
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
