import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useFocusMode } from '../hooks/useFocusMode.jsx';
import IngredientMixer from './IngredientMixer';

// Canciones de la playlist de lofi anime con progresiones musicales únicas para Web Audio
const PLAYLIST = [
  {
    id: 1,
    title: 'Kiss of Death (Lo-fi)',
    artist: 'Darling in the FranXX',
    duration: '3:45',
    liked: false,
    bpm: 72,
    chords: [
      [185.0, 220.0, 277.18, 329.63], // F#m7
      [146.83, 185.0, 220.0, 277.18], // Dmaj7
      [220.0, 277.18, 329.63, 415.3], // Amaj7
      [164.81, 207.65, 246.94, 329.63], // E
    ],
    melody: [554.37, 493.88, 440.0, 329.63, 440.0, 493.88, 554.37, 659.25],
  },
  {
    id: 2,
    title: 'Darling Theme (Lo-fi)',
    artist: 'Soundtrack',
    duration: '4:20',
    liked: false,
    bpm: 68,
    chords: [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
    ],
    melody: [523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 659.25, 587.33],
  },
  {
    id: 3,
    title: 'Strelizia (Lo-fi)',
    artist: 'Zero Two',
    duration: '3:55',
    liked: true,
    bpm: 75,
    chords: [
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [146.83, 185.0, 220.0, 246.94],  // D6
    ],
    melody: [493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0, 493.88],
  },
  {
    id: 4,
    title: 'Cherry Blossom (Lo-fi)',
    artist: 'Miku',
    duration: '3:12',
    liked: false,
    bpm: 70,
    chords: [
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [196.0, 246.94, 293.66, 349.23], // G7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
    ],
    melody: [440.0, 523.25, 587.33, 523.25, 493.88, 440.0, 392.0, 329.63],
  },
  {
    id: 5,
    title: 'FranXX Dreams (Lo-fi)',
    artist: 'Hiro',
    duration: '4:08',
    liked: false,
    bpm: 66,
    chords: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [155.56, 196.0, 233.08, 293.66], // Ebmaj7
      [174.61, 220.0, 261.63, 293.66], // F6
    ],
    melody: [587.33, 523.25, 466.16, 440.0, 392.0, 440.0, 466.16, 523.25],
  },
  {
    id: 6,
    title: 'Stardust (Lo-fi)',
    artist: 'Ichigo',
    duration: '3:33',
    liked: false,
    bpm: 74,
    chords: [
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
    ],
    melody: [659.25, 587.33, 523.25, 493.88, 440.0, 493.88, 523.25, 587.33],
  },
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
  const [volume, setVolume] = useState(0.35);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const audioCtxRef = useRef(null);
  const masterGainRef = useRef(null);
  const stepTimerRef = useRef(null);
  const stepIndexRef = useRef(0);
  const focusMode = useFocusMode();
  const navigate = useNavigate();

  // Actualizar volumen maestro en tiempo real
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        volume,
        audioCtxRef.current.currentTime,
        0.05
      );
    }
  }, [volume]);

  // Motor de audio Lo-Fi con Web Audio API
  useEffect(() => {
    if (!isPlaying) {
      if (stepTimerRef.current) {
        clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        audioCtxRef.current.suspend().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = volume;

      // Filtro cálido tipo Lo-Fi
      const lofiFilter = ctx.createBiquadFilter();
      lofiFilter.type = 'lowpass';
      lofiFilter.frequency.value = 1350;
      lofiFilter.Q.value = 0.7;

      lofiFilter.connect(master);
      master.connect(ctx.destination);

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
      masterGainRef.current._lofiFilter = lofiFilter;
    }

    const ctx = audioCtxRef.current;
    const filter = masterGainRef.current._lofiFilter;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const track = PLAYLIST[currentTrack] || PLAYLIST[0];
    const stepMs = Math.round((60 / track.bpm) * 500); // corcheas suaves

    const playNote = (freq, durationSec, gainAmount, type = 'triangle', startOffset = 0) => {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gainAmount, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(env);
      env.connect(filter);

      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    };

    const playSoftKick = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      env.gain.setValueAtTime(0.28, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(env);
      env.connect(masterGainRef.current);
      osc.start(now);
      osc.stop(now + 0.2);
    };

    const playSoftStep = () => {
      const step = stepIndexRef.current;
      const chordIdx = Math.floor(step / 4) % track.chords.length;

      // Acorde cálido al inicio de cada compás (cada 4 pasos)
      if (step % 4 === 0) {
        const chord = track.chords[chordIdx];
        chord.forEach((freq, idx) => {
          playNote(freq, (stepMs * 4) / 1000, 0.075, 'sine', idx * 0.025);
        });
      }

      // Bombo suave Lo-Fi en tiempos 0 y 2
      if (step % 2 === 0) {
        playSoftKick();
      }

      // Nota melódica suave
      const melodyFreq = track.melody[step % track.melody.length];
      if (step % 2 === 0 || step % 4 === 3) {
        playNote(melodyFreq, (stepMs * 1.6) / 1000, 0.085, 'triangle');
      }

      stepIndexRef.current = (step + 1) % (track.chords.length * 4);
    };

    stepIndexRef.current = 0;
    playSoftStep();
    stepTimerRef.current = setInterval(playSoftStep, stepMs);

    return () => {
      if (stepTimerRef.current) {
        clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
    };
  }, [isPlaying, currentTrack]);

  // Limpiar AudioContext al desmontar
  useEffect(() => {
    return () => {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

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

            <div className="hidden sm:flex items-center gap-1.5 ml-1" title="Volumen">
              <span className="text-xs text-gray-400">{volume === 0 ? '🔇' : '🔊'}</span>
              <input
                type="range"
                min="0"
                max="0.8"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="!w-16 !m-0 !p-0 accent-[#F472B6] cursor-pointer"
              />
            </div>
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
