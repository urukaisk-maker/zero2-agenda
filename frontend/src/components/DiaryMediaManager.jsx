import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import logger from '../lib/logger';

// Mapeo de moods a colores (debe coincidir con MOOD_OPTIONS de Diario.jsx)
const MOOD_COLORS = {
  happy: { bg: 'from-mint-300 to-lilac-300', text: 'text-mint-300', glow: 'rgba(127, 239, 189, 0.5)' },
  tired: { bg: 'from-lilac-300 to-rosa-300', text: 'text-lilac-300', glow: 'rgba(192, 132, 252, 0.5)' },
  energetic: { bg: 'from-rosa-300 to-mint-300', text: 'text-rosa-300', glow: 'rgba(244, 114, 182, 0.5)' },
  sad: { bg: 'from-gray-400 to-lilac-300', text: 'text-gray-400', glow: 'rgba(156, 163, 172, 0.5)' },
  romantic: { bg: 'from-rosa-300 to-rosa-400', text: 'text-rosa-300', glow: 'rgba(244, 114, 182, 0.5)' },
};

const MOOD_EMOJIS = {
  happy: '😊',
  tired: '😴',
  energetic: '⚡',
  sad: '😢',
  romantic: '💖',
};

/**
 * DiaryMediaManager - Gestor de medios para entradas de diario
 * Soporta fotos (subir, previsualizar, eliminar) y notas de voz (grabar, reproducir, eliminar)
 *
 * @param {Array} mediaItems - Array de objetos {id, type, url, name, data} 
 * @param {function} onMediaChange - Callback cuando cambian los medios
 */
export default function DiaryMediaManager({ mediaItems = [], onMediaChange }) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordingBlob, setRecordingBlob] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [recordError, setRecordError] = useState('');
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordingTimerRef = useRef(null);

  // Limpiar URLs de previsualización al desmontar
  useEffect(() => {
    return () => {
      if (previewImage) URL.revokeObjectURL(previewImage);
    };
  }, [previewImage]);

  // Formatear tiempo de grabación
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Manejar subida de fotos
  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setUploading(true);
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;

        const reader = new FileReader();
        reader.onload = (event) => {
          const newItem = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            type: 'photo',
            url: event.target.result,
            name: file.name,
            size: file.size,
            uploadedAt: new Date().toISOString(),
          };
          onMediaChange([...mediaItems, newItem]);
        };
        reader.readAsDataURL(file);
      }
    } catch (error) {
      logger.error('Error subiendo foto:', error);
    }
    setUploading(false);
  };

  // Iniciar grabación de voz
  const startRecording = async () => {
    setRecordError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      const chunks = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordingBlob({ blob, url, duration: recordingTime });
        setRecordingTime(0);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      // Iniciar temporizador
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Detener grabación automáticamente después de 60 segundos
      setTimeout(() => {
        if (isRecording) {
          stopRecording();
        }
      }, 60000);
    } catch (error) {
      logger.error('Error al acceder al micrófono:', error);
      setRecordError('No se pudo acceder al micrófono. Asegúrate de permitir el acceso.');
    }
  };

  // Detener grabación
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      // Detener el stream
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  // Guardar nota de voz grabada
  const saveVoiceNote = () => {
    if (!recordingBlob) return;

    const newItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      type: 'voice',
      url: recordingBlob.url,
      duration: recordingBlob.duration,
      name: `Nota de voz ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
      uploadedAt: new Date().toISOString(),
    };
    onMediaChange([...mediaItems, newItem]);
    setRecordingBlob(null);
  };

  // Eliminar un elemento multimedia
  const removeMedia = (id) => {
    const item = mediaItems.find(m => m.id === id);
    if (item && item.url) {
      URL.revokeObjectURL(item.url);
    }
    onMediaChange(mediaItems.filter(m => m.id !== id));
  };

  // Renderizar un elemento multimedia
  const renderMediaItem = (item) => {
    if (item.type === 'photo') {
      return (
        <div key={item.id} className="relative group">
          <div className="w-24 h-24 rounded-xl overflow-hidden border-2 border-lilac/30 bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e]">
            <img
              src={item.url}
              alt={item.name}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
            />
          </div>
          <button
            onClick={() => removeMedia(item.id)}
            className="absolute -top-1 -right-1 w-5 h-5 bg-rosa rounded-full flex items-center justify-center text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity"
            title="Eliminar foto"
          >
            ✕
          </button>
        </div>
      );
    }

    if (item.type === 'voice') {
      return (
        <VoiceNotePlayer
          key={item.id}
          item={item}
          onRemove={() => removeMedia(item.id)}
        />
      );
    }

    return null;
  };

  return (
    <div className="diary-media-manager mb-6">
      <h3 className="text-sm font-medium text-gray-400 mb-3 flex items-center gap-2">
        <span>📎</span>
        Medios de la entrada
      </h3>

      {/* Botones de acción para añadir medios */}
      <div className="flex gap-3 mb-4 flex-wrap">
        {/* Subir foto */}
        <motion.button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-2 bg-[#1a1a2e] border border-lilac rounded-lg text-sm text-gray-300 hover:bg-[#2a1a3e] hover:text-rosa transition-all flex items-center gap-2 card-hover btn-animated"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <span>{uploading ? '⏳' : '📷'}</span>
          {uploading ? 'Subiendo...' : 'Añadir foto'}
        </motion.button>

        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          multiple
          onChange={handlePhotoUpload}
          className="hidden"
        />

        {/* Grabar nota de voz */}
        <motion.button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          className={`px-3 py-2 border rounded-lg text-sm flex items-center gap-2 card-hover btn-animated transition-all ${
            isRecording
              ? 'bg-rosa/20 border-rosa text-rosa animate-pulse'
              : 'bg-[#1a1a2e] border-lilac text-gray-300 hover:bg-[#2a1a3e] hover:text-rosa'
          }`}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <span>{isRecording ? '⏹️' : '🎙️'}</span>
          {isRecording ? `Grabando ${formatTime(recordingTime)}` : 'Grabar voz'}
        </motion.button>
      </div>

      {recordError && (
        <p
          role="alert"
          className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-400/40 text-red-200 text-sm"
        >
          {recordError}
        </p>
      )}

      {/* Grabación en curso - previsualización */}
      {isRecording && (
        <motion.div
          className="mb-4 p-3 bg-rosa/10 border border-rosa/30 rounded-xl flex items-center gap-3"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="w-10 h-10 bg-rosa rounded-full flex items-center justify-center animate-pulse">
            <span className="text-white text-lg">🔴</span>
          </div>
          <div className="flex-1">
            <span className="text-rosa font-medium">Grabando...</span>
            <span className="text-sm text-gray-400 ml-2">{formatTime(recordingTime)}</span>
          </div>
          <button
            onClick={stopRecording}
            className="px-2 py-1 bg-rosa text-white rounded-lg text-xs hover:bg-rosa/80 transition-colors"
          >
            Detener
          </button>
        </motion.div>
      )}

      {/* Previsualización de nota de voz grabada */}
      {recordingBlob && (
        <motion.div
          className="mb-4 p-3 bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-lilac rounded-full flex items-center justify-center">
              <span className="text-white">🎙️</span>
            </div>
            <div className="flex-1">
              <span className="text-sm text-gray-300">Nota grabada ({formatTime(recordingBlob.duration)})</span>
            </div>
            <button
              onClick={saveVoiceNote}
              className="px-3 py-1 bg-mint text-[#0F0A1A] rounded-lg text-xs font-bold hover:shadow-[0_0_10px_rgba(127,239,189,0.5)] transition-all"
            >
              Guardar
            </button>
          </div>
        </motion.div>
      )}

      {/* Lista de medios añadidos */}
      {mediaItems.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {mediaItems.map(renderMediaItem)}
        </div>
      )}

      {/* Mensaje cuando no hay medios */}
      {mediaItems.length === 0 && !isRecording && !recordingBlob && (
        <div className="text-center py-6 text-gray-500 border-2 border-dashed border-lilac/20 rounded-xl">
          <div className="text-3xl mb-2">📎</div>
          <p className="text-sm">Añade fotos y notas de voz a tu entrada</p>
          <p className="text-xs mt-1 opacity-60">Las fotos y notas de voz se guardarán con esta entrada</p>
        </div>
      )}
    </div>
  );
}

/**
 * VoiceNotePlayer - Reproductor de notas de voz individual
 */
function VoiceNotePlayer({ item, onRemove }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(item.duration || 0);
  const audioRef = useRef(null);

  const togglePlay = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    setCurrentTime(audioRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    setDuration(audioRef.current.duration);
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="relative group">
      <div className="w-full bg-[#1a1a2e]/50 border border-lilac/30 rounded-xl p-3 flex items-center gap-3">
        <audio
          ref={audioRef}
          src={item.url}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
        />

        {/* Barra de progreso */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-lilac/20 rounded-t-xl overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-mint to-rosa transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <button
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-lilac/20 flex items-center justify-center text-lilac hover:bg-lilac/30 transition-colors flex-shrink-0 mt-1"
        >
          {isPlaying ? '⏸️' : '▶️'}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎙️</span>
            <span className="text-sm text-gray-300 truncate">{item.name}</span>
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </div>
        </div>

        <button
          onClick={onRemove}
          className="w-5 h-5 bg-rosa/20 rounded-full flex items-center justify-center text-rosa opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
          title="Eliminar nota de voz"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
