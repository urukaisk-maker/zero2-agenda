import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { MihaRadio, stationById, cycleStation } from '../lib/radio';
import logger from '../lib/logger';

const MusicContext = createContext();

export function useMusic() {
  return useContext(MusicContext);
}

const DB_NAME = 'miha_music_db';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000];
export const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  'Salón Chill': [2, 1, 0, 2, 3],
  'Bass Boost': [6, 4, 0, -1, 1],
  'Pop / Vocal': [-1, 1, 4, 3, 1],
  'Lo-Fi Cálido': [3, 2, 1, -2, -4],
};

const DEFAULT_DEMO_TRACKS = [];

const BROKEN_STREAM_HOSTS = ['somafm.com', 'zeno.fm'];

function openMusicDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllStoredTracks() {
  try {
    const db = await openMusicDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    logger.error('Error leyendo IndexedDB:', err);
    return [];
  }
}

async function saveTrackToDB(record) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteTrackFromDB(id) {
  const db = await openMusicDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function MusicProvider({ children }) {
  const [localTracks, setLocalTracks] = useState([]);
  const [savedTracks, setSavedTracks] = useState(() => {
    try {
      const raw = localStorage.getItem('miha_saved_tracks');
      const parsed = raw ? JSON.parse(raw) : DEFAULT_DEMO_TRACKS;
      return parsed.filter(
        (t) => t?.url && !BROKEN_STREAM_HOSTS.some((host) => t.url.includes(host))
      );
    } catch {
      return DEFAULT_DEMO_TRACKS;
    }
  });
  const [favorites, setFavorites] = useState(() => {
    try {
      const raw = localStorage.getItem('miha_music_favorites');
      return new Set(raw ? JSON.parse(raw) : ['radio-anime-3']);
    } catch {
      return new Set();
    }
  });

  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.75);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('all'); // 'off' | 'all' | 'one'
  const [eqBands, setEqBands] = useState([0, 0, 0, 0, 0]);
  const [eqPreset, setEqPreset] = useState('Flat');
  const [audioError, setAudioError] = useState('');
  // 📻 Radio procedural: siempre hay música lista aunque la biblioteca esté vacía
  const [radioStation, setRadioStation] = useState('lofi');
  const radioRef = useRef(null);

  const audioRef = useRef(null);
  const localAudioCtxRef = useRef(null);
  const eqFiltersRef = useRef([]);
  const analyserRef = useRef(null);
  const blobUrlsRef = useRef([]);

  const allTracks = [...localTracks, ...savedTracks];

  // Cargar canciones locales desde IndexedDB al iniciar
  useEffect(() => {
    let mounted = true;
    getAllStoredTracks().then((rows) => {
      if (!mounted) return;
      const hydrated = rows.map((row) => {
        const blobUrl = URL.createObjectURL(row.blob);
        blobUrlsRef.current.push(blobUrl);
        return {
          id: row.id,
          title: row.title,
          artist: row.artist || 'Archivo propio',
          url: blobUrl,
          source: 'local',
          tag: row.tag || 'Salón ✂️',
          size: row.size,
          isLocalBlob: true,
        };
      });
      setLocalTracks(hydrated);
    });

    return () => {
      mounted = false;
      blobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      blobUrlsRef.current = [];
    };
  }, []);

  // Persistir tracks externos y favoritos
  useEffect(() => {
    try {
      localStorage.setItem('miha_saved_tracks', JSON.stringify(savedTracks));
    } catch { /* almacenamiento no disponible: se ignora */ }
  }, [savedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem('miha_music_favorites', JSON.stringify([...favorites]));
    } catch { /* almacenamiento no disponible: se ignora */ }
  }, [favorites]);

  // Inicializar pista guardada o primera pista disponible
  useEffect(() => {
    if (!currentTrack && allTracks.length > 0) {
      const lastId = localStorage.getItem('miha_current_track_id');
      const matched = lastId ? allTracks.find((t) => t.id === lastId) : null;
      setCurrentTrack(matched || allTracks[0]);
    }
  }, [allTracks.length]);

  // Guardar ID de la pista actual para recordar tras recargar
  useEffect(() => {
    if (currentTrack?.id && !currentTrack.isRadio) {
      try {
        localStorage.setItem('miha_current_track_id', currentTrack.id);
      } catch { /* almacenamiento no disponible: se ignora */ }
    }
  }, [currentTrack?.id]);

  // Motor de la radio (se crea perezoso en el primer play)
  const getRadioEngine = useCallback(() => {
    if (!radioRef.current) radioRef.current = new MihaRadio();
    return radioRef.current;
  }, []);

  const playRadio = useCallback(
    (stationId) => {
      localElRef.current?.pause();
      remoteElRef.current?.pause();
      audioRef.current = null;
      const station = stationById(stationId);
      getRadioEngine().start(station.id, volume);
      setRadioStation(station.id);
      setCurrentTrack({
        id: '__radio__',
        title: `📻 Radio ${station.name}`,
        artist: station.desc,
        cover: '/icon-192.png',
        source: 'radio',
        isRadio: true,
        isStream: true,
        url: null,
      });
      setIsPlaying(true);
      setAudioError('');
    },
    [getRadioEngine, volume]
  );

  // Liberar el motor al desmontar el provider
  useEffect(() => () => radioRef.current?.dispose(), []);

  // Crear elemento <audio> único persistente para archivos locales (con EQ + Analyser) y remotos
  const localElRef = useRef(null);
  const remoteElRef = useRef(null);

  useEffect(() => {
    const localEl = new Audio();
    localEl.preload = 'metadata';
    const remoteEl = new Audio();
    remoteEl.preload = 'none';

    localElRef.current = localEl;
    remoteElRef.current = remoteEl;

    const bindEvents = (el, isLocal) => {
      const onTime = () => {
        if ((isLocal && audioRef.current === localEl) || (!isLocal && audioRef.current === remoteEl)) {
          setCurrentTime(el.currentTime || 0);
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
        }
      };
      const onPlay = () => {
        if (audioRef.current === el) {
          setIsPlaying(true);
          setAudioError('');
        }
      };
      const onPause = () => {
        if (audioRef.current === el) {
          setIsPlaying(false);
        }
      };
      const onError = () => {
        if (audioRef.current === el) {
          setIsPlaying(false);
          setAudioError('No se pudo reproducir esta pista o emisora. Prueba con otra.');
        }
      };
      el.addEventListener('timeupdate', onTime);
      el.addEventListener('loadedmetadata', onTime);
      el.addEventListener('play', onPlay);
      el.addEventListener('pause', onPause);
      el.addEventListener('error', onError);
    };

    bindEvents(localEl, true);
    bindEvents(remoteEl, false);

    return () => {
      localEl.pause();
      remoteEl.pause();
      if (localAudioCtxRef.current) {
        localAudioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Configurar Web Audio EQ + Analyser solo sobre el elemento local (sin bloqueo CORS)
  const ensureLocalAudioGraph = useCallback(() => {
    const localEl = localElRef.current;
    if (!localEl || localAudioCtxRef.current) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(localEl);
    const filters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.0;
      filter.gain.value = eqBands[idx] || 0;
      return filter;
    });

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;

    let node = source;
    filters.forEach((f) => {
      node.connect(f);
      node = f;
    });
    node.connect(analyser);
    analyser.connect(ctx.destination);

    localAudioCtxRef.current = ctx;
    eqFiltersRef.current = filters;
    analyserRef.current = analyser;
  }, [eqBands]);

  // Aplicar volumen a ambos elementos
  useEffect(() => {
    if (localElRef.current) localElRef.current.volume = volume;
    if (remoteElRef.current) remoteElRef.current.volume = volume;
    radioRef.current?.setVolume(volume);
  }, [volume]);

  // Aplicar ganancias de EQ en tiempo real
  useEffect(() => {
    eqFiltersRef.current.forEach((filter, idx) => {
      if (filter) filter.gain.value = eqBands[idx] || 0;
    });
  }, [eqBands]);

  const playTrack = useCallback(async (track) => {
    if (!track?.url) return;
    radioRef.current?.stop(); // una pista real manda sobre la radio
    setAudioError('');
    setCurrentTrack(track);

    // Guardar automáticamente las canciones elegidas (iTunes, radios, URLs) en la biblioteca
    const isLocal = Boolean(track.isLocalBlob || track.url.startsWith('blob:'));
    if (!isLocal) {
      const normalized = {
        id: track.id || `ext-${Date.now()}`,
        title: track.title || 'Pista sin título',
        artist: track.artist || 'Artista',
        url: track.url,
        source: track.source || 'url',
        tag: track.tag || 'Favoritas 💖',
        cover: track.cover || null,
        isStream: Boolean(track.isStream),
      };
      setSavedTracks((prev) => {
        if (prev.some((t) => t.url === normalized.url || t.id === normalized.id)) return prev;
        return [normalized, ...prev];
      });
    }

    const activeEl = isLocal ? localElRef.current : remoteElRef.current;
    const inactiveEl = isLocal ? remoteElRef.current : localElRef.current;

    if (inactiveEl) {
      inactiveEl.pause();
    }
    if (!activeEl) return;

    audioRef.current = activeEl;

    if (isLocal) {
      ensureLocalAudioGraph();
      if (localAudioCtxRef.current?.state === 'suspended') {
        await localAudioCtxRef.current.resume().catch(() => {});
      }
    }

    if (activeEl.src !== track.url) {
      activeEl.src = track.url;
    }
    activeEl.volume = volume;

    try {
      await activeEl.play();
      setIsPlaying(true);
    } catch (err) {
      logger.error('Error al reproducir:', err);
      setIsPlaying(false);
      setAudioError('Pulsa ▶ de nuevo o prueba otra pista.');
    }
  }, [ensureLocalAudioGraph, volume]);

  const togglePlay = useCallback(async () => {
    // 📻 Radio: play/pause del motor procedural
    if (currentTrack?.isRadio) {
      if (isPlaying) {
        radioRef.current?.stop();
        setIsPlaying(false);
      } else {
        getRadioEngine().start(radioStation, volume);
        setIsPlaying(true);
      }
      return;
    }

    const target = currentTrack || allTracks[0];
    if (!target) {
      // Biblioteca vacía → la radio siempre está lista para sonar
      playRadio('lofi');
      return;
    }

    const isLocal = Boolean(target.isLocalBlob || target.url.startsWith('blob:'));
    const el = isLocal ? localElRef.current : remoteElRef.current;
    if (!el) return;

    if (!el.src || el.src !== target.url || audioRef.current !== el) {
      await playTrack(target);
      return;
    }

    if (el.paused) {
      if (isLocal && localAudioCtxRef.current?.state === 'suspended') {
        await localAudioCtxRef.current.resume().catch(() => {});
      }
      await el.play().catch(() => setAudioError('No se pudo reanudar el audio.'));
    } else {
      el.pause();
    }
  }, [allTracks, currentTrack, isPlaying, radioStation, volume, playRadio, getRadioEngine, playTrack]);

  const nextTrack = useCallback(() => {
    // Radio activa o biblioteca vacía → cambiar de estación
    if (currentTrack?.isRadio || allTracks.length === 0) {
      playRadio(cycleStation(radioStation, 1));
      return;
    }
    if (shuffle && allTracks.length > 1) {
      let idx = Math.floor(Math.random() * allTracks.length);
      if (allTracks[idx]?.id === currentTrack?.id) {
        idx = (idx + 1) % allTracks.length;
      }
      playTrack(allTracks[idx]);
      return;
    }
    const currentIdx = allTracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % allTracks.length : 0;
    playTrack(allTracks[nextIdx]);
  }, [allTracks, currentTrack, playTrack, shuffle, radioStation, playRadio]);

  const prevTrack = useCallback(() => {
    if (currentTrack?.isRadio || allTracks.length === 0) {
      playRadio(cycleStation(radioStation, -1));
      return;
    }
    const currentIdx = allTracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = currentIdx > 0 ? currentIdx - 1 : allTracks.length - 1;
    playTrack(allTracks[prevIdx]);
  }, [allTracks, currentTrack, playTrack, radioStation, playRadio]);

  // Manejo de fin de pista (repeat / auto-next)
  useEffect(() => {
    const handleEnded = (el) => () => {
      if (audioRef.current !== el) return;
      if (repeat === 'one') {
        el.currentTime = 0;
        el.play().catch(() => {});
      } else if (repeat === 'all' || shuffle) {
        nextTrack();
      } else {
        setIsPlaying(false);
      }
    };

    const localEl = localElRef.current;
    const remoteEl = remoteElRef.current;
    const onLocalEnd = handleEnded(localEl);
    const onRemoteEnd = handleEnded(remoteEl);

    localEl?.addEventListener('ended', onLocalEnd);
    remoteEl?.addEventListener('ended', onRemoteEnd);
    return () => {
      localEl?.removeEventListener('ended', onLocalEnd);
      remoteEl?.removeEventListener('ended', onRemoteEnd);
    };
  }, [nextTrack, repeat, shuffle]);

  const seekTo = useCallback((seconds) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(seconds)) return;
    el.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  // Subir archivos de música propios (MP3, WAV, OGG, FLAC, M4A) a IndexedDB
  const addLocalFiles = useCallback(async (fileList, tag = 'Salón ✂️') => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(f.name));
    if (files.length === 0) return [];

    const added = [];
    for (const file of files) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const parts = cleanName.split(' - ');
      const artist = parts.length > 1 ? parts[0].trim() : 'Mi música';
      const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
      const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      await saveTrackToDB({
        id,
        title,
        artist,
        tag,
        size: file.size,
        blob: file,
        createdAt: Date.now(),
      });

      const blobUrl = URL.createObjectURL(file);
      blobUrlsRef.current.push(blobUrl);

      added.push({
        id,
        title,
        artist,
        url: blobUrl,
        source: 'local',
        tag,
        size: file.size,
        isLocalBlob: true,
      });
    }

    setLocalTracks((prev) => [...added, ...prev]);
    if (added[0]) {
      playTrack(added[0]);
    }
    return added;
  }, [playTrack]);

  const addExternalTrack = useCallback((track) => {
    const id = track.id || `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalized = {
      id,
      title: track.title || 'Pista sin título',
      artist: track.artist || 'Artista',
      url: track.url,
      source: track.source || 'url',
      tag: track.tag || 'Relax 🌸',
      cover: track.cover || null,
      isStream: Boolean(track.isStream),
    };
    setSavedTracks((prev) => {
      if (prev.some((t) => t.url === normalized.url)) return prev;
      return [normalized, ...prev];
    });
    return normalized;
  }, []);

  const removeTrack = useCallback(async (id) => {
    if (id.startsWith('local-')) {
      await deleteTrackFromDB(id);
      setLocalTracks((prev) => prev.filter((t) => t.id !== id));
    } else {
      setSavedTracks((prev) => prev.filter((t) => t.id !== id));
    }
    if (currentTrack?.id === id) {
      audioRef.current?.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const updateTrackTag = useCallback(async (id, newTag) => {
    if (id.startsWith('local-')) {
      const rows = await getAllStoredTracks();
      const target = rows.find((r) => r.id === id);
      if (target) {
        await saveTrackToDB({ ...target, tag: newTag });
      }
      setLocalTracks((prev) => prev.map((t) => (t.id === id ? { ...t, tag: newTag } : t)));
    } else {
      setSavedTracks((prev) => prev.map((t) => (t.id === id ? { ...t, tag: newTag } : t)));
    }
  }, []);

  const toggleFavorite = useCallback((id) => {
    if (!id) return;
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setEqBand = useCallback((index, gainDb) => {
    setEqPreset('Personalizado');
    setEqBands((prev) => prev.map((v, i) => (i === index ? gainDb : v)));
  }, []);

  const applyEqPreset = useCallback((presetName) => {
    const preset = EQ_PRESETS[presetName];
    if (preset) {
      setEqPreset(presetName);
      setEqBands([...preset]);
    }
  }, []);

  const value = {
    tracks: allTracks,
    localTracks,
    savedTracks,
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
    analyserNode: analyserRef.current,
    audioError,
    setVolume,
    setShuffle,
    setRepeat,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    playRadio,
    radioStation,
    seekTo,
    addLocalFiles,
    addExternalTrack,
    removeTrack,
    updateTrackTag,
    toggleFavorite,
    setEqBand,
    applyEqPreset,
  };

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}
