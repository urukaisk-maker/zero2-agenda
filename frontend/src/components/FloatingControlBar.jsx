import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFocusMode } from '../hooks/useFocusMode.jsx';
import { useMusic } from '../contexts/MusicContext';
import IngredientMixer from './IngredientMixer';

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
  >
    <span className="text-2xl mb-1">{icon}</span>
    <span className="text-xs font-medium opacity-80">{label}</span>
  </motion.button>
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

  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showMixer, setShowMixer] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const focusMode = useFocusMode();
  const navigate = useNavigate();

  // Ocultar la barra flotante al hacer scroll hacia abajo y mostrarla al subir o volver arriba
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;

      if (currentScrollY <= 40) {
        setIsVisible(true);
      } else if (currentScrollY > lastScrollY.current + 6) {
        setIsVisible(false);
        setShowPlaylist(false);
      } else if (currentScrollY < lastScrollY.current - 6) {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const activeTrack = currentTrack || tracks[0];
  const togglePlaylist = () => setShowPlaylist(!showPlaylist);
  const goToShoppingList = () => navigate('/cocina');
  const goToWeather = () => navigate('/diario');
  const goToMusic = () => {
    setShowPlaylist(false);
    navigate('/musica');
  };
  const toggleFocusMode = () => focusMode.toggleFocusMode();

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
        className={`relative flex items-center gap-4 px-6 py-3 bg-gradient-to-r from-[#0F0A1A]/80 to-[#1a0a2e]/80 backdrop-blur-md border border-mint/20 rounded-3xl shadow-[0_0_30px_rgba(0,0,0,0.4)] ${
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

        <QuickAccessButton icon="🛒" label="Compra" onClick={goToShoppingList} />
        <QuickAccessButton icon="🌤️" label="Clima" onClick={goToWeather} />

        {/* Texto "Miha" con doble clic para abrir minijuego */}
        <motion.div
          className="cursor-pointer select-none hidden sm:block"
          onDoubleClick={() => setShowMixer(true)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          title="Doble clic para abrir minijuego de ingredientes"
        >
          <span className="text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-mint to-rosa">
            Miha
          </span>
        </motion.div>

        {/* Mini-reproductor conectado al MusicContext real */}
        <div className="flex flex-col items-center">
          <motion.div
            className={`relative w-16 h-16 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-4 border-mint/30 flex items-center justify-center cursor-pointer shadow-[0_0_15px_rgba(127,239,189,0.3)] overflow-hidden ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            style={{ animationDuration: '12s', animationPlayState: isPlaying ? 'running' : 'paused' }}
            onClick={togglePlaylist}
            title="Ver biblioteca rápida"
            layout
          >
            {activeTrack?.cover ? (
              <img
                src={activeTrack.cover}
                alt={activeTrack.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-8 h-8 bg-gradient-to-br from-pink-300 to-pink-400 rounded-full flex items-center justify-center relative">
                <div className="w-2 h-2 bg-rosa rounded-full border border-white" />
              </div>
            )}
          </motion.div>

          {/* Controles reales */}
          <div className="flex items-center gap-2 mt-2">
            <motion.button
              onClick={togglePlay}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-mint to-lilac flex items-center justify-center text-[#0F0A1A] font-bold text-sm transition-all card-hover"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
            >
              {isPlaying ? '⏸' : '▶'}
            </motion.button>

            <motion.button
              onClick={nextTrack}
              className="w-7 h-7 rounded-full bg-[#1a1a2e]/50 border border-lilac/30 flex items-center justify-center text-gray-300 hover:text-mint hover:bg-[#2a1a3e]/50 transition-all card-hover"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Siguiente"
            >
              ⏭
            </motion.button>

            <motion.button
              onClick={() => activeTrack && toggleFavorite(activeTrack.id)}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-sm transition-all card-hover ${
                activeTrack && favorites.has(activeTrack.id)
                  ? 'bg-gradient-to-br from-rosa to-pink-400 text-white shadow-[0_0_10px_rgba(244,114,182,0.5)]'
                  : 'bg-[#1a1a2e]/50 border border-lilac/30 text-gray-400 hover:text-rosa'
              }`}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Guardar canción"
            >
              ♥
            </motion.button>

            <div className="hidden md:flex items-center gap-1.5 ml-1" title="Volumen">
              <span className="text-xs text-gray-400">{volume === 0 ? '🔇' : '🔊'}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="!w-16 !m-0 !p-0 accent-[#F472B6] cursor-pointer"
              />
            </div>
          </div>

          <div className="mt-1 text-center cursor-pointer" onClick={goToMusic} title="Abrir Estudio Musical">
            <p className="text-xs font-medium text-gray-300 truncate max-w-36 hover:text-mint">
              {activeTrack?.title || 'Abrir Música'}
            </p>
            <p className="text-[11px] text-gray-500 truncate max-w-36">
              {activeTrack?.artist || 'Sube tus canciones'}
            </p>
          </div>
        </div>

        <QuickAccessButton
          icon={focusMode.isActive ? '🎯' : '🌙'}
          label={focusMode.isActive ? 'Focus' : 'Enfoque'}
          onClick={toggleFocusMode}
          active={focusMode.isActive}
        />

        <QuickAccessButton icon="🎵" label="Música" onClick={goToMusic} />
        <QuickAccessButton icon="✂️" label="Salón" onClick={() => navigate('/peluqueria')} />
        <QuickAccessButton icon="🛍️" label="Lista" onClick={goToShoppingList} />
      </motion.div>

      {/* Playlist expandida */}
      <AnimatePresence>
        {showPlaylist && (
          <motion.div
            className="fixed bottom-28 left-1/2 transform -translate-x-1/2 z-50 w-[92vw] max-w-md"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.3 }}
          >
            <div className="bg-gradient-to-br from-[#1a1a2e]/95 to-[#2a1a3e]/95 backdrop-blur-md border border-mint/30 rounded-2xl p-4 shadow-[0_0_30px_rgba(0,0,0,0.5)]">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-bold text-rosa">Biblioteca Rápida ({tracks.length})</h3>
                <div className="flex items-center gap-3">
                  <button
                    onClick={goToMusic}
                    className="text-xs px-2.5 py-1 rounded-lg bg-mint/20 text-mint font-semibold hover:bg-mint/30"
                  >
                    + Subir canciones
                  </button>
                  <button onClick={togglePlaylist} className="text-gray-400 hover:text-mint text-xs">
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2">
                {tracks.map((track) => (
                  <motion.div
                    key={track.id}
                    className={`flex-shrink-0 w-32 bg-gradient-to-br from-[#0F0A1A]/70 to-[#1a0a2e]/70 border rounded-xl p-3 cursor-pointer transition-all card-hover ${
                      activeTrack?.id === track.id
                        ? 'border-mint shadow-[0_0_10px_rgba(127,239,189,0.3)]'
                        : 'border-lilac/20 hover:border-lilac/50'
                    }`}
                    onClick={() => playTrack(track)}
                    whileHover={{ scale: 1.05 }}
                  >
                    <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/20 flex items-center justify-center overflow-hidden">
                      {track.cover ? (
                        <img src={track.cover} alt={track.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl">{track.source === 'local' ? '🎵' : '📻'}</span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-gray-200 truncate text-center">
                      {track.title}
                    </p>
                    <p className="text-[11px] text-gray-500 text-center truncate">
                      {track.artist}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showPlaylist && <div className="fixed inset-0 z-20" onClick={togglePlaylist} />}
      {showMixer && <IngredientMixer onClose={() => setShowMixer(false)} />}
    </motion.div>
  );
}
