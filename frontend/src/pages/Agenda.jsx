import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, addDays, addMonths, subMonths, startOfMonth, endOfMonth, parse, isValid, addMinutes } from 'date-fns';
import { es } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { readLS } from '../lib/safeStorage';
import {
  getSpainHolidays,
  buildGoogleCalendarAddUrl,
  exportEventsToIcs,
  parseIcsEvents,
} from '../lib/googleCalendar';
import logger from '../lib/logger';

// Colores para washi tape según categoría
const WASHI_COLORS = {
  trabajo: 'bg-mint-300',
  estudio: 'bg-mint-400',
  ocio: 'bg-lilac-300',
  personal: 'bg-lilac-400',
  salud: 'bg-mint-300',
  finanzas: 'bg-rosa-300',
  familia: 'bg-rosa-400',
  otros: 'bg-lilac-300',
};

// Colores para post-it según categoría
const STICKY_COLORS = {
  trabajo: 'bg-mint-100/20 border-mint-300',
  estudio: 'bg-mint-100/30 border-mint-400',
  ocio: 'bg-lilac-100/20 border-lilac-300',
  personal: 'bg-lilac-100/30 border-lilac-400',
  salud: 'bg-mint-100/30 border-mint-400',
  finanzas: 'bg-rosa-100/20 border-rosa-300',
  familia: 'bg-rosa-100/30 border-rosa-400',
  otros: 'bg-lilac-100/20 border-lilac-300',
};

// Datos de ejemplo
const SAMPLE_EVENTS = [
  { title: 'Clase de dibujo', start_time: '17:00', end_time: '18:30', date: new Date().toISOString().split('T')[0], category: 'ocio', completed: false },
  { title: 'Preparar cena', start_time: '19:30', end_time: '20:30', date: new Date().toISOString().split('T')[0], category: 'personal', completed: false },
  { title: 'Ver nuevo capítulo', start_time: '21:00', end_time: '22:00', date: new Date().toISOString().split('T')[0], category: 'ocio', completed: false },
];

export default function Agenda() {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('week'); // 'week' o 'month'
  const [events, setEvents] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [calendarStatus, setCalendarStatus] = useState('');
  const icsInputRef = useRef(null);
  const [modalData, setModalData] = useState({
    title: '',
    start_time: '',
    end_time: '',
    description: '',
    category: 'personal',
    recurring: false
  });
  const [quickTask, setQuickTask] = useState('');
  const [moodColors, setMoodColors] = useState({});
  const [draggedEvent, setDraggedEvent] = useState(null);
  const [expandedDay, setExpandedDay] = useState(null);
  const [pomodoroSessions, setPomodoroSessions] = useState(() => {
    return parseInt(localStorage.getItem('pomodoroSessions') || '0');
  });
  const [pomodoroTime, setPomodoroTime] = useState(25 * 60);
  const [isPomodoroActive, setIsPomodoroActive] = useState(false);
  const [pomodoroMode, setPomodoroMode] = useState('work');
  const [pomodoroCompleted, setPomodoroCompleted] = useState(false);

  // Cargar eventos y estados de ánimo
  useEffect(() => {
    if (user) {
      loadEvents();
      loadMoodColors();
    }
  }, [user, currentDate, viewMode]);

  // Cargar eventos de Supabase (con fallback a localStorage en modo demo)
  const loadEvents = async () => {
    if (!user) return;

    const dateRange = viewMode === 'week'
      ? {
          start: startOfWeek(currentDate, { weekStartsOn: 1 }),
          end: endOfWeek(currentDate, { weekStartsOn: 1 }),
        }
      : {
          start: startOfMonth(currentDate),
          end: endOfMonth(currentDate),
        };
    const startStr = format(dateRange.start, 'yyyy-MM-dd');
    const endStr = format(dateRange.end, 'yyyy-MM-dd');

    try {
      let data = null;

      if (supabase) {
        const { data: rows, error } = await supabase
          .from('events')
          .select('*')
          .eq('user_id', user.id)
          .gte('date', startStr)
          .lte('date', endStr)
          .order('date', { ascending: true });
        if (error) throw error;
        data = rows;
      } else {
        // Sin Supabase (modo demo): eventos en localStorage
        let localEvents = [];
        try {
          localEvents = readLS(`events_${user.id}`, []);
        } catch {
          localEvents = [];
        }
        data = localEvents
          .filter(ev => ev.date >= startStr && ev.date <= endStr)
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      }

      if (!data || data.length === 0) {
        const today = new Date().toISOString().split('T')[0];
        const sampleEventsWithUserId = SAMPLE_EVENTS
          .filter(e => e.date === today)
          .map(e => ({ ...e, user_id: user.id }));

        if (sampleEventsWithUserId.length > 0) {
          if (supabase) {
            await supabase.from('events').insert(sampleEventsWithUserId);
          } else {
            localStorage.setItem(`events_${user.id}`, JSON.stringify(sampleEventsWithUserId));
          }
          setEvents(sampleEventsWithUserId);
        } else {
          setEvents([]);
        }
      } else {
        setEvents(data);
      }
    } catch (error) {
      logger.error('Error cargando eventos:', error);
      const today = new Date().toISOString().split('T')[0];
      setEvents(SAMPLE_EVENTS.filter(e => e.date === today));
    }
  };

  // Cargar colores de humor del diario
  const loadMoodColors = async () => {
    if (!user) return;
    // El diario solo existe con Supabase; en modo demo no hay humores que pintar.
    if (!supabase) {
      setMoodColors({});
      return;
    }

    const dateRange = viewMode === 'week'
      ? {
          start: startOfWeek(currentDate, { weekStartsOn: 1 }),
          end: endOfWeek(currentDate, { weekStartsOn: 1 }),
        }
      : {
          start: startOfMonth(currentDate),
          end: endOfMonth(currentDate),
        };

    try {
      const { data, error } = await supabase
        .from('diary_entries')
        .select('date, mood')
        .eq('user_id', user.id)
        .gte('date', format(dateRange.start, 'yyyy-MM-dd'))
        .lte('date', format(dateRange.end, 'yyyy-MM-dd'));

      if (error) throw error;

      const moodMap = {};
      const moodColorsMap = {
        happy: 'from-mint-300 to-lilac-300',
        tired: 'from-lilac-300 to-rosa-300',
        energetic: 'from-rosa-300 to-mint-300',
        sad: 'from-gray-400 to-lilac-300',
        romantic: 'from-rosa-300 to-rosa-400',
      };

      data?.forEach(entry => {
        if (entry.mood) {
          moodMap[entry.date] = moodColorsMap[entry.mood] || 'from-rosa-300 to-lilac-300';
        }
      });

      setMoodColors(moodMap);
    } catch (error) {
      logger.error('Error cargando humores:', error);
    }
  };

  // Obtener días de la semana (lunes a domingo)
  const getWeekDays = () => {
    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end: addDays(start, 6) });
  };

  // Obtener días del mes
  const getMonthDays = () => {
    const start = startOfMonth(currentDate);
    const end = endOfMonth(currentDate);
    return eachDayOfInterval({ start, end });
  };

  // Navegar semanas/meses
  const nextPeriod = () => {
    if (viewMode === 'week') {
      setCurrentDate(addDays(currentDate, 7));
    } else {
      setCurrentDate(addMonths(currentDate, 1));
    }
  };

  const prevPeriod = () => {
    if (viewMode === 'week') {
      setCurrentDate(addDays(currentDate, -7));
    } else {
      setCurrentDate(subMonths(currentDate, 1));
    }
  };

  // Abrir modal para añadir evento
  const openModal = (date) => {
    setSelectedDate(date);
    setModalData({
      title: '',
      start_time: '',
      end_time: '',
      description: '',
      category: 'personal',
      recurring: false
    });
    setShowModal(true);
  };

  // Guardar evento
  const saveEvent = async () => {
    if (!user || !modalData.title || !selectedDate) return;

    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const eventData = {
      user_id: user.id,
      title: modalData.title,
      start_time: modalData.start_time || null,
      end_time: modalData.end_time || null,
      date: dateStr,
      recurring: modalData.recurring,
      description: modalData.description,
      category: modalData.category,
      completed: false,
    };

    try {
      let saved;
      if (supabase) {
        const { data, error } = await supabase.from('events').insert(eventData).select();
        if (error) throw error;
        saved = data?.[0] || eventData;
      } else {
        // Modo demo: persistir en localStorage
        let localEvents = [];
        try {
          localEvents = readLS(`events_${user.id}`, []);
        } catch {
          localEvents = [];
        }
        saved = { ...eventData, id: Date.now() };
        localEvents.push(saved);
        localStorage.setItem(`events_${user.id}`, JSON.stringify(localEvents));
      }

      setEvents([...events, saved]);
      setShowModal(false);
      setModalData({ title: '', start_time: '', end_time: '', description: '', category: 'personal', recurring: false });
    } catch (error) {
      logger.error('Error guardando evento:', error);
    }
  };

  // Añadir tarea rápida
  const addQuickTask = async () => {
    if (!user || !quickTask.trim()) return;

    const today = new Date();
    const dateStr = format(today, 'yyyy-MM-dd');
    const currentTime = format(today, 'HH:mm');
    const endTime = format(addMinutes(today, 30), 'HH:mm');

    const eventData = {
      user_id: user.id,
      title: quickTask,
      start_time: currentTime,
      end_time: endTime,
      date: dateStr,
      recurring: false,
      description: '',
      category: 'personal',
      completed: false,
    };

    try {
      let saved;
      if (supabase) {
        const { data, error } = await supabase.from('events').insert(eventData).select();
        if (error) throw error;
        saved = data?.[0] || eventData;
      } else {
        // Modo demo: persistir en localStorage
        let localEvents = [];
        try {
          localEvents = readLS(`events_${user.id}`, []);
        } catch {
          localEvents = [];
        }
        saved = { ...eventData, id: Date.now() };
        localEvents.push(saved);
        localStorage.setItem(`events_${user.id}`, JSON.stringify(localEvents));
      }

      setEvents([...events, saved]);
      setQuickTask('');
    } catch (error) {
      logger.error('Error añadiendo tarea rápida:', error);
    }
  };

  // Obtener eventos de un día
  const getEventsForDay = (date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return events.filter(e => e.date === dateStr);
  };

  // Borrar evento
  const deleteEvent = async (e, event) => {
    e.stopPropagation();
    if (!event?.id) return;
    const prevEvents = events;
    setEvents(prev => prev.filter(ev => ev.id !== event.id));
    if (supabase && user) {
      const { error } = await supabase.from('events').delete().eq('id', event.id);
      if (error) {
        logger.error('Error borrando evento:', error);
        setEvents(prevEvents);
        setCalendarStatus('❌ No se pudo borrar el evento en la nube; se ha restaurado. Inténtalo de nuevo.');
      }
    } else if (user) {
      // Modo demo: borrar también del localStorage si no era un evento efímero
      if (typeof event.id === 'number') {
        try {
          const localEvents = readLS(`events_${user.id}`, []);
          localStorage.setItem(
            `events_${user.id}`,
            JSON.stringify(localEvents.filter(ev => ev.id !== event.id))
          );
        } catch {
          /* almacenamiento corrupto: ignorar */
        }
      }
    }
  };

  // Insertar lote de eventos evitando duplicados (título + fecha)
  const insertUniqueEvents = async (incoming) => {
    if (!user || !incoming.length) return 0;
    const existingKeys = new Set(
      events.map(ev => `${ev.date}::${(ev.title || '').trim().toLowerCase()}`)
    );
    const toInsert = incoming
      .filter(ev => !existingKeys.has(`${ev.date}::${(ev.title || '').trim().toLowerCase()}`))
      .map(ev => ({
        user_id: user.id,
        title: ev.title,
        date: ev.date,
        start_time: ev.start_time || null,
        end_time: ev.end_time || null,
        description: ev.description || '',
        category: ev.category || 'personal',
        recurring: Boolean(ev.recurring),
        completed: Boolean(ev.completed),
      }));

    if (toInsert.length === 0) return 0;

    if (supabase) {
      const { data, error } = await supabase.from('events').insert(toInsert).select();
      if (error) throw error;
      setEvents(prev => [...prev, ...(data || toInsert)]);
    } else {
      // Modo demo: persistir en localStorage con ids únicos
      const withIds = toInsert.map((ev, i) => ({ ...ev, id: Date.now() + i }));
      try {
        const localEvents = readLS(`events_${user.id}`, []);
        localStorage.setItem(`events_${user.id}`, JSON.stringify([...localEvents, ...withIds]));
      } catch {
        /* almacenamiento corrupto: solo queda el estado en memoria */
      }
      setEvents(prev => [...prev, ...withIds]);
    }
    return toInsert.length;
  };

  // Exportar agenda a .ics (Google Calendar / Apple Calendar)
  const handleExportIcs = () => {
    const ics = exportEventsToIcs(events);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agenda-miha-${format(currentDate, 'yyyy-MM')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    setCalendarStatus('Archivo .ics descargado (listo para Google Calendar / iPhone) 📅');
  };

  // Importar archivo .ics exportado desde Google Calendar
  const handleImportIcs = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseIcsEvents(text);
      const count = await insertUniqueEvents(parsed);
      setCalendarStatus(`Importados ${count} eventos nuevos desde .ics ✅`);
    } catch (err) {
      logger.error(err);
      setCalendarStatus('No se pudo leer ese archivo .ics');
    } finally {
      e.target.value = '';
    }
  };

  // Importar festivos de España (de Google Calendar Festivos en España)
  const handleImportSpainHolidays = async () => {
    try {
      const year = currentDate.getFullYear();
      const holidayEvents = [
        ...getSpainHolidays(year),
        ...getSpainHolidays(year + 1),
      ].map(h => ({
        title: `🎉 ${h.title}`,
        date: h.date,
        start_time: null,
        end_time: null,
        description: 'Festivo en España (Google Calendar)',
        category: 'familia',
      }));
      const count = await insertUniqueEvents(holidayEvents);
      setCalendarStatus(
        count > 0
          ? `Añadidos ${count} festivos de España al calendario 🎉`
          : 'Los festivos de España ya están en tu agenda ✓'
      );
    } catch (err) {
      logger.error(err);
      setCalendarStatus('No se pudieron importar los festivos');
    }
  };

  // Sincronización directa: requiere proveedor Google en Supabase (desactivado).
  // Se mantiene un aviso útil en vez de un botón que no puede funcionar.
  const handleSyncGoogleCalendar = () => {
    setCalendarStatus(
      'Sincronización directa no disponible. Usa "Importar .ics" o el botón 📅 de cada evento.'
    );
  };

  // Añade el evento a Google Calendar con el enlace público (sin OAuth ni login).
  const handlePushSingleEventToGoogle = (e, event) => {
    e.stopPropagation();
    window.open(buildGoogleCalendarAddUrl(event), '_blank', 'noopener,noreferrer');
  };

  // Formatear hora
  const formatTime = (time) => {
    if (!time) return '';
    return time.length === 5 ? time : time.substring(0, 5);
  };

  // Manejar arrastre de evento
  const handleDragStart = (e, event) => {
    setDraggedEvent(event);
    e.dataTransfer.setData('text/plain', event.id);
  };

  const handleDrop = async (e, date) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('text/plain');
    const event = events.find(ev => ev.id === eventId);

    if (!event || !user) return;

    const newDateStr = format(date, 'yyyy-MM-dd');

    try {
      const { error } = await supabase
        .from('events')
        .update({ date: newDateStr })
        .eq('id', eventId);

      if (error) throw error;

      setEvents(events.map(ev =>
        ev.id === eventId ? { ...ev, date: newDateStr } : ev
      ));
    } catch (error) {
      logger.error('Error arrastrando evento:', error);
    }

    setDraggedEvent(null);
  };

  // Toggle expanded day (vista mensual)
  const toggleExpandedDay = (date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    setExpandedDay(expandedDay === dateStr ? null : dateStr);
  };

  // ===== Temporizador Pomodoro con diseño de reloj de arena =====
  useEffect(() => {
    let interval = null;
    if (isPomodoroActive && pomodoroTime > 0) {
      interval = setInterval(() => {
        setPomodoroTime(prev => prev - 1);
      }, 1000);
    } else if (isPomodoroActive && pomodoroTime === 0) {
      clearInterval(interval);
      setIsPomodoroActive(false);
      handlePomodoroComplete();
    }
    return () => clearInterval(interval);
  }, [isPomodoroActive, pomodoroTime]);

  const handlePomodoroComplete = () => {
    setPomodoroCompleted(true);

    if (Notification.permission === 'granted') {
      new Notification('¡Buen trabajo, Darling!', {
        body: 'Has completado una sesión de enfoque. ¡Eres increíble!',
        icon: '/favicon.svg'
      });
    }

    const newSessions = pomodoroSessions + 1;
    setPomodoroSessions(newSessions);
    localStorage.setItem('pomodoroSessions', newSessions.toString());

    setPomodoroMode('break');
    setPomodoroTime(5 * 60);

    setTimeout(() => setPomodoroCompleted(false), 3000);
  };

  const togglePomodoro = () => {
    if (!isPomodoroActive && pomodoroTime === 25 * 60 && pomodoroMode === 'work') {
      setPomodoroTime(25 * 60);
    }
    setIsPomodoroActive(!isPomodoroActive);
  };

  const resetPomodoro = () => {
    setIsPomodoroActive(false);
    setPomodoroMode('work');
    setPomodoroTime(25 * 60);
  };

  const formatPomodoroTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Solicitar permisos de notificación
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Renderizar vista semanal
  const renderWeekView = () => {
    const weekDays = getWeekDays();

    return (
      <div className="grid grid-cols-1 md:grid-cols-7 gap-4 mb-6">
        {weekDays.map((day, index) => {
          const dayEvents = getEventsForDay(day);
          const dateStr = format(day, 'yyyy-MM-dd');
          const moodGradient = moodColors[dateStr];
          const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');

          return (
            <div
              key={index}
              className={`glass-card p-3 cursor-pointer transition-all duration-300 card-hover ${
                isToday ? 'ring-2 ring-mint' : ''
              } ${moodGradient ? `bg-gradient-to-br ${moodGradient}` : ''}`}
              onClick={() => openModal(day)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, day)}
            >
              <div className="text-center mb-2">
                <div className="text-xs text-lilac font-bold">
                  {format(day, 'EEEE', { locale: es })}
                </div>
                <div className={`text-2xl font-bold ${
                  isToday ? 'text-mint' : 'text-gray-300'
                }`}>
                  {format(day, 'd')}
                </div>
              </div>

              <div className="space-y-2">
                {dayEvents.map((event, eventIndex) => (
                  <motion.div
                    key={event.id || eventIndex}
                    className={`relative p-2 rounded-lg border-l-4 cursor-move ${STICKY_COLORS[event.category || 'otros']} card-hover`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, event)}
                    onClick={(e) => e.stopPropagation()}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: eventIndex * 0.1 }}
                  >
                    {/* Chincheta virtual */}
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-rosa-400 rounded-full border-2 border-[#0F0A1A] shadow-[0_0_5px_rgba(244,114,182,0.5)]"></div>

                    <p className="text-xs text-gray-200 font-medium truncate">
                      {event.title}
                    </p>
                    {(event.start_time || event.end_time) && (
                      <p className="text-[11px] text-gray-400">
                        {formatTime(event.start_time)}{event.end_time ? ` - ${formatTime(event.end_time)}` : ''}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-1 mt-1.5 pt-1 border-t border-white/10">
                      <button
                        type="button"
                        onClick={(e) => handlePushSingleEventToGoogle(e, event)}
                        className="text-[10px] text-mint hover:underline"
                        title="Añadir este evento a Google Calendar"
                      >
                        📅 Google
                      </button>
                      {event.id && (
                        <button
                          type="button"
                          onClick={(e) => deleteEvent(e, event)}
                          className="text-[10px] text-rosa hover:text-red-300"
                          title="Eliminar evento"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Renderizar vista mensual con cintas washi
  const renderMonthView = () => {
    const monthDays = getMonthDays();
    const firstDay = startOfMonth(currentDate).getDay();
    const startingDay = firstDay === 0 ? 6 : firstDay - 1;

    const prevMonthDays = Array.from({ length: startingDay }, (_, i) => {
      const date = addDays(startOfMonth(currentDate), -(startingDay - i));
      return { date, isCurrentMonth: false };
    });

    const currentMonthDays = monthDays.map(date => ({ date, isCurrentMonth: true }));
    const remainingDays = 42 - prevMonthDays.length - currentMonthDays.length;
    const nextMonthDays = Array.from({ length: remainingDays > 0 ? remainingDays : 0 }, (_, i) => {
      const date = addDays(endOfMonth(currentDate), i + 1);
      return { date, isCurrentMonth: false };
    });

    const allDays = [...prevMonthDays, ...currentMonthDays, ...nextMonthDays];

    return (
      <div className="grid grid-cols-7 gap-2 mb-6">
        {/* Días de la semana */}
        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(day => (
          <div key={day} className="text-center text-xs text-lilac font-bold py-2">
            {day}
          </div>
        ))}

        {/* Días del mes */}
        {allDays.map((day, index) => {
          const dayEvents = getEventsForDay(day.date);
          const dateStr = format(day.date, 'yyyy-MM-dd');
          const isToday = format(day.date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
          const isExpanded = expandedDay === dateStr;

          return (
            <div key={index} className="relative">
              <div
                className={`glass-card p-2 cursor-pointer transition-all duration-300 card-hover ${
                  !day.isCurrentMonth ? 'opacity-30' : ''
                } ${isToday ? 'ring-2 ring-mint' : ''}`}
                onClick={() => toggleExpandedDay(day.date)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, day.date)}
              >
                <div className={`text-center ${
                  isToday ? 'text-mint font-bold' : 'text-gray-300'
                }`}>
                  {format(day.date, 'd')}
                </div>

                {/* Cintas washi para días con eventos */}
                {dayEvents.length > 0 && (
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 3).map((event, i) => (
                      <div
                        key={event.id || i}
                        className={`h-2 rounded-full ${WASHI_COLORS[event.category || 'otros']} shadow-[0_0_3px_rgba(0,0,0,0.3)]`}
                        title={event.title}
                      />
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-center text-xs text-gray-400">
                        +{dayEvents.length - 3} más
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Notas adhesivas expandidas */}
              {isExpanded && dayEvents.length > 0 && (
                <motion.div
                  className="absolute top-full left-0 right-0 z-20 mt-2 space-y-2"
                  initial={{ opacity: 0, y: -10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.9 }}
                  transition={{ duration: 0.3 }}
                >
                  {dayEvents.map((event, i) => (
                    <motion.div
                      key={event.id || i}
                      className={`p-2 rounded-lg border-l-4 text-xs ${STICKY_COLORS[event.category || 'otros']} card-hover`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, event)}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <div className="font-medium text-gray-200">{event.title}</div>
                      <div className="text-gray-400">
                        {formatTime(event.start_time)} - {formatTime(event.end_time)}
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Solicitar permisos de notificación
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* Header con navegación y selector de vista */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-rosa title-miha">
          {viewMode === 'week'
            ? format(currentDate, "MMMM yyyy", { locale: es })
            : format(currentDate, "MMMM yyyy", { locale: es })
          }
        </h1>
        <div className="flex gap-2">
          {/* Selector de vista */}
          <div className="flex bg-[#1a1a2e] rounded-lg p-1">
            <button
              onClick={() => setViewMode('week')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-all ${
                viewMode === 'week'
                  ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_10px_rgba(244,114,182,0.3)]'
                  : 'text-gray-300 hover:text-mint'
              }`}
            >
              Semana
            </button>
            <button
              onClick={() => setViewMode('month')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-all ${
                viewMode === 'month'
                  ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_10px_rgba(244,114,182,0.3)]'
                  : 'text-gray-300 hover:text-mint'
              }`}
            >
              Mes
            </button>
          </div>

          <button
            onClick={prevPeriod}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac rounded-lg text-gray-300 hover:bg-[#2a1a3e] hover:text-mint transition-all"
          >
            ‹ Anterior
          </button>
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac rounded-lg text-gray-300 hover:bg-[#2a1a3e] hover:text-mint transition-all"
          >
            Hoy
          </button>
          <button
            onClick={nextPeriod}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac rounded-lg text-gray-300 hover:bg-[#2a1a3e] hover:text-mint transition-all"
          >
            Siguiente ›
          </button>
        </div>
      </div>

      {/* Barra de integración con Google Calendar */}
      <div className="mb-5 p-3.5 rounded-2xl bg-[#1a1a2e]/85 border border-mint/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">📅</span>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              Google Calendar
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-mint/20 text-mint border border-mint/40">
                Export / Import .ics
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              {calendarStatus || 'Envía cualquier evento a Google Calendar, importa tu .ics o añade los festivos de España.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={icsInputRef}
            type="file"
            accept=".ics,text/calendar"
            onChange={handleImportIcs}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleSyncGoogleCalendar}
            className="px-3 py-1.5 rounded-xl bg-[#0F0A1A] border border-mint/40 text-mint text-xs font-semibold hover:border-mint"
            title="La sincronización directa con la API de Google está desactivada"
          >
            🔄 Sincronización
          </button>
          <button
            type="button"
            onClick={() => icsInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-[#0F0A1A] border border-lilac/40 text-gray-200 text-xs hover:border-mint"
          >
            📥 Importar .ics
          </button>
          <button
            type="button"
            onClick={handleExportIcs}
            className="px-3 py-1.5 rounded-xl bg-[#0F0A1A] border border-mint/40 text-mint text-xs hover:bg-mint/10"
          >
            📤 Exportar .ics
          </button>
          <button
            type="button"
            onClick={handleImportSpainHolidays}
            className="px-3 py-1.5 rounded-xl bg-[#0F0A1A] border border-rosa/40 text-rosa text-xs hover:bg-rosa/10"
          >
            🎉 Festivos España
          </button>
        </div>
      </div>

      {/* Vista semanal o mensual */}
      {viewMode === 'week' ? renderWeekView() : renderMonthView()}

      {/* Temporizador Pomodoro con diseño de reloj de arena */}
      <div className="hidden md:block fixed bottom-24 right-4 z-20">
        <div className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-xl p-4 shadow-[0_0_20px_rgba(127,239,189,0.3)] card-hover">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="text-2xl">⏳</span>
              <span className="font-bold text-mint">
                {pomodoroMode === 'work' ? 'Trabajo' : 'Descanso'}
              </span>
            </div>

            {/* Reloj de arena animado */}
            <div className="relative w-20 h-24 mx-auto mb-3">
              {/* Cuerpo del reloj de arena */}
              <div className="absolute inset-0 border-2 border-lilac rounded-full transform rotate-45"></div>

              {/* Arena cayendo */}
              {isPomodoroActive && (
                <>
                  <motion.div
                    className="absolute top-1/2 left-1/2 w-1 h-6 bg-rosa-400 rounded-full"
                    initial={{ x: 0, y: 0, opacity: 0.7 }}
                    animate={{
                      x: [0, -5, 5, 0],
                      y: [0, 10, 20, 30],
                      opacity: [0.7, 0.5, 0.3, 0],
                    }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      repeatType: 'loop',
                    }}
                  />
                  <motion.div
                    className="absolute top-1/2 left-1/2 w-1 h-6 bg-rosa-400 rounded-full"
                    initial={{ x: 0, y: 0, opacity: 0.7 }}
                    animate={{
                      x: [0, 5, -5, 0],
                      y: [0, 10, 20, 30],
                      opacity: [0.7, 0.5, 0.3, 0],
                    }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      repeatType: 'loop',
                      delay: 0.3,
                    }}
                  />
                </>
              )}

              {/* Tiempo */}
              <div className="absolute inset-0 flex items-center justify-center text-xl font-bold text-white">
                {formatPomodoroTime(pomodoroTime)}
              </div>
            </div>

            <div className="flex gap-2 justify-center">
              <motion.button
                onClick={togglePomodoro}
                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
                  isPomodoroActive
                    ? 'bg-mint text-[#0F0A1A] hover:bg-mint/80'
                    : 'bg-rosa text-white hover:bg-rosa/80'
                } card-hover`}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
              >
                {isPomodoroActive ? '⏸' : '▶'}
              </motion.button>
              <motion.button
                onClick={resetPomodoro}
                className="w-10 h-10 rounded-full bg-lilac text-white flex items-center justify-center hover:bg-lilac/80 transition-all card-hover"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
              >
                ↺
              </motion.button>
            </div>

            <div className="mt-2 text-xs text-gray-400">
              Sesiones completadas: {pomodoroSessions}
            </div>

            {pomodoroCompleted && (
              <motion.div
                className="mt-2 text-xs text-mint animate-bounce"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                ¡+1 punto de experiencia!
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Botón flotante de "Añadir tarea rápida" (círculo rosa que palpita) */}
      <motion.button
        onClick={() => openModal(new Date())}
        className="fixed bottom-20 md:bottom-6 right-4 z-20 w-14 h-14 bg-gradient-to-br from-rosa to-rosa-400 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(244,114,182,0.5)] hover:shadow-[0_0_20px_rgba(244,114,182,0.7)] transition-all card-hover"
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
        whileHover={{ scale: 1.2 }}
        whileTap={{ scale: 0.9 }}
        title="Añadir evento"
      >
        <span className="text-2xl text-white font-bold">+</span>
      </motion.button>

      {/* Modal de añadir evento (renderizado en Portal sobre todo el layout) */}
      {showModal && createPortal(
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center z-[9999] p-4 overflow-y-auto"
          onClick={() => setShowModal(false)}
        >
          <motion.div
            className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-2xl max-w-md w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl"
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-2xl font-bold text-rosa mb-4 title-miha">
              Añadir evento
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-300 mb-1">Fecha</label>
                <input
                  type="date"
                  value={selectedDate ? format(selectedDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd')}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(new Date(`${e.target.value}T12:00:00`));
                  }}
                  className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1">Título</label>
                <input
                  type="text"
                  value={modalData.title}
                  onChange={(e) => setModalData({ ...modalData, title: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                  placeholder="Ej: Reunión con el equipo"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Hora inicio</label>
                  <input
                    type="time"
                    value={modalData.start_time}
                    onChange={(e) => setModalData({ ...modalData, start_time: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-300 mb-1">Hora fin</label>
                  <input
                    type="time"
                    value={modalData.end_time}
                    onChange={(e) => setModalData({ ...modalData, end_time: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-1">Categoría</label>
                <select
                  value={modalData.category}
                  onChange={(e) => setModalData({ ...modalData, category: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
                >
                  <option value="personal">Personal</option>
                  <option value="trabajo">Trabajo</option>
                  <option value="estudio">Estudio</option>
                  <option value="ocio">Ocio</option>
                  <option value="salud">Salud</option>
                  <option value="familia">Familia</option>
                  <option value="finanzas">Finanzas</option>
                  <option value="otros">Otros</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-1">Descripción</label>
                <textarea
                  value={modalData.description}
                  onChange={(e) => setModalData({ ...modalData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f0f23] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors resize-none"
                  rows="3"
                  placeholder="Detalles del evento..."
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="recurring"
                  checked={modalData.recurring}
                  onChange={(e) => setModalData({ ...modalData, recurring: e.target.checked })}
                  className="w-4 h-4 text-mint bg-[#0f0f23] border-lilac rounded focus:ring-mint"
                />
                <label htmlFor="recurring" className="text-sm text-gray-300">
                  Evento recurrente
                </label>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={saveEvent}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all"
              >
                Guardar
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}
    </div>
  );
}
