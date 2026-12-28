import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useMusic, EQ_PRESETS } from '../contexts/MusicContext';
import MihaPet, { useMiha } from '../components/MihaPet';
import logger from '../lib/logger';

const TAG_OPTIONS = ['Salón ✂️', 'Relax 🌸', 'Energía ⚡', 'Favoritas 💖'];
const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
const RADIO_GENRES = [
  { label: 'Lo-Fi', tag: 'lofi' },
  { label: 'Pop', tag: 'pop' },
  { label: 'Anime', tag: 'anime' },
  { label: 'K-Pop', tag: 'kpop' },
  { label: 'Chillout', tag: 'chillout' },
  { label: 'R&B', tag: 'rnb' },
  { label: 'Español', tag: 'spanish' },
  { label: 'Dance / Salón', tag: 'dance' },
];

function formatDuration(sec) {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseEmbedUrl(rawUrl) {
  const url = rawUrl.trim();
  if (!url) return null;

  // Spotify
  const spotifyMatch = url.match(/open\.spotify\.com\/(track|album|playlist|artist)\/([a-zA-Z0-9]+)/);
  if (spotifyMatch) {
    return {
      type: 'spotify',
      src: `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}?utm_source=generator&theme=0`,
    };
  }

  // YouTube
  const ytWatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  const ytShort = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  const ytList = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (ytWatch) {
    return {
      type: 'youtube',
      src: `https://www.youtube.com/embed/${ytWatch[1]}?autoplay=1`,
    };
  }
  if (ytShort) {
    return {
      type: 'youtube',
      src: `https://www.youtube.com/embed/${ytShort[1]}?autoplay=1`,
    };
  }
  if (ytList) {
    return {
      type: 'youtube',
      src: `https://www.youtube.com/embed/videoseries?list=${ytList[1]}`,
    };
  }

  return null;
}

export default function Musica() {
  const {
    tracks,
    favorites,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    eqBands,
    eqPreset,
    analyserNode,
    audioError,
    setVolume,
    setShuffle,
    setRepeat,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    addLocalFiles,
    addExternalTrack,
    removeTrack,
    updateTrackTag,
    toggleFavorite,
    setEqBand,
    applyEqPreset,
  } = useMusic();

  const miha = useMiha();
  const [activeTab, setActiveTab] = useState('library'); // 'library' | 'discover' | 'embed'
  const [uploadTag, setUploadTag] = useState('Salón ✂️');
  const [isDragging, setIsDragging] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [showEq, setShowEq] = useState(false);

  // Añadir URL directa
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  // Descubrir: iTunes & Radio Browser
  const [itunesQuery, setItunesQuery] = useState('Kiss of Death Mika Nakashima');
  const [itunesResults, setItunesResults] = useState([]);
  const [loadingItunes, setLoadingItunes] = useState(false);
  const [radioGenre, setRadioGenre] = useState('lofi');
  const [radioStations, setRadioStations] = useState([]);
  const [loadingRadio, setLoadingRadio] = useState(false);

  // Embed Spotify / YouTube
  const [embedInput, setEmbedInput] = useState('https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS');
  const [activeEmbed, setActiveEmbed] = useState(() =>
    parseEmbedUrl('https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS')
  );
  const [embedError, setEmbedError] = useState('');

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const canvasRef = useRef(null);

  // Visualizador de espectro en tiempo real
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    const dataArray = analyserNode ? new Uint8Array(analyserNode.frequencyBinCount) : null;
    let phase = 0;

    const draw = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const bars = 28;
      const gap = 4;
      const barWidth = (width - gap * (bars - 1)) / bars;

      if (analyserNode && dataArray && isPlaying && currentTrack?.isLocalBlob) {
        analyserNode.getByteFrequencyData(dataArray);
      }

      for (let i = 0; i < bars; i++) {
        let ratio = 0.08;
        if (isPlaying) {
          if (analyserNode && dataArray && currentTrack?.isLocalBlob) {
            const val = dataArray[i % dataArray.length] || 0;
            ratio = Math.max(0.1, val / 255);
          } else {
            ratio = 0.25 + 0.55 * Math.abs(Math.sin(phase + i * 0.45) * Math.cos(phase * 0.7 + i * 0.2));
          }
        }
        const barH = Math.max(4, ratio * height);
        const grad = ctx.createLinearGradient(0, height - barH, 0, height);
        grad.addColorStop(0, '#7FEFBD');
        grad.addColorStop(0.5, '#C084FC');
        grad.addColorStop(1, '#F472B6');
        ctx.fillStyle = grad;
        const x = i * (barWidth + gap);
        const y = height - barH;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 4);
        ctx.fill();
      }

      phase += 0.08;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyserNode, isPlaying, currentTrack]);

  // Cargar emisoras al abrir Descubrir
  useEffect(() => {
    if (activeTab === 'discover' && radioStations.length === 0) {
      fetchRadioStations('lofi');
      searchItunes('Rosalía');
    }
  }, [activeTab]);

  const handleFilesSelected = async (files) => {
    const added = await addLocalFiles(files, uploadTag);
    if (added.length > 0) {
      miha.setHappy(`¡${added.length} canción(es) guardada(s) en tu biblioteca! 🎶💖`);
    } else {
      miha.setConcerned('Elige archivos MP3, WAV, OGG, M4A o FLAC.');
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFilesSelected(e.dataTransfer.files);
  };

  const handleAddCustomUrl = (e) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    const track = addExternalTrack({
      title: customTitle.trim() || 'Pista personalizada',
      artist: customArtist.trim() || 'URL directa',
      url: customUrl.trim(),
      source: 'url',
      tag: uploadTag,
    });
    playTrack(track);
    setCustomTitle('');
    setCustomArtist('');
    setCustomUrl('');
    miha.setHappy('¡Pista añadida y sonando! 🎧');
  };

  // iTunes Search API (gratuita, sin API key)
  const searchItunes = async (customTerm) => {
    const q = (customTerm ?? itunesQuery).trim();
    if (!q) return;
    if (customTerm !== undefined) setItunesQuery(customTerm);
    setLoadingItunes(true);
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&limit=12`
      );
      const data = await res.json();
      setItunesResults((data.results || []).filter((r) => r.previewUrl));
    } catch (err) {
      logger.error('Error buscando en iTunes:', err);
    } finally {
      setLoadingItunes(false);
    }
  };

  // Radio Browser API (gratuita, sin API key)
  const fetchRadioStations = async (tag) => {
    setRadioGenre(tag);
    setLoadingRadio(true);
    try {
      const res = await fetch(
        `https://de1.api.radio-browser.info/json/stations/search?tag=${encodeURIComponent(tag)}&limit=12&order=votes&reverse=true&hidebroken=true`
      );
      const data = await res.json();
      setRadioStations((data || []).filter((s) => s.url_resolved));
    } catch (err) {
      logger.error('Error cargando radios:', err);
    } finally {
      setLoadingRadio(false);
    }
  };

  const handleLoadEmbed = (e) => {
    e.preventDefault();
    const parsed = parseEmbedUrl(embedInput);
    if (!parsed) {
      setEmbedError('Pega un enlace válido de Spotify (canción/álbum/playlist) o YouTube.');
      return;
    }
    setEmbedError('');
    setActiveEmbed(parsed);
  };

  const filteredTracks = tracks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      (t.artist || '').toLowerCase().includes(searchFilter.toLowerCase());
    if (!matchesSearch) return false;
    if (tagFilter === 'all') return true;
    if (tagFilter === 'favorites') return favorites.has(t.id);
    if (tagFilter === 'local') return t.source === 'local';
    return t.tag === tagFilter;
  });

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all'));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 pb-28">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-6 bg-gradient-to-r from-[#1a1a2e]/85 via-[#2a1a3e]/85 to-[#1a1a2e]/85 border border-mint/30 rounded-2xl p-6">
        <div className="text-center md:text-left">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-mint/20 text-mint border border-mint/40 mb-2">
            🎧 Estudio Musical · Miha Casimiro Marín
          </span>
          <h1 className="text-3xl md:text-4xl font-bold title-miha">
            Música & Cabina de Miha
          </h1>
          <p className="text-gray-300 text-sm mt-1">
            Sube tus propias canciones (se guardan en tu navegador), escucha emisoras en vivo o conecta Spotify/YouTube.
          </p>
        </div>
        <div className="shrink-0">
          <MihaPet mood={miha.mood} showMessage={true} customMessage={miha.message} />
        </div>
      </div>

      {/* REPRODUCTOR PRINCIPAL + VISUALIZADOR + ECUALIZADOR */}
      <div className="bg-gradient-to-br from-[#1a1a2e]/90 via-[#2a1a3e]/85 to-[#0F0A1A]/90 border-2 border-rosa/40 rounded-3xl p-6 mb-6 shadow-[0_0_30px_rgba(244,114,182,0.2)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Vinilo / Portada */}
          <div className="lg:col-span-3 flex flex-col items-center">
            <div
              className={`w-36 h-36 rounded-full border-4 border-mint/50 shadow-[0_0_25px_rgba(127,239,189,0.3)] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0F0A1A] to-[#2a1a3e] ${
                isPlaying ? 'animate-spin-slow' : ''
              }`}
              style={{ animationDuration: '10s', animationPlayState: isPlaying ? 'running' : 'paused' }}
            >
              {currentTrack?.cover ? (
                <img
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center">
                  <div className="text-4xl">🎵</div>
                  <div className="w-4 h-4 rounded-full bg-rosa mx-auto mt-1 border-2 border-white"></div>
                </div>
              )}
            </div>
          </div>

          {/* Info, Visualizador y Controles */}
          <div className="lg:col-span-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-rosa/20 text-rosa border border-rosa/30">
                    {currentTrack?.source === 'local'
                      ? '📁 Tu archivo'
                      : currentTrack?.isStream
                      ? '🔴 Radio en vivo'
                      : '🎵 Pista'}
                  </span>
                  {currentTrack?.tag && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-mint/15 text-mint">
                      {currentTrack.tag}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-bold text-white mt-1">
                  {currentTrack?.title || 'Elige una canción abajo'}
                </h2>
                <p className="text-sm text-lilac">{currentTrack?.artist || 'Biblioteca Miha'}</p>
              </div>

              <div className="flex items-center gap-2">
                {currentTrack && !currentTrack.isRadio && (
                  <button
                    onClick={() => toggleFavorite(currentTrack.id)}
                    className={`px-3 py-2 rounded-xl border text-sm transition-all ${
                      favorites.has(currentTrack.id)
                        ? 'bg-rosa/20 border-rosa text-rosa'
                        : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                    }`}
                  >
                    {favorites.has(currentTrack.id) ? '♥ Favorita' : '♡ Favorita'}
                  </button>
                )}
                <button
                  onClick={() => setShowEq(!showEq)}
                  className={`px-3 py-2 rounded-xl border text-sm transition-all ${
                    showEq
                      ? 'bg-mint/20 border-mint text-mint'
                      : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                  }`}
                >
                  🎛️ Ecualizador
                </button>
              </div>
            </div>

            {/* Visualizador */}
            <canvas
              ref={canvasRef}
              width={640}
              height={56}
              className="w-full h-14 rounded-xl bg-[#0F0A1A]/70 border border-white/10"
            />

            {/* Barra de progreso */}
            <div className="flex items-center gap-3 text-xs text-gray-300">
              <span className="w-10 text-right">{formatDuration(currentTime)}</span>
              {currentTrack?.isStream ? (
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className={`h-full w-full bg-gradient-to-r from-mint via-lilac to-rosa ${isPlaying ? 'animate-pulse' : 'opacity-40'}`} />
                </div>
              ) : (
                <input
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.5"
                  value={currentTime}
                  onChange={(e) => seekTo(parseFloat(e.target.value))}
                  className="!m-0 !p-0 flex-1 accent-[#F472B6] cursor-pointer"
                />
              )}
              <span className="w-12">
                {currentTrack?.isStream ? 'EN VIVO' : formatDuration(duration)}
              </span>
            </div>

            {/* Botones de reproducción y volumen */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShuffle(!shuffle)}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${
                    shuffle
                      ? 'border-mint bg-mint/20 text-mint'
                      : 'border-white/10 bg-[#0F0A1A]/60 text-gray-400 hover:text-white'
                  }`}
                  title="Aleatorio"
                >
                  🔀
                </button>
                <button
                  onClick={prevTrack}
                  className="w-10 h-10 rounded-xl border border-lilac/30 bg-[#0F0A1A]/60 text-white hover:border-mint flex items-center justify-center"
                  title="Anterior"
                >
                  ⏮
                </button>
                <button
                  onClick={togglePlay}
                  className="w-14 h-14 rounded-full bg-gradient-to-r from-mint via-lilac to-rosa text-[#0F0A1A] font-bold text-xl flex items-center justify-center shadow-[0_0_20px_rgba(244,114,182,0.5)] hover:scale-105 transition-all"
                  title={isPlaying ? 'Pausar' : 'Reproducir'}
                >
                  {isPlaying ? '⏸' : '▶'}
                </button>
                <button
                  onClick={nextTrack}
                  className="w-10 h-10 rounded-xl border border-lilac/30 bg-[#0F0A1A]/60 text-white hover:border-mint flex items-center justify-center"
                  title="Siguiente"
                >
                  ⏭
                </button>
                <button
                  onClick={cycleRepeat}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${
                    repeat !== 'off'
                      ? 'border-rosa bg-rosa/20 text-rosa'
                      : 'border-white/10 bg-[#0F0A1A]/60 text-gray-400 hover:text-white'
                  }`}
                  title={`Repetir: ${repeat}`}
                >
                  {repeat === 'one' ? '🔂' : '🔁'}
                </button>
              </div>

              <div className="flex items-center gap-2 bg-[#0F0A1A]/60 px-3 py-2 rounded-xl border border-white/10">
                <span className="text-sm">{volume === 0 ? '🔇' : '🔊'}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="!w-28 !m-0 !p-0 accent-[#7FEFBD] cursor-pointer"
                />
                <span className="text-xs text-gray-300 w-9 text-right">
                  {Math.round(volume * 100)}%
                </span>
              </div>
            </div>

            {audioError && (
              <div className="text-xs text-amber-300 bg-amber-500/15 border border-amber-400/30 px-3 py-2 rounded-xl">
                {audioError}
              </div>
            )}
          </div>
        </div>

        {/* Panel de Ecualizador Gráfico */}
        {showEq && (
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-mint">
                  🎛️ Ecualizador de 5 Bandas ({eqPreset})
                </h3>
                <p className="text-xs text-gray-400">
                  Activo sobre tus archivos locales MP3/WAV/OGG/FLAC.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.keys(EQ_PRESETS).map((name) => (
                  <button
                    key={name}
                    onClick={() => applyEqPreset(name)}
                    className={`px-3 py-1 rounded-full text-xs border transition-all ${
                      eqPreset === name
                        ? 'bg-mint/20 border-mint text-mint'
                        : 'bg-[#0F0A1A]/70 border-white/10 text-gray-300'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-5 gap-3">
              {EQ_LABELS.map((label, idx) => (
                <div
                  key={label}
                  className="bg-[#0F0A1A]/70 border border-white/10 rounded-xl p-3 text-center"
                >
                  <div className="text-xs text-rosa font-bold mb-2">
                    {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]} dB
                  </div>
                  <input
                    type="range"
                    min="-10"
                    max="10"
                    step="1"
                    value={eqBands[idx]}
                    onChange={(e) => setEqBand(idx, Number(e.target.value))}
                    className="!m-0 !p-0 accent-[#C084FC] cursor-pointer"
                  />
                  <div className="text-xs text-gray-400 mt-2">{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* PESTAÑAS */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={() => setActiveTab('library')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'library'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          📂 Mis Canciones Propias ({tracks.length})
        </button>
        <button
          onClick={() => setActiveTab('discover')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'discover'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          🌍 Buscar Música & Radios Gratis
        </button>
        <button
          onClick={() => setActiveTab('embed')}
          className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
            activeTab === 'embed'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] shadow-[0_0_15px_rgba(244,114,182,0.4)]'
              : 'bg-[#1a1a2e]/80 text-gray-300 border border-lilac/30'
          }`}
        >
          📺 Spotify / YouTube
        </button>
      </div>

      {/* TAB 1: MI BIBLIOTECA */}
      {activeTab === 'library' && (
        <div className="space-y-6">
          {/* Zona Drag & Drop para canciones propias */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
              isDragging
                ? 'border-mint bg-mint/15 scale-[1.01]'
                : 'border-lilac/40 bg-[#1a1a2e]/70 hover:border-rosa/60'
            }`}
          >
            <div className="text-4xl mb-2">🎶</div>
            <h3 className="text-xl font-bold text-white mb-1">
              Añade tus propias canciones (MP3, WAV, OGG, FLAC, M4A)
            </h3>
            <p className="text-xs text-gray-300 mb-4">
              Arrastra tus archivos aquí o selecciónalos desde tu ordenador. Se guardan localmente en tu navegador (IndexedDB) para que no se pierdan al recargar.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
              <span className="text-xs text-gray-300">Etiqueta al subir:</span>
              {TAG_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setUploadTag(tag)}
                  className={`px-3 py-1 rounded-full text-xs border transition-all ${
                    uploadTag === tag
                      ? 'bg-rosa/25 border-rosa text-white'
                      : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <input
                ref={folderInputRef}
                type="file"
                accept="audio/*"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm"
              >
                📁 Elegir Canciones
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="px-5 py-2.5 rounded-xl bg-[#0F0A1A] border border-mint/40 text-mint font-semibold text-sm hover:bg-mint/10"
              >
                🗂️ Importar Carpeta Entera
              </button>
            </div>
          </div>

          {/* Añadir URL directa */}
          <form
            onSubmit={handleAddCustomUrl}
            className="bg-[#1a1a2e]/75 border border-white/10 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input
              type="text"
              placeholder="Título de la canción / radio"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="!mb-0"
            />
            <input
              type="text"
              placeholder="Artista"
              value={customArtist}
              onChange={(e) => setCustomArtist(e.target.value)}
              className="!mb-0"
            />
            <input
              type="url"
              placeholder="URL directa (.mp3, .ogg, stream) *"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              required
              className="!mb-0"
            />
            <button
              type="submit"
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-lilac to-rosa text-[#0F0A1A] font-bold text-sm"
            >
              + Añadir URL
            </button>
          </form>

          {/* Filtros y lista de pistas */}
          <div className="bg-[#1a1a2e]/80 border border-lilac/30 rounded-2xl p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'favorites', label: '♥ Favoritas' },
                  { id: 'local', label: '📁 Mis Archivos' },
                  ...TAG_OPTIONS.map((t) => ({ id: t, label: t })),
                ].map((pill) => (
                  <button
                    key={pill.id}
                    onClick={() => setTagFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                      tagFilter === pill.id
                        ? 'bg-mint/20 border-mint text-mint'
                        : 'bg-[#0F0A1A]/60 border-white/10 text-gray-300'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Buscar en tu biblioteca..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="!mb-0 md:w-64"
              />
            </div>

            {filteredTracks.length === 0 ? (
              <p className="text-center text-gray-400 text-sm py-8">
                No hay canciones en este filtro. ¡Sube tus canciones arriba o explora en "Buscar Música"!
              </p>
            ) : (
              <div className="space-y-2">
                {filteredTracks.map((track) => {
                  const active = currentTrack?.id === track.id;
                  return (
                    <motion.div
                      key={track.id}
                      whileHover={{ x: 3 }}
                      className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border transition-all ${
                        active
                          ? 'bg-gradient-to-r from-mint/15 via-lilac/15 to-rosa/15 border-mint/60'
                          : 'bg-[#0F0A1A]/60 border-white/10 hover:border-lilac/40'
                      }`}
                    >
                      <button
                        onClick={() => (active ? togglePlay() : playTrack(track))}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      >
                        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-mint/30 to-rosa/30 flex items-center justify-center text-lg shrink-0">
                          {active && isPlaying ? '⏸' : '▶'}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-white text-sm truncate">
                            {track.title}
                          </div>
                          <div className="text-xs text-gray-400 truncate">
                            {track.artist} · {track.source === 'local' ? 'Archivo local' : track.isStream ? 'Radio en vivo' : 'Preview/URL'}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        <select
                          value={track.tag || 'Salón ✂️'}
                          onChange={(e) => updateTrackTag(track.id, e.target.value)}
                          className="!w-auto !mb-0 !py-1 !px-2 text-xs"
                        >
                          {TAG_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => toggleFavorite(track.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-sm ${
                            favorites.has(track.id) ? 'text-rosa' : 'text-gray-400 hover:text-rosa'
                          }`}
                          title="Favorita"
                        >
                          ♥
                        </button>
                        <button
                          onClick={() => removeTrack(track.id)}
                          className="px-2 py-1 text-xs text-red-400 hover:text-red-300"
                          title="Quitar de la lista"
                        >
                          ✕
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DESCUBRIR MÚSICA Y RADIOS GRATIS */}
      {activeTab === 'discover' && (
        <div className="space-y-6">
          {/* Buscador iTunes (previews reales sin API key) */}
          <div className="bg-[#1a1a2e]/80 border border-rosa/40 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-rosa mb-3">
              🎵 Buscar canciones reales (Previews iTunes gratis)
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                value={itunesQuery}
                onChange={(e) => setItunesQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchItunes()}
                placeholder="Ej. Kiss of Death, Rosalía, Aitana, Dua Lipa, Bad Bunny..."
                className="!mb-0 flex-1"
              />
              <button
                onClick={() => searchItunes()}
                disabled={loadingItunes}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold"
              >
                {loadingItunes ? 'Buscando...' : 'Buscar Canción'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {itunesResults.map((item) => (
                <div
                  key={item.trackId}
                  className="bg-[#0F0A1A]/75 border border-white/10 rounded-xl p-3 flex items-center gap-3"
                >
                  <img
                    src={item.artworkUrl100}
                    alt={item.trackName}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{item.trackName}</p>
                    <p className="text-xs text-gray-400 truncate">{item.artistName}</p>
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() =>
                          playTrack({
                            id: `itunes-${item.trackId}`,
                            title: item.trackName,
                            artist: item.artistName,
                            url: item.previewUrl,
                            cover: item.artworkUrl100,
                            source: 'itunes',
                            tag: 'Favoritas 💖',
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-mint/20 text-mint text-xs font-bold hover:bg-mint/30"
                      >
                        ▶ Escuchar
                      </button>
                      <button
                        onClick={() => {
                          addExternalTrack({
                            id: `itunes-${item.trackId}`,
                            title: item.trackName,
                            artist: item.artistName,
                            url: item.previewUrl,
                            cover: item.artworkUrl100,
                            source: 'itunes',
                            tag: 'Favoritas 💖',
                          });
                          miha.setHappy(`"${item.trackName}" añadida a tu biblioteca 💖`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rosa/20 text-rosa text-xs font-bold hover:bg-rosa/30"
                      >
                        + Guardar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Radios en vivo 24/7 (Radio Browser API) */}
          <div className="bg-[#1a1a2e]/80 border border-mint/40 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-mint mb-3">
              📻 Emisoras en vivo 24/7 para el salón o casa (Radio Browser API)
            </h2>
            <div className="flex flex-wrap gap-2 mb-4">
              {RADIO_GENRES.map((g) => (
                <button
                  key={g.tag}
                  onClick={() => fetchRadioStations(g.tag)}
                  className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                    radioGenre === g.tag
                      ? 'bg-mint/25 border-mint text-mint'
                      : 'bg-[#0F0A1A]/70 border-white/10 text-gray-300'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {loadingRadio ? (
              <p className="text-sm text-gray-300 py-6 text-center">Cargando emisoras...</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {radioStations.map((st) => (
                  <div
                    key={st.stationuuid}
                    className="bg-[#0F0A1A]/75 border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-white truncate">{st.name}</p>
                      <p className="text-xs text-gray-400 truncate">
                        {st.country || 'Internacional'} · {st.bitrate ? `${st.bitrate} kbps` : 'Stream'}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          playTrack({
                            id: `radio-${st.stationuuid}`,
                            title: st.name,
                            artist: st.country || 'Radio en vivo',
                            url: st.url_resolved,
                            cover: st.favicon || null,
                            source: 'radio',
                            tag: 'Salón ✂️',
                            isStream: true,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] text-xs font-bold"
                      >
                        ▶ Sintonizar
                      </button>
                      <button
                        onClick={() => {
                          addExternalTrack({
                            id: `radio-${st.stationuuid}`,
                            title: st.name,
                            artist: st.country || 'Radio en vivo',
                            url: st.url_resolved,
                            cover: st.favicon || null,
                            source: 'radio',
                            tag: 'Salón ✂️',
                            isStream: true,
                          });
                          miha.setHappy(`Emisora "${st.name}" guardada 📻`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 text-gray-200 text-xs"
                      >
                        + Guardar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SPOTIFY / YOUTUBE EMBED */}
      {activeTab === 'embed' && (
        <div className="bg-[#1a1a2e]/80 border border-lilac/40 rounded-2xl p-5 space-y-4">
          <h2 className="text-xl font-bold text-lilac">
            📺 Reproductor integrado de Spotify o YouTube
          </h2>
          <p className="text-xs text-gray-300">
            Pega cualquier enlace de Spotify (canción, álbum o playlist) o de YouTube para escucharlo directamente aquí dentro.
          </p>

          <form onSubmit={handleLoadEmbed} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={embedInput}
              onChange={(e) => setEmbedInput(e.target.value)}
              placeholder="https://open.spotify.com/playlist/... o https://www.youtube.com/watch?v=..."
              className="!mb-0 flex-1"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold"
            >
              Cargar Reproductor
            </button>
          </form>

          {embedError && <p className="text-xs text-amber-300">{embedError}</p>}

          {activeEmbed && (
            <div className="rounded-2xl overflow-hidden border border-white/10 bg-black">
              <iframe
                src={activeEmbed.src}
                width="100%"
                height={activeEmbed.type === 'spotify' ? '380' : '420'}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                title="Reproductor externo"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
