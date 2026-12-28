import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format, startOfWeek, eachDayOfInterval, addDays, parse, isValid, addMinutes } from 'date-fns';
import { es } from 'date-fns/locale';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useMiha } from '../components/MihaPet';
import HabitTracker from '../components/HabitTracker';
import AnimeList from '../components/AnimeList';
import WellnessCenter from '../components/WellnessCenter';
import KlaxoCoins from '../components/KlaxoCoins';
import { readLS } from '../lib/safeStorage';
import logger from '../lib/logger';

// 10 frases icónicas de Zero Two
const ZERO_TWO_PHRASES = [
  "Si vas a vivir, viviré contigo. - Zero Two",
  "No necesitas ser perfecto para ser valioso, Darling. - Zero Two",
  "Cada día es una nueva oportunidad para brillar. - Zero Two",
  "El miedo es solo un sentimiento. Tú eres más fuerte. - Zero Two",
  "Hazlo con pasión, o no lo hagas. - Zero Two",
  "Tu potencial es infinito, Darling. - Zero Two",
  "La vida es bella, pero también es dura. Pero tú puedes con ella. - Zero Two",
  "¿Qué tal si hoy es el día en que decides ser feliz? - Zero Two",
  "No importa cuántas veces caigas, siempre puedes levantarte. - Zero Two",
  "Eres mi inspiración, mi amor. - Zero Two",
];

// Días de la semana en español
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export default function Dashboard() {
  const { user } = useAuth();
  const miha = useMiha();
  const [greeting, setGreeting] = useState('');
  const [todayEvents, setTodayEvents] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [nextEvent, setNextEvent] = useState(null);
  const [lastDiaryEntry, setLastDiaryEntry] = useState(null);
  const [todayRecipe, setTodayRecipe] = useState(null);
  const [dailyProgress, setDailyProgress] = useState(0);
  const [dailyCompleted, setDailyCompleted] = useState(0);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [currentPhrase, setCurrentPhrase] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');

  // Saludo dinámico según la hora del día
  useEffect(() => {
    const hour = new Date().getHours();
    let greetingText;
    if (hour >= 6 && hour < 12) {
      greetingText = 'Buenos días';
    } else if (hour >= 12 && hour < 18) {
      greetingText = 'Buenas tardes';
    } else {
      greetingText = 'Buenas noches';
    }
    setGreeting(greetingText);
  }, []);

  // Frase aleatoria de Zero Two al cargar
  useEffect(() => {
    const randomPhrase = ZERO_TWO_PHRASES[Math.floor(Math.random() * ZERO_TWO_PHRASES.length)];
    setCurrentPhrase(randomPhrase);
  }, []);

  // Cargar todos los datos
  useEffect(() => {
    if (user) {
      setLoading(true);
      Promise.all([
        loadTodayEvents(),
        loadLastDiaryEntry(),
        loadTodayRecipe(),
      ]).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user]);

  // Cargar eventos del día actual
  const loadTodayEvents = async () => {
    if (!user) return;

    if (!supabase) {
      const localEvents = readLS(`events_${user.id}`, [])
        .filter(e => e.date === todayStr);
      setTodayEvents(localEvents);
      setPendingCount(localEvents.filter(e => !e.completed).length);
      const completed = localEvents.filter(e => e.completed).length;
      const total = localEvents.length;
      setDailyCompleted(completed);
      setDailyTotal(total);
      setDailyProgress(total > 0 ? Math.round((completed / total) * 100) : 0);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', todayStr)
        .order('start_time', { ascending: true });

      if (error) throw error;

      const events = data || [];
      setTodayEvents(events);

      const pending = events.filter(e => !e.completed).length;
      setPendingCount(pending);

      // Calcular progreso diario: tareas completadas / total
      const completed = events.filter(e => e.completed).length;
      const total = events.length;
      setDailyCompleted(completed);
      setDailyTotal(total);
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
      setDailyProgress(progress);

      // Próximo evento (el primero que no ha empezado o está en curso)
      const now = format(today, 'HH:mm');
      const upcoming = events.find(e => {
        const endTime = e.end_time || e.start_time;
        return endTime > now;
      });
      setNextEvent(upcoming || null);
    } catch (err) {
      logger.error('Error cargando eventos:', err);
      setError('No se pudieron cargar los eventos');
    }
  };

  // Cargar última entrada del diario
  const loadLastDiaryEntry = async () => {
    if (!user || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) throw error;

      if (data && data.length > 0) {
        const entry = data[0];
        // Extraer texto plano del contenido HTML (ReactQuill)
        let plainText = entry.content || '';
        // Remover etiquetas HTML
        plainText = plainText.replace(/<[^>]*>/g, '').trim();
        // Resumir a 50 caracteres
        if (plainText.length > 50) {
          plainText = plainText.substring(0, 50) + '...';
        }
        setLastDiaryEntry({
          date: entry.date,
          content: plainText || '(entrada vacía)',
        });
      }
    } catch (err) {
      logger.error('Error cargando diario:', err);
    }
  };

  // Cargar receta planificada para hoy
  const loadTodayRecipe = async () => {
    if (!user || !supabase) return;

    try {
      const todayDayName = WEEKDAY_NAMES[today.getDay() === 0 ? 6 : today.getDay() - 1];

      const { data: rows, error } = await supabase
        .from('meal_plan')
        .select('*')
        .eq('user_id', user.id)
        .eq('day', todayDayName)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) throw error;

      const data = rows?.[0];
      if (data && data.recipe_id) {
        const apiKey = import.meta.env.VITE_SPOONACULAR_API_KEY;
        if (apiKey && apiKey !== 'YOUR_API_KEY') {
          try {
            const response = await fetch(
              `https://api.spoonacular.com/recipes/${data.recipe_id}/information?apiKey=${apiKey}`
            );
            if (response.ok) {
              const recipeData = await response.json();
              setTodayRecipe({
                id: recipeData.id,
                title: recipeData.title,
                image: recipeData.image || null,
                readyInMinutes: recipeData.readyInMinutes,
              });
              return;
            }
          } catch (apiErr) {
            logger.error('Error obteniendo detalles de receta:', apiErr);
          }
        }

        // Fallback limpio sin errores 401
        setTodayRecipe({
          id: data.recipe_id,
          title: data.recipe_id === 716429 || data.recipe_id === 9999
            ? 'Tortilla de patatas especial'
            : 'Receta planificada para hoy',
          image: null,
          readyInMinutes: 30,
        });
      }
    } catch (err) {
      logger.error('Error cargando receta del día:', err);
    }
  };

  // Marcar tarea como completada / pendiente
  const toggleTaskCompletion = async (eventId, currentStatus) => {
    if (!user) return;

    try {
      if (supabase) {
        const { error } = await supabase
          .from('events')
          .update({ completed: !currentStatus })
          .eq('id', eventId);

        if (error) throw error;
      }

      // Actualizar estado local
      const updatedEvents = todayEvents.map(e =>
        e.id === eventId ? { ...e, completed: !currentStatus } : e
      );
      setTodayEvents(updatedEvents);

      const completed = updatedEvents.filter(e => e.completed).length;
      const total = updatedEvents.length;
      setDailyCompleted(completed);
      setDailyTotal(total);
      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
      setDailyProgress(progress);
      setPendingCount(updatedEvents.filter(e => !e.completed).length);
    } catch (err) {
      logger.error('Error actualizando tarea:', err);
    }
  };

  // Formatear hora
  const formatTime = (time) => {
    if (!time) return '';
    return time.length === 5 ? time : time.substring(0, 5);
  };

  // Estado del avatar: ceño fruncido si > 3 tareas pendientes, sonriente si no
  const avatarExpression = pendingCount > 3 ? 'frown' : 'smile';

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f0f23] via-[#1a1a2e] to-[#16213e]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#ff69b4] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-300">Cargando Agenda Miha, Darling...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* Header con saludo y frase */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#7FEFBD] via-[#C084FC] to-[#ff69b4] drop-shadow-[0_0_10px_rgba(255,105,180,0.7)] mb-2">
          {greeting}, Miha Casimiro Marín ✨
        </h1>
        <p className="text-gray-300 text-sm">
          {format(today, "EEEE d 'de' MMMM 'de' yyyy", { locale: es })} · Hecho con amor para ti 💖
        </p>
      </div>

      {/* Accesos rápidos de Miha */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        <Link
          to="/peluqueria"
          className="bg-gradient-to-br from-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-[#F472B6]/40 hover:border-[#7FEFBD]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">✂️</div>
          <h2 className="text-base font-bold text-[#F472B6]">Peluquería Pro</h2>
          <p className="text-xs text-gray-300 mt-0.5">INCI, enciclopedia, colorimetría y clientas</p>
        </Link>
        <Link
          to="/salon"
          className="bg-gradient-to-br from-[#1a1a2e]/85 to-[#2a1a3e]/85 border border-[#7FEFBD]/40 hover:border-[#F472B6]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">💼</div>
          <h2 className="text-base font-bold text-[#7FEFBD]">Caja, Tarifas & Stock</h2>
          <p className="text-xs text-gray-300 mt-0.5">Ingresos diarios, inventario de tintes y precios</p>
        </Link>
        <Link
          to="/lookbook"
          className="bg-gradient-to-br from-[#1a1a2e]/85 to-[#2a1a3e]/85 border border-[#F472B6]/40 hover:border-[#C084FC]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">✨</div>
          <h2 className="text-base font-bold text-[#F472B6]">Lookbook & Visagismo</h2>
          <p className="text-xs text-gray-300 mt-0.5">Portfolio de looks, visagismo e ideas</p>
        </Link>
        <Link
          to="/musica"
          className="bg-gradient-to-br from-[#1a1a2e]/85 to-[#2a1a3e]/85 border border-[#7FEFBD]/40 hover:border-[#F472B6]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">🎵</div>
          <h2 className="text-base font-bold text-[#7FEFBD]">Estudio Musical</h2>
          <p className="text-xs text-gray-300 mt-0.5">Tus canciones, EQ, radios y Spotify/YT</p>
        </Link>
        <Link
          to="/proyectos"
          className="bg-gradient-to-br from-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-[#C084FC]/40 hover:border-[#7FEFBD]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">📋</div>
          <h2 className="text-base font-bold text-[#C084FC]">Proyectos</h2>
          <p className="text-xs text-gray-300 mt-0.5">Tablero de metas, salón y miha.es</p>
        </Link>
        <Link
          to="/viajes"
          className="bg-gradient-to-br from-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-[#C084FC]/40 hover:border-[#F472B6]/60 rounded-xl p-4 transition-all card-hover"
        >
          <div className="text-2xl mb-1">✈️</div>
          <h2 className="text-base font-bold text-[#C084FC]">Viajes & Deseos</h2>
          <p className="text-xs text-gray-300 mt-0.5">Escapadas soñadas, wishlist y ahorros</p>
        </Link>
      </div>

      {/* Frase de Zero Two */}
      <div className="bg-gradient-to-r from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#ff69b4]/30 rounded-xl p-4 mb-6 text-center">
        <p className="text-gray-200 italic">
          "{currentPhrase}"
        </p>
      </div>

      {/* Avatar de Zero Two con reacción */}
      <div className="flex justify-center mb-8">
        <div className="relative">
          <div className={`w-32 h-32 rounded-full bg-gradient-to-br from-[#ff69b4] to-[#da70d6] flex items-center justify-center border-4 border-[#8a2be2] overflow-hidden transition-all duration-500 ${
            avatarExpression === 'frown'
              ? 'filter saturate-50 brightness-90'
              : 'filter saturate-110 brightness-110'
          }`}>
            {avatarExpression === 'frown' ? (
              <div className="relative w-24 h-24">
                <div className="absolute top-4 left-3 w-5 h-5 bg-black rounded-full"></div>
                <div className="absolute top-3 left-4 w-3 h-3 bg-black rounded-full"></div>
                <div className="absolute top-5 left-4 w-2 h-2 bg-black rounded-full"></div>
                <div className="absolute top-4 right-3 w-5 h-5 bg-black rounded-full"></div>
                <div className="absolute top-3 right-4 w-3 h-3 bg-black rounded-full"></div>
                <div className="absolute top-5 right-4 w-2 h-2 bg-black rounded-full"></div>
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-10 h-2 bg-black rounded-full rotate-[-15deg]"></div>
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-10 h-2 bg-black rounded-full rotate-[15deg] -mt-1"></div>
                <div className="absolute bottom-7 left-1/2 transform -translate-x-1/2 w-8 h-4 border-b-2 border-black rounded-full"></div>
              </div>
            ) : (
              <div className="relative w-24 h-24">
                <div className="absolute top-5 left-4 w-5 h-5 bg-black rounded-full"></div>
                <div className="absolute top-4 left-5 w-3 h-3 bg-black rounded-full"></div>
                <div className="absolute top-5 right-4 w-5 h-5 bg-black rounded-full"></div>
                <div className="absolute top-4 right-5 w-3 h-3 bg-black rounded-full"></div>
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-10 h-6 border-b-2 border-black rounded-b-full"></div>
              </div>
            )}
          </div>
          <div className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full border-2 border-[#1a1a2e] flex items-center justify-center text-lg">
            {avatarExpression === 'frown' ? '😠' : '😊'}
          </div>
        </div>
      </div>

      {/* Barra de "Energía FranXX" */}
      <div className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border border-[#8a2be2] rounded-xl p-6 mb-8 card-hover">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-xl font-bold text-[#ff69b4]">
            ⚡ Energía FranXX
          </h2>
          <span className="text-sm text-gray-300">
            {dailyCompleted}/{dailyTotal} tareas completadas
          </span>
        </div>
        <div className="w-full bg-[#0f0f23] border border-[#8a2be2]/30 rounded-full h-6 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#00ff9d] to-[#ff69b4] transition-all duration-500 flex items-center justify-end pr-2"
            style={{ width: `${dailyProgress}%` }}
          >
            {dailyProgress > 0 && (
              <span className="text-xs font-bold text-[#0f0f23]">
                {dailyProgress}%
              </span>
            )}
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Completa tus tareas para aumentar tu energía, Darling
        </p>
      </div>

      {/* Resumen rápido: 3 columnas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Próximo evento */}
        <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-5 card-hover">
          <h3 className="text-[#8a2be2] font-bold mb-3 flex items-center gap-2">
            ⏰ Próximo evento
          </h3>
          {nextEvent ? (
            <div>
              <p className="text-white font-medium">{nextEvent.title}</p>
              <p className="text-sm text-gray-300">
                {formatTime(nextEvent.start_time)} - {formatTime(nextEvent.end_time)}
              </p>
              {nextEvent.description && (
                <p className="text-xs text-gray-400 mt-1 truncate">
                  {nextEvent.description}
                </p>
              )}
            </div>
          ) : (
            <p className="text-gray-400 text-sm">
              {pendingCount > 0
                ? 'Todos los eventos de hoy están en curso o completados'
                : 'No hay eventos programados para hoy'}
            </p>
          )}
        </div>

        {/* Última entrada del diario */}
        <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-5 card-hover">
          <h3 className="text-[#8a2be2] font-bold mb-3 flex items-center gap-2">
            📓 Última entrada del diario
          </h3>
          {lastDiaryEntry ? (
            <div>
              <p className="text-xs text-gray-400 mb-1">
                {lastDiaryEntry.date && isValid(new Date(lastDiaryEntry.date))
                  ? format(new Date(lastDiaryEntry.date), 'd MMMM yyyy', { locale: es })
                  : 'Entrada reciente'}
              </p>
              <p className="text-sm text-gray-200 line-clamp-3">
                "{lastDiaryEntry.content}"
              </p>
            </div>
          ) : (
            <p className="text-gray-400 text-sm">
              Aún no has escrito nada en tu diario
            </p>
          )}
        </div>

        {/* Receta planificada para hoy */}
        <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-5 card-hover">
          <h3 className="text-[#8a2be2] font-bold mb-3 flex items-center gap-2">
            🍳 Receta de hoy
          </h3>
          {todayRecipe ? (
            <div className="flex gap-3">
              {todayRecipe.image && (
                <img
                  src={todayRecipe.image}
                  alt={todayRecipe.title}
                  className="w-16 h-12 object-cover rounded-lg border border-[#8a2be2]"
                />
              )}
              <div>
                <p className="text-white font-medium text-sm line-clamp-2">
                  {todayRecipe.title}
                </p>
                {todayRecipe.readyInMinutes && (
                  <p className="text-xs text-gray-300 mt-1">
                    ⏱️ {todayRecipe.readyInMinutes} min
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-gray-400 text-sm">
              No has planificado ninguna receta para hoy
            </p>
          )}
        </div>
      </div>

      {/* Tareas de hoy con checkboxes */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-6 mb-8">
        <h2 className="text-xl font-bold text-[#ff69b4] mb-4">
          📋 Tareas de hoy ({pendingCount} pendientes)
        </h2>
        {todayEvents.length > 0 ? (
          <div className="space-y-3">
            {todayEvents.map((event) => (
              <div
                key={event.id}
                className={`flex items-center gap-3 p-3 rounded-lg border transition-all card-hover ${
                  event.completed
                    ? 'bg-[#0f0f23]/50 border-[#00ff9d]/30 line-through opacity-70'
                    : 'bg-[#1a1a2e]/30 border-[#8a2be2]/30 hover:border-[#ff69b4]/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={!!event.completed}
                  onChange={() => toggleTaskCompletion(event.id, event.completed)}
                  className="w-5 h-5 text-[#ff69b4] bg-[#0f0f23] border-[#8a2be2] rounded focus:ring-[#ff69b4] cursor-pointer"
                />
                <div className="flex-1">
                  <p className={`text-gray-200 ${event.completed ? 'line-through' : ''}`}>
                    {event.title}
                  </p>
                  {event.start_time && (
                    <p className="text-xs text-gray-400">
                      {formatTime(event.start_time)} - {formatTime(event.end_time)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-400">
              No hay tareas para hoy. ¡Disfruta tu día libre, Darling! 🌸
            </p>
          </div>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-500/20 border border-red-500 text-red-300 px-4 py-2 rounded-lg">
          {error}
        </div>
      )}

      {/* Habit Tracker con Jardín Zen */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-6 mb-8">
        <HabitTracker />
      </div>

      {/* Lista de Anime/Manga con AniList */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-[#8a2be2]/50 rounded-xl p-6 mb-8">
        <AnimeList />
      </div>

      {/* Centro de Bienestar */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-mint/50 rounded-xl p-6 mb-8">
        <WellnessCenter user={user} miha={miha} />
      </div>

      {/* Klaxo-coins - Finanzas personales */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/80 to-[#2a1a3e]/80 backdrop-blur-sm border border-rosa/50 rounded-xl p-6 mb-8">
        <KlaxoCoins user={user} miha={miha} />
      </div>
    </div>
  );
}
