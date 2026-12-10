import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFocusMode } from '../hooks/useFocusMode.jsx';
import { useMusic } from '../contexts/MusicContext';
import IngredientMixer from './IngredientMixer';

/* ────────────────────────────────────────────────────────────
   Barra de control flotante · responsive (móvil ↔ escritorio)
   · Móvil  (<md): barra compacta "now playing" + panel inferior
   · Escritorio  : barra completa con accesos rápidos + volumen
   ──────────────────────────────────────────────────────────── */

const QuickAccessButton = ({ icon, label, onClick, active = false }) => (
  <motion.button
    onClick={onClick}
    className={`relative flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all duration-300 card-hover ${
      active
        ? 'bg-gradient-to-br from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.5)]'
        : 'bg-[#1a1a2e]/50 text-gray-400 hover:bg-[#2a1a3e]/50 hover:text-lilac hover:shadow-[0_0_15px_rgba(192,132,252,0.3)]'
    }`}
    whileHover={{ scale: 1.1, y: -2 }}
    whileTap={{ scale: 0.95 }}
    title={label}
    aria-label={label}
  >
    <span className="text-2xl mb-1">{icon}</span>
    <span className="text-xs font-medium opacity-80">{label}</span>
  </motion.button>
);

/* Botón compacto para la rejilla del panel */
const PanelAction = ({ icon, label, onClick, active = false }) => (
  <motion.button
    onClick={onClick}
    className={`flex flex-col items-center justify-center gap-1 w-full py-3 rounded-2xl border transition-all ${
      active
        ? 'bg-gradient-to-br from-mint to-rosa/90 border-mint text-[#0F0A1A] shadow-[0_0_15px_rgba(127,239,189,0.35)]'
        : 'bg-[#0F0A1A]/60 border-lilac/20 text-gray-300 hover:border-lilac/60 hover:text-lilac hover:bg-[#2a1a3e]/60'
    }`}
    whileHover={{ scale: 1.04, y: -2 }}
    whileTap={{ scale: 0.96 }}
    aria-label={label}
  >
    <span className="text-xl">{icon}</span>
    <span className="text-[11px] font-semibold leading-none">{label}</span>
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
  } = useMusic();

  const [showPanel, setShowPanel] = useState(false);
  const [showMixer, setShowMixer] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const focusMode = useFocusMode();
  const navigate = useNavigate();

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

  const togglePanel = () => setShowPanel((v) => !v);
  const closePanel = () => setShowPanel(false);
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
    <div className="w-8 h-8 bg-gradient-to-br from-pink-300 to-pink-400 rounded-full flex items-center justify-center relative">
      <div className="w-2 h-2 bg-rosa rounded-full border border-white" />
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
        className={`relative flex items-center justify-center gap-2.5 md:gap-4 px-3 md:px-6 py-2.5 md:py-3 w-[calc(100vw-16px)] md:w-auto max-w-[640px] md:max-w-none bg-gradient-to-r from-[#0F0A1A]/85 to-[#1a0a2e]/85 backdrop-blur-md border border-mint/20 rounded-2xl md:rounded-3xl shadow-[0_0_30px_rgba(0,0,0,0.45)] ${
          isVisible || showMixer ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        layout
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        {/* Borde superior con degradado animado mint/lilac/rosa */}
        <div className="absolute -top-0.5 left-0 right-0 h-0.5 rounded-full overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa animate-aurora-rotate" />
          <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa blur-sm opacity-50 animate-aurora-rotate-reverse" />
        </div>

        {/* ── MÓVIL: barra compacta "now playing" ── */}
        <div className="flex md:hidden items-center gap-2.5 w-full min-w-0">
          <motion.button
            className={`relative w-11 h-11 shrink-0 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/30 flex items-center justify-center overflow-hidden shadow-[0_0_12px_rgba(127,239,189,0.25)] ${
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

          <div className="flex-1 min-w-0 text-left" onClick={togglePanel} role="button" tabIndex={0}>
            <p className="text-xs font-semibold text-gray-200 truncate leading-tight">
              {activeTrack?.title || 'Abrir Música'}
            </p>
            <p className="text-[10px] text-gray-500 truncate leading-tight">
              {activeTrack?.artist || 'Sube tus canciones'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-gradient-to-br from-mint to-lilac flex items-center justify-center text-[#0F0A1A] font-bold text-sm card-hover"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isPlaying ? '⏸' : '▶'}
            </motion.button>
            <motion.button
              onClick={nextTrack}
              className="w-8 h-8 rounded-full bg-[#1a1a2e]/60 border border-lilac/30 flex items-center justify-center text-gray-300 hover:text-mint card-hover"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              title="Siguiente"
              aria-label="Siguiente"
            >
              ⏭
            </motion.button>
            <motion.button
              onClick={() => activeTrack && toggleFavorite(activeTrack.id)}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm card-hover ${
                isFavorite
                  ? 'bg-gradient-to-br from-rosa to-pink-400 text-white shadow-[0_0_10px_rgba(244,114,182,0.5)]'
                  : 'bg-[#1a1a2e]/60 border border-lilac/30 text-gray-400'
              }`}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              title="Guardar canción"
              aria-label="Guardar canción"
            >
              ♥
            </motion.button>
          </div>
        </div>

        {/* ── ESCRITORIO: accesos rápidos izquierda ── */}
        <div className="hidden md:flex items-center gap-3">
          <QuickAccessButton icon="🛒" label="Compra" onClick={goToShoppingList} />
          <QuickAccessButton icon="🌤️" label="Clima" onClick={goToWeather} />
        </div>

        {/* Texto "Miha" con doble clic para abrir minijuego (solo escritorio) */}
        <motion.div
          className="cursor-pointer select-none hidden lg:block"
          onDoubleClick={() => setShowMixer(true)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          title="Doble clic para abrir minijuego de ingredientes"
        >
          <span className="text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-mint to-rosa">
            Miha
          </span>
        </motion.div>

        {/* ── ESCRITORIO: mini-reproductor vertical ── */}
        <div className="hidden md:flex flex-col items-center">
          <motion.div
            className={`relative w-16 h-16 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-4 border-mint/30 flex items-center justify-center cursor-pointer shadow-[0_0_15px_rgba(127,239,189,0.3)] overflow-hidden ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            style={{ animationDuration: '12s', animationPlayState: isPlaying ? 'running' : 'paused' }}
            onClick={togglePanel}
            title="Ver biblioteca rápida"
            layout
          >
            {activeTrack?.cover ? (
              <img src={activeTrack.cover} alt="" className="w-full h-full object-cover" />
            ) : (
              coverFallback
            )}
          </motion.div>

          {/* Controles reales */}
          <div className="flex items-center gap-2 mt-2">
            <motion.button
              onClick={togglePlay}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-mint to-lilac flex items-center justify-center text-[#0F0A1A] font-bold text-sm transition-all card-hover"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isPlaying ? '⏸' : '▶'}
            </motion.button>

            <motion.button
              onClick={nextTrack}
              className="w-7 h-7 rounded-full bg-[#1a1a2e]/50 border border-lilac/30 flex items-center justify-center text-gray-300 hover:text-mint hover:bg-[#2a1a3e]/50 transition-all card-hover"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Siguiente"
              aria-label="Siguiente"
            >
              ⏭
            </motion.button>

            <motion.button
              onClick={() => activeTrack && toggleFavorite(activeTrack.id)}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-sm transition-all card-hover ${
                isFavorite
                  ? 'bg-gradient-to-br from-rosa to-pink-400 text-white shadow-[0_0_10px_rgba(244,114,182,0.5)]'
                  : 'bg-[#1a1a2e]/50 border border-lilac/30 text-gray-400 hover:text-rosa'
              }`}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Guardar canción"
              aria-label="Guardar canción"
            >
              ♥
            </motion.button>

            <div className="hidden lg:flex items-center gap-1.5 ml-1" title="Volumen">
              <span className="text-xs text-gray-400">{volume === 0 ? '🔇' : '🔊'}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="!w-16 !m-0 !p-0 accent-[#F472B6] cursor-pointer"
                aria-label="Volumen"
              />
            </div>
          </div>

          <div className="mt-1 text-center cursor-pointer max-w-40" onClick={togglePanel} title="Abrir biblioteca">
            <p className="text-xs font-medium text-gray-300 truncate hover:text-mint">
              {activeTrack?.title || 'Abrir Música'}
            </p>
            <p className="text-[11px] text-gray-500 truncate">
              {activeTrack?.artist || 'Sube tus canciones'}
            </p>
          </div>
        </div>

        {/* ── ESCRITORIO: accesos rápidos derecha ── */}
        <div className="hidden md:flex items-center gap-3">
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
      </motion.div>

      {/* ── PANEL MODAL (bottom sheet en móvil · popover en escritorio) ── */}
      <AnimatePresence>
        {showPanel && (
          <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center pointer-events-none">
            {/* Fondo difuminado */}
            <motion.div
              className="absolute inset-0 bg-black/55 backdrop-blur-sm pointer-events-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closePanel}
            />

            <motion.div
              className="relative pointer-events-auto w-full md:w-[440px] max-h-[82vh] md:max-h-[78vh] overflow-y-auto overscroll-contain rounded-t-3xl md:rounded-3xl bg-gradient-to-b from-[#1a1a2e]/97 to-[#12081f]/97 backdrop-blur-xl border border-mint/25 shadow-[0_-10px_50px_rgba(0,0,0,0.6)] md:mb-0"
              initial={{ y: 60, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 60, opacity: 0, scale: 0.98 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              role="dialog"
              aria-label="Panel de control"
            >
              {/* Handle visual (móvil) */}
              <div className="md:hidden sticky top-0 pt-2.5 pb-1 bg-gradient-to-b from-[#1a1a2e] to-transparent z-10">
                <div className="w-10 h-1 bg-lilac/40 rounded-full mx-auto" />
              </div>

              {/* Cabecera */}
              <div className="flex items-center justify-between px-4 pt-3 md:pt-4 pb-2">
                <div>
                  <h3 className="text-sm font-bold text-rosa">🎛️ Centro de control</h3>
                  <p className="text-[11px] text-gray-500">Acciones rápidas · volumen · biblioteca</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={goToMusic}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-mint/20 text-mint font-semibold hover:bg-mint/30 transition-colors"
                  >
                    + Subir canciones
                  </button>
                  <button
                    onClick={closePanel}
                    className="w-8 h-8 rounded-full bg-[#0F0A1A]/60 border border-lilac/20 text-gray-400 hover:text-mint hover:border-mint/40 transition-all"
                    aria-label="Cerrar panel"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Rejilla de acciones rápidas */}
              <div className="grid grid-cols-4 md:grid-cols-4 gap-2 px-4 pt-1">
                {quickActions.map((action) => (
                  <PanelAction key={action.key} {...action} />
                ))}
                {/* Relleno para completar la última fila en pantallas pequeñas */}
                <span className="hidden" aria-hidden="true" />
              </div>

              {/* Volumen */}
              <div className="mx-4 mt-3 flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-[#0F0A1A]/50 border border-lilac/15">
                <span className="text-sm">{volume === 0 ? '🔇' : '🔊'}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="flex-1 !m-0 !p-0 accent-[#F472B6] cursor-pointer"
                  aria-label="Volumen"
                />
                <span className="text-[10px] text-gray-500 w-8 text-right">{Math.round(volume * 100)}%</span>
              </div>

              {/* Biblioteca rápida */}
              <div className="px-4 pt-4 pb-5">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold text-mint">
                    🎵 Biblioteca Rápida{' '}
                    <span className="text-gray-500 font-normal">({tracks.length})</span>
                  </h4>
                  {isPlaying && activeTrack && (
                    <span className="flex items-center gap-1.5 text-[10px] text-mint font-semibold">
                      <Equalizer /> SUENA AHORA
                    </span>
                  )}
                </div>

                {tracks.length === 0 ? (
                  <div className="text-center py-6 px-4 rounded-2xl border border-dashed border-lilac/30 bg-[#0F0A1A]/40">
                    <span className="text-3xl block mb-2">🎧</span>
                    <p className="text-xs text-gray-300 font-medium">Tu biblioteca está vacía</p>
                    <p className="text-[11px] text-gray-500 mt-1 mb-3">
                      Sube tus canciones y suénalas desde cualquier pantalla
                    </p>
                    <button
                      onClick={goToMusic}
                      className="text-xs px-4 py-2 rounded-xl bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] font-bold hover:opacity-90 transition-opacity"
                    >
                      🎵 Abrir Estudio Musical
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {tracks.map((track) => {
                      const isActive = activeTrack?.id === track.id;
                      const isFav = favorites.has(track.id);
                      return (
                        <motion.div
                          key={track.id}
                          className={`group flex items-center gap-3 p-2 rounded-xl cursor-pointer border transition-all ${
                            isActive
                              ? 'border-mint/70 bg-mint/10 shadow-[0_0_12px_rgba(127,239,189,0.15)]'
                              : 'border-transparent bg-[#0F0A1A]/45 hover:border-lilac/40 hover:bg-[#2a1a3e]/50'
                          }`}
                          onClick={() => playTrack(track)}
                          whileHover={{ x: 3 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <div className="w-10 h-10 shrink-0 rounded-lg bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border border-mint/20 flex items-center justify-center overflow-hidden">
                            {track.cover ? (
                              <img src={track.cover} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-base">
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
                            <p className="text-[11px] text-gray-500 truncate">{track.artist}</p>
                          </div>

                          {isActive && isPlaying && <Equalizer />}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(track.id);
                            }}
                            className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs transition-all ${
                              isFav
                                ? 'bg-rosa/25 text-rosa'
                                : 'text-gray-600 hover:text-rosa opacity-0 group-hover:opacity-100 focus:opacity-100'
                            } ${isFav ? 'opacity-100' : ''}`}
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
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showMixer && <IngredientMixer onClose={() => setShowMixer(false)} />}
    </motion.div>
  );
}
