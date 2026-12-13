import React, { useState, useEffect, useRef } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, addDays, parse, isValid, differenceInDays, subYears } from 'date-fns';
import { es } from 'date-fns/locale';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import HeartDrawCanvas from '../components/HeartDrawCanvas';
import DiaryMediaManager from '../components/DiaryMediaManager';
import TimeCapsule from '../components/TimeCapsule';
import MemoryTree from '../components/MemoryTree';
import { fetchCurrentWeather } from '../lib/weather';

// Stickers de Miha en distintas poses
const MIHA_STICKERS = [
  { emoji: '🌸', name: 'flor', label: '🌸', pose: 'happy' },
  { emoji: '💮', name: 'flor-cerezo', label: '💮', pose: 'happy' },
  { emoji: '🌺', name: 'rosa', label: '🌺', pose: 'romantic' },
  { emoji: '🌷', name: 'tulipan', label: '🌷', pose: 'happy' },
  { emoji: '🦋', name: 'mariposa', label: '🦋', pose: 'idle' },
  { emoji: '⭐', name: 'estrella', label: '⭐', pose: 'excited' },
  { emoji: '💖', name: 'corazon', label: '💖', pose: 'romantic' },
  { emoji: '✨', name: 'brillo', label: '✨', pose: 'happy' },
  { emoji: '🍓', name: 'fresa', label: '🍓', pose: 'happy' },
  { emoji: '🍰', name: 'pastel', label: '🍰', pose: 'excited' },
];

// Estados de ánimo con colores del tema Miha
const MOOD_OPTIONS = [
  { id: 'happy', name: 'Feliz', emoji: '😊', color: 'from-mint-300 to-lilac-300', textColor: 'text-mint-300' },
  { id: 'tired', name: 'Cansada', emoji: '😴', color: 'from-lilac-300 to-rosa-300', textColor: 'text-lilac-300' },
  { id: 'energetic', name: 'Enérgica', emoji: '⚡', color: 'from-rosa-300 to-mint-300', textColor: 'text-rosa-300' },
  { id: 'sad', name: 'Triste', emoji: '😢', color: 'from-gray-400 to-lilac-300', textColor: 'text-gray-400' },
  { id: 'romantic', name: 'Romántica', emoji: '💖', color: 'from-rosa-300 to-rosa-400', textColor: 'text-rosa-300' },
];

// Clima según la fecha (mock)
const getWeatherEmoji = (date) => {
  const day = date.getDate();
  const weatherMap = [
    '☀️', '🌤️', '☁️', '🌦️', '☁️', '🌧️', '☁️',
    '☀️', '🌤️', '☁️', '🌦️', '☁️', '🌧️', '☁️',
    '☀️', '🌤️', '☁️', '🌦️', '☁️', '🌧️', '☁️',
    '☀️', '🌤️', '☁️', '🌦️', '☁️', '🌧️', '☁️',
    '☀️', '🌤️',
  ];
  return weatherMap[day % weatherMap.length] || '☀️';
};

// PIN de seguridad
const SECURITY_PIN = '0407';

// Formato creativo de fecha
const formatCreativeDate = (date) => {
  const dayName = format(date, 'EEEE', { locale: es });
  const dayNum = date.getDate();
  const monthName = format(date, 'MMMM', { locale: es });
  const capitalizedDay = dayName.charAt(0).toUpperCase() + dayName.slice(1);
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return `${capitalizedDay}, ${dayNum} de ${capitalizedMonth} · Stardust ${dayNum}`;
};

export default function Diario() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [entryContent, setEntryContent] = useState('');
  // Clima real (Open-Meteo, Madrid) — si falla, se usa el mock de la fecha
  const [liveWeather, setLiveWeather] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchCurrentWeather().then((w) => {
      if (alive && w) setLiveWeather(w);
    });
    return () => { alive = false; };
  }, []);
  const [selectedMood, setSelectedMood] = useState(null);
  const [currentEntry, setCurrentEntry] = useState(null);
  const [entryMedia, setEntryMedia] = useState([]);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showHeartDraw, setShowHeartDraw] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [draggedSticker, setDraggedSticker] = useState(null);
  const [activeTab, setActiveTab] = useState('entry'); // 'entry', 'capsules', 'tree'
  const quillRef = React.useRef(null);
  const miha = useMiha();

  // Cargar estado de bloqueo desde localStorage
  useEffect(() => {
    const locked = localStorage.getItem('diaryLocked') === 'true';
    setIsLocked(locked);
    if (locked) {
      setShowPinModal(true);
    }
  }, []);

  // Cargar entrada al cambiar fecha
  useEffect(() => {
    if (user && !isLocked) {
      loadEntry();
    }
  }, [selectedDate, user, isLocked]);

  // Función para cargar entrada de Supabase
  const loadEntry = async () => {
    if (!user || !supabase) return;
    setIsLoading(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const { data: rows, error } = await supabase
        .from('diary_entries')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', dateStr)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) throw error;

      const data = rows?.[0] || null;
      if (data) {
        setCurrentEntry(data);
        setEntryContent(data.content || '');
        setSelectedMood(data.mood || null);
        setEntryMedia(data.media || []);
      } else {
        setCurrentEntry(null);
        setEntryContent('');
        setSelectedMood(null);
        setEntryMedia([]);
      }
    } catch (error) {
      console.error('Error cargando entrada:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Función para guardar entrada
  const saveEntry = async () => {
    if (!user) return;
    if (!supabase) {
      showNotification(
        '☁️ Supabase no configurado',
        'El diario real necesita Supabase. Activa el modo demo o configura VITE_SUPABASE_URL.'
      );
      return;
    }
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const entryData = {
        user_id: user.id,
        date: dateStr,
        content: entryContent,
        mood: selectedMood || null,
        media: entryMedia,
      };

      if (currentEntry) {
        const { error } = await supabase
          .from('diary_entries')
          .update(entryData)
          .eq('id', currentEntry.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('diary_entries')
          .insert(entryData);
        if (error) throw error;
      }
      showNotification('✅ Entrada guardada', 'Tu entrada del diario ha sido guardada correctamente.');
    } catch (error) {
      console.error('Error guardando entrada:', error);
      showNotification('❌ Error', 'No se pudo guardar la entrada. Inténtalo de nuevo.');
    }
  };

  // Insertar sticker en el editor
  const insertSticker = (sticker) => {
    const quill = quillRef.current?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      const position = range ? range.index : 0;
      quill.insertText(position, ` ${sticker} `, 'user');
      quill.setSelection(position + 2);
    }
  };

  // Manejar arrastre de sticker al editor
  const handleStickerDrag = (e, sticker) => {
    setDraggedSticker(sticker);
    e.dataTransfer.setData('text/plain', sticker.emoji);
  };

  const handleEditorDrop = (e) => {
    e.preventDefault();
    const sticker = e.dataTransfer.getData('text/plain');
    if (sticker) {
      insertSticker(sticker);
    }
    setDraggedSticker(null);
  };

  // Mostrar/ocultar calendario
  const toggleCalendar = () => {
    setShowCalendar(!showCalendar);
  };

  // Seleccionar fecha
  const selectDate = (date) => {
    setSelectedDate(date);
    setShowCalendar(false);
  };

  // Navegar meses
  const nextMonth = () => setSelectedDate(addMonths(selectedDate, 1));
  const prevMonth = () => setSelectedDate(subMonths(selectedDate, 1));

  // Verificar PIN con animación de apertura
  const verifyPin = () => {
    if (pinInput === SECURITY_PIN) {
      setIsUnlocking(true);
      setTimeout(() => {
        setIsLocked(false);
        setShowPinModal(false);
        setPinInput('');
        setIsUnlocking(false);
        localStorage.setItem('diaryLocked', 'false');
        miha.setHappy('¡Bienvenida de nuevo, Darling! 🌸');
      }, 800);
    } else {
      miha.setConcerned('PIN incorrecto... Intenta de nuevo');
      showNotification('❌ PIN incorrecto', 'El código Strelizia es incorrecto.');
      setPinInput('');
    }
  };

  // Bloquear diario
  const lockDiary = () => {
    setIsLocked(true);
    setShowPinModal(true);
    localStorage.setItem('diaryLocked', 'true');
  };

  // Mostrar notificación
  const showNotification = (title, message) => {
    const notification = document.createElement('div');
    notification.className = 'fixed top-20 right-4 z-50 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] px-4 py-2 rounded-lg shadow-[0_0_15px_rgba(244,114,182,0.5)]';
    notification.innerHTML = `
      <div class="font-bold">${title}</div>
      <div class="text-sm">${message}</div>
    `;
    document.body.appendChild(notification);
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  };

  // Renderizar calendario
  const renderCalendar = () => {
    const startDate = startOfMonth(selectedDate);
    const endDate = endOfMonth(selectedDate);
    const days = eachDayOfInterval({ start: startDate, end: endDate });
    const weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const firstDay = startDate.getDay();
    const startingDay = firstDay === 0 ? 6 : firstDay - 1;
    const prevMonthDays = Array.from({ length: startingDay }, (_, i) => {
      const date = addDays(startDate, -(startingDay - i));
      return { date, isCurrentMonth: false };
    });
    const currentMonthDays = days.map(date => ({ date, isCurrentMonth: true }));
    const remainingDays = 42 - prevMonthDays.length - currentMonthDays.length;
    const nextMonthDays = Array.from({ length: remainingDays > 0 ? remainingDays : 0 }, (_, i) => {
      const date = addDays(endDate, i + 1);
      return { date, isCurrentMonth: false };
    });
    const allDays = [...prevMonthDays, ...currentMonthDays, ...nextMonthDays];

    return (
      <div className="calendar">
        <div className="calendar-header">
          <button onClick={prevMonth} className="calendar-nav-btn">‹</button>
          <h3 className="calendar-month">
            {format(selectedDate, 'MMMM yyyy', { locale: es })}
          </h3>
          <button onClick={nextMonth} className="calendar-nav-btn">›</button>
        </div>
        <div className="calendar-weekdays">
          {weekDays.map(day => (
            <div key={day} className="calendar-weekday">{day}</div>
          ))}
        </div>
        <div className="calendar-days">
          {allDays.map((day, index) => (
            <button
              key={index}
              onClick={() => selectDate(day.date)}
              className={`calendar-day ${!day.isCurrentMonth ? 'other-month' : ''} ${
                format(day.date, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd') ? 'selected' : ''
              }`}
            >
              {format(day.date, 'd')}
            </button>
          ))}
        </div>
      </div>
    );
  };

  // Si está bloqueado, mostrar modal de PIN con animación de corazón
  if (isLocked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <AnimatePresence>
          {!isUnlocking && (
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] p-8 rounded-2xl border-2 border-rosa shadow-[0_0_30px_rgba(244,114,182,0.3)]"
              initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0, rotate: 10 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              {/* Candado en forma de corazón */}
              <div className="flex justify-center mb-6">
                <motion.div
                  className="relative w-16 h-16"
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  <div className="absolute inset-0">
                    <div className="w-full h-full bg-gradient-to-br from-rosa to-rosa-400 rounded-full transform rotate-45 relative">
                      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/4 w-4 h-4 bg-rosa-400 rounded-full"></div>
                      <div className="absolute top-0 right-0 w-4 h-4 bg-rosa-400 rounded-full"></div>
                    </div>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center text-2xl">🔒</div>
                </motion.div>
              </div>

              <h2 className="text-2xl font-bold text-center mb-6 text-rosa">
                🔒 Código Strelizia
              </h2>
              <p className="text-center text-gray-300 mb-6">
                Ingresa el PIN de 4 dígitos para acceder al diario
              </p>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full px-4 py-3 bg-[#0f0f23] border-2 border-lilac rounded-lg text-center text-2xl text-white focus:outline-none focus:border-rosa transition-colors"
                placeholder="••••"
                maxLength="4"
              />
              <button
                onClick={verifyPin}
                className="w-full mt-4 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all"
              >
                Desbloquear
              </button>

              {/* Opción de dibujar corazón para diario secreto */}
              <div className="mt-6 text-center">
                <button
                  onClick={() => setShowHeartDraw(true)}
                  className="text-sm text-lilac hover:text-rosa transition-colors card-hover"
                  title="Dibuja un corazón para acceder al diario secreto"
                >
                  💖 ¿No recuerdas el PIN? Dibuja un corazón
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal de dibujo de corazón para diario secreto */}
        {showHeartDraw && (
          <motion.div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-3xl p-8 max-w-md w-full mx-4"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa text-center mb-4">
                💖 Diario Secreto
              </h3>
              <p className="text-center text-gray-300 text-sm mb-4">
                Dibuja un corazón para acceder al diario secreto de Miha
              </p>

              <HeartDrawCanvas
                onHeartDrawn={() => {
                  setShowHeartDraw(false);
                  setIsLocked(false);
                  setShowPinModal(false);
                  localStorage.setItem('diaryLocked', 'false');
                  miha.setHappy('¡Bienvenida, Darling! El diario secreto está desbloqueado 🌸');
                }}
              />

              <button
                onClick={() => setShowHeartDraw(false)}
                className="mt-4 w-full px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
              >
                Cancelar
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* Animación de apertura */}
        {isUnlocking && (
          <motion.div
            className="fixed inset-0 bg-[#0F0A1A] flex items-center justify-center z-[9999]"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            <motion.div
              className="text-center"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.span
                className="text-6xl mb-4 block"
                animate={{ rotate: [0, 20, -20, 0] }}
                transition={{ duration: 0.8 }}
              >
                💖
              </motion.span>
              <motion.p
                className="text-2xl text-rosa"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                ¡Bienvenida, Darling!
              </motion.p>
            </motion.div>
          </motion.div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4">
      {/* Header con fecha creativa y clima */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-xl font-bold text-rosa title-miha">
            {formatCreativeDate(selectedDate)}
          </h2>
          <div className="flex items-center gap-2">
            <span
              className="text-2xl"
              title={liveWeather?.label || 'Clima según la fecha'}
            >
              {liveWeather ? liveWeather.emoji : getWeatherEmoji(selectedDate)}
            </span>
            {liveWeather && (
              <span
                className="text-xs font-semibold text-gray-400 tabular-nums"
                title={`${liveWeather.label} · ${liveWeather.humidity != null ? `${liveWeather.humidity}% humedad` : ''}`}
              >
                {liveWeather.temp}°C
              </span>
            )}
            <MihaPet mood={miha.mood} showMessage={false} />
          </div>
        </div>

        <div className="flex justify-between items-center mb-3">
          <button
            onClick={toggleCalendar}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac rounded-lg text-sm text-gray-300 hover:bg-[#2a1a3e] transition-colors"
          >
            {showCalendar ? 'Ocultar' : 'Cambiar fecha'}
          </button>

          {/* Botón de bloqueo con candado de corazón */}
          <button
            onClick={lockDiary}
            className="px-3 py-1 bg-[#1a1a2e] border border-lilac rounded-lg text-sm text-gray-300 hover:bg-[#2a1a3e] hover:text-rosa transition-all card-hover"
            title="Bloquear diario con PIN"
          >
            🔒 Bloquear
          </button>
        </div>

        {showCalendar && (
          <motion.div
            className="bg-[#1a1a2e]/80 backdrop-blur-sm border border-lilac/50 rounded-xl p-4 mb-4"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            {renderCalendar()}
          </motion.div>
        )}
      </div>

      {/* Sistema de pestañas */}
      <div className="mb-6">
        <div className="flex gap-2 p-1 bg-[#1a1a2e]/50 rounded-xl border border-lilac/30">
          <motion.button
            onClick={() => setActiveTab('entry')}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'entry'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0-10px_rgba(244,114,182,0.3)]'
                : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
            }`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <span>📔</span> Entrada
          </motion.button>
          <motion.button
            onClick={() => setActiveTab('capsules')}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'capsules'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0-10px_rgba(244,114,182,0.3)]'
                : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
            }`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <span>💌</span> Cápsula del Tiempo
          </motion.button>
          <motion.button
            onClick={() => setActiveTab('tree')}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              activeTab === 'tree'
                ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0-10px_rgba(244,114,182,0.3)]'
                : 'text-gray-400 hover:text-white hover:bg-[#2a1a3e]/50'
            }`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <span>🌳</span> Árbol de Recuerdos
          </motion.button>
        </div>
      </div>

      {/* Contenido de las pestañas */}
      <AnimatePresence mode="wait">
        {activeTab === 'entry' && (
          <motion.div
            key="entry"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            {/* Selector de estado de ánimo */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-400 mb-3">¿Cómo te sientes hoy, Darling?</h3>
              <div className="flex gap-3 flex-wrap">
                {MOOD_OPTIONS.map(mood => (
                  <motion.button
                    key={mood.id}
                    onClick={() => setSelectedMood(mood.id)}
                    className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all card-hover ${
                      selectedMood === mood.id
                        ? `bg-gradient-to-r ${mood.color} text-white shadow-[0_0-15px_rgba(244,114,182,0.5)] scale-110`
                        : 'bg-[#1a1a2e] text-gray-300 hover:bg-[#2a1a3e] hover:text-white'
                    }`}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <span className="text-2xl">{mood.emoji}</span>
                    <span className="text-xs">{mood.name}</span>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Carrusel de stickers de Miha */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-400 mb-3">Stickers de Miha (arrástralos al editor)</h3>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {MIHA_STICKERS.map((sticker, index) => (
                  <motion.div
                    key={index}
                    className="flex flex-col items-center flex-shrink-0"
                    draggable
                    onDragStart={(e) => handleStickerDrag(e, sticker)}
                    onDragEnd={() => setDraggedSticker(null)}
                    whileHover={{ scale: 1.2, rotate: 5 }}
                    whileDrag={{ scale: 1.3, opacity: 0.7 }}
                  >
                    <div
                      className="w-12 h-12 flex items-center justify-center bg-[#1a1a2e] border border-lilac rounded-xl text-2xl cursor-grab active:cursor-grabbing card-hover"
                      title={`Insertar ${sticker.name}`}
                    >
                      {sticker.emoji}
                    </div>
                    <span className="text-xs text-gray-500 mt-1">{sticker.name}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Editor de texto con fondo de papel envejecido */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-medium text-gray-400">Tu entrada del día</h3>
              </div>

              {/* Fondo de papel envejecido con vidrio sutil */}
              <div
                className="editor-container glassmorphism relative overflow-hidden"
                onDrop={handleEditorDrop}
                onDragOver={(e) => e.preventDefault()}
              >
                {/* Imagen de papel envejecido */}
                <div
                  className="absolute inset-0 opacity-10 pointer-events-none"
                  style={{
                    backgroundImage: `
                      repeating-linear-gradient(
                        to bottom,
                        transparent,
                        transparent 20px,
                        rgba(255,255,255,0.03) 20px,
                        rgba(255,255,255,0.03) 22px
                      )
                    `,
                  }}
                />

                {/* Vidrio sutil sobre el papel */}
                <div className="absolute inset-0 bg-white/2 backdrop-blur-[1px] pointer-events-none" />

                <ReactQuill
                  ref={quillRef}
                  theme="snow"
                  value={entryContent}
                  onChange={setEntryContent}
                  placeholder="Hoy Miha te escucha... ¿cómo te sientes, Darling?"
                  className="h-64 text-gray-200 bg-transparent relative z-10"
                  style={{
                    background: 'transparent',
                    color: selectedMood
                      ? selectedMood === 'happy' ? '#7FEFBD'
                      : selectedMood === 'romantic' ? '#F9A8D4'
                      : selectedMood === 'energetic' ? '#F472B6'
                      : selectedMood === 'tired' ? '#C084FC'
                      : selectedMood === 'sad' ? '#9CA3AF'
                      : '#e0e0e0'
                      : '#e0e0e0',
                    fontFamily: 'Caveat, cursive',
                    fontSize: '16px',
                  }}
                  modules={{
                    toolbar: [
                      [{ 'header': [1, 2, false] }],
                      ['bold', 'italic', 'underline'],
                      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                      ['clean']
                    ]
                  }}
                />
              </div>
            </div>

            {/* Gestor de medios multimedia */}
            <DiaryMediaManager mediaItems={entryMedia} onMediaChange={setEntryMedia} />

            {/* Botones de acción */}
            <div className="flex justify-between items-center">
              <motion.button
                onClick={saveEntry}
                className="px-6 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0-15px_rgba(244,114,182,0.5)] transition-all flex items-center gap-2 card-hover btn-animated"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <span>💾</span>
                Guardar entrada
              </motion.button>

              <motion.button
                onClick={lockDiary}
                className="px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] hover:text-rosa transition-all flex items-center gap-2 card-hover btn-animated"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <span>🔒</span>
                Bloquear diario
              </motion.button>
            </div>
          </motion.div>
        )}

        {activeTab === 'capsules' && (
          <motion.div
            key="capsules"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <TimeCapsule user={user} miha={miha} />
          </motion.div>
        )}

        {activeTab === 'tree' && (
          <motion.div
            key="tree"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <MemoryTree user={user} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Estado de carga */}
      {isLoading && (
        <motion.div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-rosa border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-300">Cargando entrada...</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
