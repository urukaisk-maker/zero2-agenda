import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFocusMode } from '../hooks/useFocusMode.jsx';
import { useMusic } from '../contexts/MusicContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  createBackup,
  downloadJson,
  backupFilename,
  parseBackup,
  restoreBackup,
  BACKUP_TABLES,
} from '../lib/backup';
import { RADIO_STATIONS, stationById, cycleStation } from '../lib/radio';
import IngredientMixer from './IngredientMixer';
import logger from '../lib/logger';

/* ────────────────────────────────────────────────────────────
   Barra de control flotante · responsive (móvil ↔ escritorio)
   · Móvil  (<md): barra compacta "now playing" + panel inferior
   · Escritorio  : barra en una fila — accesos + reproductor
   Estilo: minimal oscuro (superficie plana, un solo acento mint,
   tipografía y spacing como protagonistas)
   ──────────────────────────────────────────────────────────── */

/* Chip de acceso rápido (barra de escritorio) */
const QuickAccessButton = ({ icon, label, onClick, active = false }) => (
  <motion.button
    onClick={onClick}
    className={`flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors ${
      active
        ? 'bg-mint/15 text-mint'
        : 'text-gray-400 hover:text-white hover:bg-white/[0.06]'
    }`}
    whileHover={{ y: -1 }}
    whileTap={{ scale: 0.96 }}
    title={label}
    aria-label={label}
    aria-pressed={active}
  >
    <span className="text-sm leading-none">{icon}</span>
    <span className="leading-none">{label}</span>
  </motion.button>
);

/* Tile de la rejilla del panel */
const PanelAction = ({ icon, label, onClick, active = false }) => (
  <motion.button
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1.5 w-full py-3.5 rounded-xl border transition-colors ${
      active
        ? 'bg-mint text-[#0d0d12] border-mint font-semibold'
        : 'bg-white/[0.03] border-white/[0.07] text-gray-300 hover:bg-white/[0.07] hover:border-white/20 hover:text-white'
    }`}
    whileHover={{ y: -2 }}
    whileTap={{ scale: 0.97 }}
    aria-label={label}
    aria-pressed={active}
  >
    <span className="text-lg leading-none">{icon}</span>
    <span className="text-[11px] font-medium leading-none">{label}</span>
  </motion.button>
);

/* Indicador de ecualizador para la pista en reproducción */
const Equalizer = () => (
  <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className="w-1 bg-mint rounded-full animate-pulse"
        style={{
          height: '100%',
          animationDelay: `${i * 0.18}s`,
          animationDuration: '0.9s',
        }}
      />
    ))}
  </span>
);

/* Etiqueta de sección en versalitas (jerarquía tipográfica) */
const SectionLabel = ({ children, extra = null }) => (
  <div className="flex items-center justify-between">
    <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-500">
      {children}
    </h4>
    {extra}
  </div>
);

export default function FloatingControlBar() {
  const {
    tracks,
    favorites,
    currentTrack,
    isPlaying,
    volume,
    setVolume,
    playTrack,
    togglePlay,
    nextTrack,
    toggleFavorite,
    playRadio,
    radioStation,
  } = useMusic();

  const [showPanel, setShowPanel] = useState(false);
  const [showMixer, setShowMixer] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [backupState, setBackupState] = useState(''); // '' | 'working' | 'done' | 'error'
  const [restoreState, setRestoreState] = useState(''); // '' | 'working' | 'done' | 'error'
  const [restoreMsg, setRestoreMsg] = useState('');
  // Backup parseado a la espera de confirmación inline (sin window.confirm)
  const [pendingRestore, setPendingRestore] = useState(null); // { backup, fileName, total }
  const restoreInputRef = useRef(null);
  const lastScrollY = useRef(0);
  const focusMode = useFocusMode();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Restauración: importa un JSON de copia y lo inserta en las 17 tablas
  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permitir reseleccionar el mismo archivo
    if (!file || !user) return;
    try {
      const backup = parseBackup(await file.text());
      const total = BACKUP_TABLES.reduce(
        (n, t) => n + (backup.tables?.[t]?.rows?.length || 0),
        0
      );
      if (total === 0) {
        setRestoreMsg('El backup no tiene registros');
        setRestoreState('error');
        setTimeout(() => setRestoreState(''), 3500);
        return;
      }
      // Confirmación inline (sin diálogos nativos): se guarda el backup ya
      // parseado y la usuaria confirma en el panel inferior.
      setPendingRestore({ backup, fileName: file.name, total });
    } catch (err) {
      setRestoreMsg(err.message || 'No se pudo restaurar');
      setRestoreState('error');
      setTimeout(() => {
        setRestoreState('');
        setRestoreMsg('');
      }, 4500);
    }
  };

  const confirmRestore = async () => {
    const pending = pendingRestore;
    if (!pending || !user) return;
    setPendingRestore(null);
    setRestoreState('working');
    try {
      const res = await restoreBackup({ supabase, backup: pending.backup, userId: user.id });
      const notas = [];
      if (res.duplicates > 0) notas.push(`${res.duplicates} duplicado(s) ya presente(s), omitidos`);
      if (res.failed > 0) notas.push(`${res.failed} fila(s) con error`);
      if (res.errors.length > 0) {
        setRestoreMsg(
          `⚠ ${res.inserted} insertados · error en ${res.errors.length} tabla(s)` +
            (notas.length ? ` · ${notas.join(' · ')}` : '')
        );
        setRestoreState('error');
      } else {
        setRestoreMsg(
          `✓ ${res.inserted} registro(s) restaurados` + (notas.length ? ` · ${notas.join(' · ')}` : '')
        );
        setRestoreState('done');
      }
    } catch (err) {
      setRestoreMsg(err.message || 'No se pudo restaurar');
      setRestoreState('error');
    }
    setTimeout(() => {
      setRestoreState('');
      setRestoreMsg('');
    }, 4500);
  };

  // Copia de seguridad: descarga las 17 tablas del usuario como JSON
  const handleBackup = async () => {
    if (!user || backupState === 'working') return;
    setBackupState('working');
    try {
      const backup = await createBackup({ supabase, userId: user.id });
      downloadJson(backup, backupFilename());
      setBackupState('done');
      setTimeout(() => setBackupState(''), 3000);
    } catch (err) {
      logger.error('Error creando la copia:', err);
      setBackupState('error');
      setTimeout(() => setBackupState(''), 3000);
    }
  };

  // Ocultar la barra al hacer scroll hacia abajo y mostrarla al subir o volver arriba
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;

      if (currentScrollY <= 40) {
        setIsVisible(true);
      } else if (currentScrollY > lastScrollY.current + 6) {
        setIsVisible(false);
        setShowPanel(false);
      } else if (currentScrollY < lastScrollY.current - 6) {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ESC para cerrar el panel
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowPanel(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeTrack = currentTrack || tracks[0];
  const isFavorite = activeTrack && favorites.has(activeTrack.id);
  const radioOn = isPlaying && currentTrack?.isRadio;
  const displayTitle = activeTrack?.title || '📻 Radio Miha lista';
  const displaySub = activeTrack?.artist || 'Música preparada — solo dale a ▶';

  const togglePanel = () => setShowPanel((v) => !v);
  const closePanel = () => setShowPanel(false);

  // Soporte de teclado para los elementos "button" hechos con div:
  // Enter/Espacio activan el panel, Escape lo cierra.
  const handlePanelKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePanel();
    }
  };

  useEffect(() => {
    if (!showPanel) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPanel]);
  const goToShoppingList = () => {
    closePanel();
    navigate('/cocina');
  };
  const goToWeather = () => {
    closePanel();
    navigate('/diario');
  };
  const goToMusic = () => {
    closePanel();
    navigate('/musica');
  };
  const toggleFocusMode = () => {
    focusMode.toggleFocusMode();
  };
  const openMixer = () => {
    closePanel();
    setShowMixer(true);
  };

  const quickActions = [
    { key: 'compra', icon: '🛒', label: 'Compra', onClick: goToShoppingList },
    { key: 'clima', icon: '🌤️', label: 'Clima', onClick: goToWeather },
    {
      key: 'enfoque',
      icon: focusMode.isActive ? '🎯' : '🌙',
      label: focusMode.isActive ? 'Focus' : 'Enfoque',
      onClick: () => {
        closePanel();
        toggleFocusMode();
      },
      active: focusMode.isActive,
    },
    { key: 'musica', icon: '🎵', label: 'Música', onClick: goToMusic },
    { key: 'salon', icon: '✂️', label: 'Salón', onClick: () => { closePanel(); navigate('/peluqueria'); } },
    { key: 'lista', icon: '🛍️', label: 'Lista', onClick: goToShoppingList },
    { key: 'mixer', icon: '🧪', label: 'Minijuego', onClick: openMixer },
  ];

  const coverFallback = (
    <div className="w-8 h-8 bg-[#16161d] rounded-full flex items-center justify-center relative">
      <div className="w-2 h-2 bg-mint rounded-full border border-white/40" />
    </div>
  );

  return (
    <motion.div
      className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pb-20 md:pb-4 pointer-events-none"
      initial={{ y: 100, opacity: 0 }}
      animate={{
        y: isVisible || showMixer ? 0 : 140,
        opacity: isVisible || showMixer ? 1 : 0,
      }}
      exit={{ y: 100, opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
    >
      <motion.div
        className={`relative flex items-center gap-2 md:gap-3 px-2.5 md:px-4 py-2 md:py-2.5 w-[calc(100vw-16px)] md:w-auto max-w-[760px] md:max-w-none bg-[#101016]/95 backdrop-blur-xl border border-white/10 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.45)] ${
          isVisible || showMixer ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        layout
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        {/* ── MÓVIL: barra compacta "now playing" ── */}
        <div className="flex md:hidden items-center gap-2.5 w-full min-w-0">
          <motion.button
            className={`relative w-10 h-10 shrink-0 rounded-full bg-[#16161d] border border-white/10 flex items-center justify-center overflow-hidden ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            style={{ animationDuration: '12s', animationPlayState: isPlaying ? 'running' : 'paused' }}
            onClick={togglePanel}
            whileTap={{ scale: 0.92 }}
            title="Abrir panel de control"
            aria-label="Abrir panel de control"
          >
            {activeTrack?.cover ? (
              <img src={activeTrack.cover} alt="" className="w-full h-full object-cover" />
            ) : (
              coverFallback
            )}
          </motion.button>

          <div
            className="flex-1 min-w-0 text-left cursor-pointer"
            onClick={togglePanel}
            onKeyDown={handlePanelKeyDown}
            role="button"
            tabIndex={0}
            aria-label="Abrir biblioteca de música"
          >
            <p className="text-xs font-semibold text-gray-100 truncate leading-tight">
              {displayTitle}
            </p>
            <p className="text-[10px] text-gray-500 truncate leading-tight">
              {displaySub}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-mint flex items-center justify-center text-[#0d0d12] font-bold text-sm"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isPlaying ? '⏸' : '▶'}
            </motion.button>
            <motion.button
              onClick={nextTrack}
              className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/[0.09] transition-colors"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              title="Siguiente"
              aria-label="Siguiente"
            >
              ⏭
            </motion.button>
            <motion.button
              onClick={() => activeTrack && !activeTrack.isRadio && toggleFavorite(activeTrack.id)}
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm transition-colors ${
                isFavorite
                  ? 'bg-mint/15 text-mint'
                  : 'bg-white/[0.05] border border-white/10 text-gray-400 hover:text-white'
              }`}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              title="Guardar canción"
              aria-label="Guardar canción"
            >
              ♥
            </motion.button>
          </div>
        </div>

        {/* ── ESCRITORIO: una sola fila — accesos + reproductor ── */}
        <div className="hidden md:flex items-center gap-2 lg:gap-3 w-full">
          {/* Accesos rápidos izquierda */}
          <div className="flex items-center gap-1">
            <QuickAccessButton icon="🛒" label="Compra" onClick={goToShoppingList} />
            <QuickAccessButton icon="🌤️" label="Clima" onClick={goToWeather} />
          </div>

          <span className="w-px h-6 bg-white/10" aria-hidden="true" />

          {/* Reproductor */}
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.div
              className={`relative w-9 h-9 shrink-0 rounded-full bg-[#16161d] border border-white/10 flex items-center justify-center cursor-pointer overflow-hidden ${
                isPlaying ? 'animate-spin-slow' : ''
              }`}
              style={{ animationDuration: '12s', animationPlayState: isPlaying ? 'running' : 'paused' }}
              onClick={togglePanel}
              onKeyDown={handlePanelKeyDown}
              role="button"
              tabIndex={0}
              aria-label="Abrir biblioteca de música"
              title="Abrir biblioteca"
            >
              {activeTrack?.cover ? (
                <img src={activeTrack.cover} alt="" className="w-full h-full object-cover" />
              ) : (
                coverFallback
              )}
            </motion.div>

            <div
              className="hidden lg:block w-28 min-w-0 cursor-pointer"
              onClick={togglePanel}
              onKeyDown={handlePanelKeyDown}
              role="button"
              tabIndex={0}
              aria-label="Abrir biblioteca de música"
              title="Abrir biblioteca"
            >
              <p className="text-xs font-semibold text-gray-100 truncate leading-tight">
                {displayTitle}
              </p>
              <p className="text-[10px] text-gray-500 truncate leading-tight">
                {displaySub}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <motion.button
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-mint flex items-center justify-center text-[#0d0d12] font-bold text-sm"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.9 }}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              >
                {isPlaying ? '⏸' : '▶'}
              </motion.button>
              <motion.button
                onClick={nextTrack}
                className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/[0.09] transition-colors"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.9 }}
                title="Siguiente"
                aria-label="Siguiente"
              >
                ⏭
              </motion.button>
              <motion.button
                onClick={() => activeTrack && !activeTrack.isRadio && toggleFavorite(activeTrack.id)}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-colors ${
                  isFavorite
                    ? 'bg-mint/15 text-mint'
                    : 'bg-white/[0.05] border border-white/10 text-gray-400 hover:text-white'
                }`}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.9 }}
                title="Guardar canción"
                aria-label="Guardar canción"
              >
                ♥
              </motion.button>
            </div>

            <div className="hidden xl:flex items-center gap-2 ml-1" title="Volumen">
              <span className="text-xs text-gray-500">{volume === 0 ? '🔇' : '🔊'}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="!w-16 !m-0 !p-0 accent-[#7FEFBD] cursor-pointer"
                aria-label="Volumen"
              />
            </div>
          </div>

          <span className="w-px h-6 bg-white/10 hidden lg:block" aria-hidden="true" />

          {/* Accesos rápidos derecha */}
          <div className="flex items-center gap-1">
            <QuickAccessButton
              icon={focusMode.isActive ? '🎯' : '🌙'}
              label={focusMode.isActive ? 'Focus' : 'Enfoque'}
              onClick={toggleFocusMode}
              active={focusMode.isActive}
            />
            <QuickAccessButton icon="🎵" label="Música" onClick={goToMusic} />
            <QuickAccessButton icon="✂️" label="Salón" onClick={() => navigate('/peluqueria')} />
            <QuickAccessButton icon="🛍️" label="Lista" onClick={goToShoppingList} />
          </div>

          {/* Texto "Miha" con doble clic para abrir minijuego */}
          <motion.span
            className="cursor-pointer select-none hidden xl:block text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-600 hover:text-mint transition-colors px-1"
            onDoubleClick={() => setShowMixer(true)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title="Doble clic para abrir minijuego de ingredientes"
          >
            Miha
          </motion.span>
        </div>
      </motion.div>

      {/* ── PANEL MODAL (bottom sheet en móvil · popover en escritorio) ── */}
      <AnimatePresence>
        {showPanel && (
          <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center pointer-events-none">
            {/* Fondo difuminado */}
            <motion.div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closePanel}
            />

            <motion.div
              className="relative pointer-events-auto w-full md:w-[420px] max-h-[82vh] md:max-h-[78vh] overflow-y-auto overscroll-contain rounded-t-3xl md:rounded-2xl backdrop-blur-xl border border-white/10 shadow-[0_12px_48px_rgba(0,0,0,0.5)] md:mb-0"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(16,16,22,0.93), rgba(16,16,22,0.97)), url('/panel-bg.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              initial={{ y: 60, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 60, opacity: 0, scale: 0.98 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              role="dialog"
              aria-label="Panel de control"
            >
              {/* Handle visual (móvil) */}
              <div className="md:hidden sticky top-0 pt-3 pb-1 bg-[#101016] z-10">
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />
              </div>

              {/* Cabecera */}
              <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icon-192.png"
                    alt=""
                    className="w-8 h-8 rounded-lg border border-white/10"
                  />
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-300">
                      Miha · Centro de control
                    </h3>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      Radio · acciones · datos
                    </p>
                  </div>
                </div>
                <button
                  onClick={closePanel}
                  className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/10 text-gray-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                  aria-label="Cerrar panel"
                >
                  ✕
                </button>
              </div>

              {/* 📻 Radio siempre lista */}
              <div className="mx-5 rounded-2xl border border-white/[0.08] bg-white/[0.03] overflow-hidden">
                <div className="flex items-center gap-3 px-3.5 pt-3 pb-2.5">
                  <motion.div
                    className={`w-11 h-11 shrink-0 rounded-full bg-[#16161d] border border-white/10 flex items-center justify-center overflow-hidden ${
                      radioOn ? 'animate-spin-slow' : ''
                    }`}
                    style={{
                      animationDuration: '12s',
                      animationPlayState: radioOn ? 'running' : 'paused',
                    }}
                  >
                    <img src="/icon-192.png" alt="" className="w-full h-full object-cover" />
                  </motion.div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-100 truncate">
                      📻 {stationById(radioStation).name}
                    </p>
                    <p className="text-[10px] text-gray-500 truncate">
                      {radioOn
                        ? 'Sonando en directo · generada al vuelo'
                        : 'Lista — solo dale a ▶'}
                    </p>
                  </div>
                  <motion.button
                    onClick={() => (radioOn ? togglePlay() : playRadio(radioStation))}
                    className="w-9 h-9 shrink-0 rounded-full bg-mint flex items-center justify-center text-[#0d0d12] font-bold text-sm"
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.9 }}
                    aria-label={radioOn ? 'Pausar radio' : 'Reproducir radio'}
                  >
                    {radioOn ? '⏸' : '▶'}
                  </motion.button>
                  <motion.button
                    onClick={() => playRadio(cycleStation(radioStation, 1))}
                    className="w-9 h-9 shrink-0 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/[0.09] transition-colors"
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.9 }}
                    title="Siguiente estación"
                    aria-label="Siguiente estación"
                  >
                    ⏭
                  </motion.button>
                </div>
                <div className="flex gap-1.5 px-3.5 pb-3">
                  {RADIO_STATIONS.map((station) => {
                    const active = radioStation === station.id;
                    return (
                      <button
                        key={station.id}
                        onClick={() => playRadio(station.id)}
                        title={station.desc}
                        className={`flex-1 text-[10px] font-semibold py-1.5 rounded-full border transition-colors ${
                          active && currentTrack?.isRadio
                            ? 'bg-mint/15 border-mint/40 text-mint'
                            : 'bg-white/[0.03] border-white/[0.07] text-gray-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        {station.icon} {station.name.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rejilla de acciones rápidas */}
              <div className="mt-4 px-5">
                <SectionLabel>Acciones</SectionLabel>
              </div>
              <div className="grid grid-cols-4 gap-2 px-5 mt-2">
                {quickActions.map((action) => (
                  <PanelAction key={action.key} {...action} />
                ))}
                {/* Relleno para completar la última fila en pantallas pequeñas */}
                <span className="hidden" aria-hidden="true" />
              </div>

              {/* Volumen */}
              <div className="mx-5 mt-4 pt-3.5 border-t border-white/[0.06] flex items-center gap-3">
                <span className="text-sm text-gray-500">{volume === 0 ? '🔇' : '🔊'}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="flex-1 !m-0 !p-0 accent-[#7FEFBD] cursor-pointer"
                  aria-label="Volumen"
                />
                <span className="text-[10px] tabular-nums text-gray-600 w-8 text-right">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              {/* Biblioteca rápida */}
              <div className="px-5 pt-4 pb-4">
                <div className="mb-2.5">
                  <SectionLabel
                    extra={
                      isPlaying && activeTrack ? (
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-mint">
                          <Equalizer /> Suena ahora
                        </span>
                      ) : null
                    }
                  >
                    Biblioteca <span className="text-gray-600 font-normal">({tracks.length})</span>
                  </SectionLabel>
                </div>

                {tracks.length === 0 ? (
                  <div className="text-center py-7 px-4 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
                    <span className="text-3xl block mb-2">🎧</span>
                    <p className="text-xs text-gray-300 font-medium">Tu biblioteca está vacía</p>
                    <p className="text-[11px] text-gray-600 mt-1 mb-3.5">
                      No pasa nada — la 📻 radio de arriba ya suena. Sube tus
                      canciones cuando quieras llevar tu música
                    </p>
                    <button
                      onClick={goToMusic}
                      className="text-xs px-4 py-2 rounded-lg bg-mint text-[#0d0d12] font-bold hover:bg-mint/90 transition-colors"
                    >
                      🎵 Abrir Estudio Musical
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1 max-h-56 overflow-y-auto pr-1">
                    {tracks.map((track) => {
                      const isActive = activeTrack?.id === track.id;
                      const isFav = favorites.has(track.id);
                      return (
                        <motion.div
                          key={track.id}
                          className={`group flex items-center gap-3 p-2 rounded-xl cursor-pointer border transition-colors ${
                            isActive
                              ? 'border-white/10 bg-white/[0.06]'
                              : 'border-transparent hover:bg-white/[0.04]'
                          }`}
                          onClick={() => playTrack(track)}
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.99 }}
                        >
                          <div className="w-9 h-9 shrink-0 rounded-lg bg-[#16161d] border border-white/10 flex items-center justify-center overflow-hidden">
                            {track.cover ? (
                              <img src={track.cover} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-sm">
                                {track.source === 'local' ? '🎵' : '📻'}
                              </span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-xs font-semibold truncate ${
                                isActive ? 'text-mint' : 'text-gray-200'
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="text-[11px] text-gray-600 truncate">{track.artist}</p>
                          </div>

                          {isActive && isPlaying && <Equalizer />}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(track.id);
                            }}
                            className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs transition-all ${
                              isFav
                                ? 'bg-mint/15 text-mint opacity-100'
                                : 'text-gray-600 hover:text-mint opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                            aria-label="Guardar canción"
                          >
                            ♥
                          </button>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Datos: copia, restauración y subida */}
              <div className="px-5 pb-6">
                <div className="pt-4 border-t border-white/[0.06]">
                  <div className="mb-2.5">
                    <SectionLabel>Datos</SectionLabel>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={handleBackup}
                      disabled={backupState === 'working'}
                      title="Descargar copia de seguridad de todos tus datos (JSON)"
                      className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors disabled:opacity-60 ${
                        backupState === 'error'
                          ? 'bg-red-500/15 text-red-300'
                          : 'bg-white/[0.06] text-gray-300 hover:bg-white/[0.1] hover:text-white'
                      }`}
                    >
                      {backupState === 'working'
                        ? '⏳ Preparando…'
                        : backupState === 'done'
                          ? '✓ Copia descargada'
                          : '💾 Copia'}
                    </button>
                    <button
                      onClick={() => restoreInputRef.current?.click()}
                      disabled={restoreState === 'working'}
                      title={restoreMsg || 'Restaurar datos desde un JSON de copia'}
                      className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors disabled:opacity-60 ${
                        restoreState === 'error'
                          ? 'bg-red-500/15 text-red-300'
                          : restoreState === 'done'
                            ? 'bg-mint/15 text-mint'
                            : 'bg-white/[0.06] text-gray-300 hover:bg-white/[0.1] hover:text-white'
                      }`}
                    >
                      {restoreState === 'working'
                        ? '⏳ Restaurando…'
                        : restoreState === 'done'
                          ? '✓ Restaurado'
                          : restoreState === 'error'
                            ? '⚠ Revisa'
                            : '📂 Restaurar'}
                    </button>
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={handleRestoreFile}
                    />
                    <button
                      onClick={goToMusic}
                      className="text-xs px-3 py-1.5 rounded-lg bg-mint/10 text-mint font-semibold hover:bg-mint/20 transition-colors"
                    >
                      ⬆ Subir canciones
                    </button>
                  </div>
                  {pendingRestore && (
                    <div
                      className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-400/40"
                      role="alertdialog"
                      aria-label="Confirmar restauración"
                    >
                      <p className="text-xs text-amber-100 mb-2.5">
                        ¿Restaurar {pendingRestore.total} registro(s) de «{pendingRestore.fileName}»?
                        Se añadirán a tus datos actuales.
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          onClick={confirmRestore}
                          className="text-xs px-3 py-1.5 rounded-lg bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold"
                        >
                          Sí, restaurar
                        </button>
                        <button
                          onClick={() => setPendingRestore(null)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-white/[0.06] text-gray-300 hover:bg-white/[0.1] hover:text-white font-semibold"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showMixer && <IngredientMixer onClose={() => setShowMixer(false)} />}
    </motion.div>
  );
}
