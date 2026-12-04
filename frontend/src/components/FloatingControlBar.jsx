import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFocusMode } from '../hooks/useFocusMode.jsx';
import IngredientMixer from './IngredientMixer';

// Canciones de la playlist de lofi anime (las mismas del reproductor Spotify)
const PLAYLIST = [
  { id: 1, title: 'Kiss of Death (Lo-fi)', artist: 'Darling in the FranXX', duration: '3:45', liked: false },
  { id: 2, title: 'Darling Theme (Lo-fi)', artist: 'Soundtrack', duration: '4:20', liked: false },
  { id: 3, title: 'Strelizia (Lo-fi)', artist: 'Zero Two', duration: '3:55', liked: true },
  { id: 4, title: 'Cherry Blossom (Lo-fi)', artist: 'Miku', duration: '3:12', liked: false },
  { id: 5, title: 'FranXX Dreams (Lo-fi)', artist: 'Hiro', duration: '4:08', liked: false },
  { id: 6, title: 'Stardust (Lo-fi)', artist: 'Ichigo', duration: '3:33', liked: false },
];

// Iconos estilizados para los botones de acceso rápido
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

/**
 * FloatingControlBar - Barra de control flotante de vidrio
 *
 * Características:
 * - Barra de vidrio con bordes redondeados adherida al fondo de la pantalla
 * - Mini-reproductor con vinilo giratorio de Zero Two en el centro
 * - Botones de acceso rápido a los lados (lista de la compra, clima, modo concentración)
 * - Borde superior con degradado animado mint/lilac/rosa
 * - Al hacer clic en el vinilo, se expande para mostrar la playlist
 * - Doble clic en "Miha" abre el minijuego de combinar ingredientes
 */
export default function FloatingControlBar() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [likedTracks, setLikedTracks] = useState(new Set([3]));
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

  const togglePlay = () => setIsPlaying(!isPlaying);

  const nextTrack = () => {
    setCurrentTrack((prev) => (prev + 1) % PLAYLIST.length);
    setIsPlaying(true);
  };

  const toggleLike = () => {
    const trackId = PLAYLIST[currentTrack].id;
    setLikedTracks((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(trackId)) newSet.delete(trackId);
      else newSet.add(trackId);
      return newSet;
    });
  };

  const togglePlaylist = () => setShowPlaylist(!showPlaylist);

  const goToShoppingList = () => navigate('/cocina');
  const goToWeather = () => navigate('/diario');

  const toggleFocusMode = () => focusMode.toggleFocusMode();

  return (
    <motion.div
      className={`fixed bottom-0 left-0 right-0 z-40 flex justify-center pb-4 ${
        isVisible || showMixer ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      initial={{ y: 100, opacity: 0 }}
      animate={{
        y: isVisible || showMixer ? 0 : 140,
        opacity: isVisible || showMixer ? 1 : 0,
      }}
      exit={{ y: 100, opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
    >
      <motion.div
        className="relative flex items-center gap-4 px-6 py-3 bg-gradient-to-r from-[#0F0A1A]/80 to-[#1a0a2e]/80 backdrop-blur-md border border-mint/20 rounded-3xl shadow-[0_0_30px_rgba(0,0,0,0.4)]"
        layout
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        {/* Borde superior con degradado animado mint/lilac/rosa */}
        <div className="absolute -top-0.5 left-0 right-0 h-0.5 rounded-full overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa animate-aurora-rotate" />
          <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa blur-sm opacity-50 animate-aurora-rotate-reverse" />
        </div>

        {/* Botón de acceso rápido: Lista de la compra */}
        <QuickAccessButton icon="🛒" label="Compra" onClick={goToShoppingList} />

        {/* Botón de acceso rápido: Clima */}
        <QuickAccessButton icon="🌤️" label="Clima" onClick={goToWeather} />

        {/* Texto "Miha" con doble clic para abrir minijuego */}
        <motion.div
          className="cursor-pointer select-none"
          onDoubleClick={() => setShowMixer(true)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          title="Doble clic para abrir minijuego de ingredientes"
        >
          <span className="text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-mint to-rosa">
            Miha
          </span>
        </motion.div>

        {/* Mini-reproductor con vinilo giratorio */}
        <div className="flex flex-col items-center">
          <motion.div
            className={`relative w-20 h-20 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-4 border-mint/30 flex items-center justify-center cursor-pointer shadow-[0_0_15px_rgba(127,239,189,0.3)] ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
            style={{ animationDuration: '12s', animationPlayState: isPlaying ? 'running' : 'paused' }}
            onClick={togglePlaylist}
            layout
          >
            {/* Silueta de Zero Two en el vinilo */}
            <div className="absolute inset-2 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-lilac/20 flex items-center justify-center">
              {/* Cuernos de Zero Two */}
              <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 flex gap-1">
                <div className="w-1.5 h-4 bg-rosa rounded-full -rotate-15"></div>
                <div className="w-1.5 h-4 bg-rosa rounded-full rotate-15"></div>
              </div>
              {/* Cara simplificada */}
              <div className="w-8 h-8 bg-gradient-to-br from-pink-300 to-pink-400 rounded-full flex items-center justify-center">
                <div className="absolute top-1.5 left-1.5 w-2 h-2 bg-black rounded-full"></div>
                <div className="absolute top-1.5 right-1.5 w-2 h-2 bg-black rounded-full"></div>
                <div className="absolute bottom-1.5 left-1/2 transform -translate-x-1/2 w-3 border-b border-black rounded-b-full"></div>
              </div>
            </div>

            {/* Centro del vinilo */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-3 h-3 bg-rosa rounded-full border-2 border-white shadow-[0_0_5px_rgba(244,114,182,0.5)]" />
            </div>
          </motion.div>

          {/* Controles del reproductor */}
          <div className="flex items-center gap-3 mt-2">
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
              onClick={toggleLike}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-sm transition-all card-hover ${
                likedTracks.has(PLAYLIST[currentTrack].id)
                  ? 'bg-gradient-to-br from-rosa to-pink-400 text-white shadow-[0_0_10px_rgba(244,114,182,0.5)]'
                  : 'bg-[#1a1a2e]/50 border border-lilac/30 text-gray-400 hover:text-rosa'
              }`}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Guardar canción"
            >
              ♥
            </motion.button>
          </div>

          {/* Nombre de la canción actual */}
          <div className="mt-1 text-center">
            <p className="text-xs font-medium text-gray-300 truncate max-w-32">
              {PLAYLIST[currentTrack].title}
            </p>
            <p className="text-xs text-gray-500">
              {PLAYLIST[currentTrack].artist}
            </p>
          </div>
        </div>

        {/* Botón de acceso rápido: Modo concentración */}
        <QuickAccessButton
          icon={focusMode.isActive ? '🎯' : '🌙'}
          label={focusMode.isActive ? 'Focus' : 'Enfoque'}
          onClick={toggleFocusMode}
          active={focusMode.isActive}
        />

        {/* Botón de acceso rápido: Bienestar */}
        <QuickAccessButton
          icon="🌿"
          label="Bienestar"
          onClick={() => navigate('/dashboard')}
        />

        {/* Botón de acceso rápido: Klaxo-coins */}
        <QuickAccessButton
          icon="💰"
          label="Klaxo"
          onClick={() => navigate('/dashboard')}
        />

        {/* Botón de acceso rápido: Lista de la compra (segundo lado) */}
        <QuickAccessButton icon="🛍️" label="Lista" onClick={goToShoppingList} />
      </motion.div>

      {/* Playlist expandida - scroll horizontal */}
      <AnimatePresence>
        {showPlaylist && (
          <motion.div
            className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.3 }}
          >
            <div className="bg-gradient-to-br from-[#1a1a2e]/90 to-[#2a1a3e]/90 backdrop-blur-md border border-mint/30 rounded-2xl p-4 shadow-[0_0_30px_rgba(0,0,0,0.5)] max-w-md">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-bold text-rosa">Playlist Miha</h3>
                <button
                  onClick={togglePlaylist}
                  className="text-gray-400 hover:text-mint text-xs"
                >
                  ✕
                </button>
              </div>

              {/* Scroll horizontal de pistas */}
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-lilac/30 scrollbar-track-transparent">
                {PLAYLIST.map((track, index) => (
                  <motion.div
                    key={track.id}
                    className={`flex-shrink-0 w-32 bg-gradient-to-br from-[#0F0A1A]/50 to-[#1a0a2e]/50 border rounded-xl p-3 cursor-pointer transition-all card-hover ${
                      index === currentTrack
                        ? 'border-mint shadow-[0_0_10px_rgba(127,239,189,0.3)]'
                        : 'border-lilac/20 hover:border-lilac/50'
                    }`}
                    onClick={() => {
                      setCurrentTrack(index);
                      setIsPlaying(true);
                    }}
                    whileHover={{ scale: 1.05 }}
                  >
                    <div className="w-24 h-24 mx-auto mb-2 rounded-full bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint/20 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0F0A1A] to-[#1a0a2e] border-2 border-lilac/20 flex items-center justify-center">
                        <div className="w-3 h-3 bg-rosa rounded-full" />
                      </div>
                    </div>
                    <p className="text-xs font-medium text-gray-200 truncate text-center">
                      {track.title}
                    </p>
                    <p className="text-xs text-gray-500 text-center">
                      {track.artist}
                    </p>
                    <div className="flex justify-center mt-1">
                      <span className={`text-xs ${
                        likedTracks.has(track.id) ? 'text-rosa' : 'text-gray-600'
                      }`}>
                        ♥
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay para cerrar la playlist al hacer clic fuera */}
      {showPlaylist && (
        <div
          className="fixed inset-0 z-40"
          onClick={togglePlaylist}
        />
      )}

      {/* Minijuego de combinar ingredientes (doble clic en "Miha") */}
      {showMixer && <IngredientMixer onClose={() => setShowMixer(false)} />}
    </motion.div>
  );
}
