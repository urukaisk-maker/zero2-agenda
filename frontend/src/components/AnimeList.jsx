import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotification } from '../components/NotificationSystem';
import { readLS } from '../lib/safeStorage';
import {
  searchAnime,
  getUserAnimeList,
  getAnimeDetails,
  calculateMarathonTime,
} from '../services/anilist';
import logger from '../lib/logger';

/**
 * AnimeList - Lista de anime/manga conectada a AniList
 *
 * Características:
 * - Buscar anime por nombre
 * - Mostrar lista de anime en progreso
 * - Portadas en tarjetas de cristal
 * - Programar maratón en la agenda
 */
export default function AnimeList() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [currentList, setCurrentList] = useState([]);
  const [selectedAnime, setSelectedAnime] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState('');
  const [activeTab, setActiveTab] = useState('current');
  const { addNotification } = useNotification();

  // Cargar lista de anime del usuario al montar
  useEffect(() => {
    loadUserAnimeList();
  }, []);

  // Cargar lista de anime en progreso
  const loadUserAnimeList = async () => {
    // Intentar obtener el userId guardado
    const savedUserId = localStorage.getItem('anilist_userId');
    if (savedUserId) {
      setUserId(savedUserId);
      setLoading(true);
      try {
        const list = await getUserAnimeList(savedUserId, activeTab.toUpperCase());
        setCurrentList(list);
      } catch (error) {
        logger.error('Error loading anime list:', error);
      } finally {
        setLoading(false);
      }
    }
  };

  // Buscar anime
  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    
    setLoading(true);
    try {
      const results = await searchAnime(searchTerm, 15);
      setSearchResults(results);
    } catch (error) {
      addNotification('Error al buscar anime', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Ver detalles de un anime
  const handleViewDetails = async (animeId) => {
    setLoading(true);
    try {
      const details = await getAnimeDetails(animeId);
      setSelectedAnime(details);
      setShowDetails(true);
    } catch (error) {
      addNotification('Error al cargar detalles', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Programar maratón en la agenda
  const scheduleMarathon = (anime, progress = 0) => {
    const marathon = calculateMarathonTime(anime, progress);
    
    // Crear evento en la agenda
    const today = new Date();
    const startTime = new Date(today.setHours(14, 0, 0, 0)); // 2 PM
    const endTime = new Date(startTime.getTime() + marathon.totalMinutes * 60000);
    
    const eventData = {
      user_id: 'current', // Se obtendría del contexto de auth
      title: `🎬 Maratón: ${anime.title.romaji || anime.title.english}`,
      description: `Maratón de ${marathon.remainingEpisodes} episodios restantes (${marathon.formatted})`,
      date: today.toISOString().split('T')[0],
      start_time: startTime.toTimeString().slice(0, 5),
      end_time: endTime.toTimeString().slice(0, 5),
      category: 'ocio',
      completed: false,
    };
    
    // Guardar en localStorage (simulando la integración con Supabase)
    const existingEvents = readLS('agenda_events', []);
    existingEvents.push({ ...eventData, id: Date.now() });
    localStorage.setItem('agenda_events', JSON.stringify(existingEvents));
    
    addNotification(
      `Maratón programado: ${anime.title.romaji || anime.title.english}`,
      'success'
    );
    
    setShowDetails(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-rosa title-miha">
          🎬 Mi Lista Anime/Manga
        </h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Buscar anime..."
            className="px-3 py-2 bg-[#0F0A1A] border border-lilac rounded-lg text-white focus:outline-none focus:border-mint transition-colors"
          />
          <button
            onClick={handleSearch}
            disabled={loading || !searchTerm.trim()}
            className="px-4 py-2 bg-gradient-to-r from-mint to-lilac text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0_15px_rgba(127,239,189,0.5)] transition-all card-hover disabled:opacity-50"
          >
            {loading ? '🔍' : 'Buscar'}
          </button>
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveTab('current')}
          className={`px-4 py-2 rounded-lg font-medium transition-all ${
            activeTab === 'current'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'bg-[#1a1a2e] text-gray-300 hover:bg-[#2a1a3e]'
          }`}
        >
          En progreso
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`px-4 py-2 rounded-lg font-medium transition-all ${
            activeTab === 'completed'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'bg-[#1a1a2e] text-gray-300 hover:bg-[#2a1a3e]'
          }`}
        >
          Completados
        </button>
        <button
          onClick={() => setActiveTab('planning')}
          className={`px-4 py-2 rounded-lg font-medium transition-all ${
            activeTab === 'planning'
              ? 'bg-gradient-to-r from-mint to-rosa text-[#0F0A1A]'
              : 'bg-[#1a1a2e] text-gray-300 hover:bg-[#2a1a3e]'
          }`}
        >
          Planeados
        </button>
      </div>

      {/* Resultados de búsqueda */}
      {searchResults.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-lilac mb-3">Resultados de búsqueda</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {searchResults.map((anime) => (
              <AnimeCard
                key={anime.id}
                anime={anime}
                onClick={() => handleViewDetails(anime.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Lista actual */}
      <div>
        <h3 className="text-lg font-bold text-lilac mb-3">
          {activeTab === 'current' ? 'En progreso' : activeTab === 'completed' ? 'Completados' : 'Planeados'}
        </h3>
        
        {loading ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 border-4 border-mint border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-300">Cargando...</p>
          </div>
        ) : currentList.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {currentList.map((item) => (
              <AnimeCard
                key={item.id}
                anime={item.media}
                progress={item.progress}
                status={item.status}
                onClick={() => handleViewDetails(item.media.id)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-400">
              No hay anime en esta lista. ¡Busca y añade alguno!
            </p>
          </div>
        )}
      </div>

      {/* Modal de detalles */}
      <AnimatePresence>
        {showDetails && selectedAnime && (
          <AnimeDetailsModal
            anime={selectedAnime}
            onClose={() => setShowDetails(false)}
            onScheduleMarathon={scheduleMarathon}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * AnimeCard - Tarjeta de anime con portada de cristal
 */
function AnimeCard({ anime, progress, status, onClick }) {
  const progressPercent = progress && anime.episodes 
    ? Math.round((progress / anime.episodes) * 100) 
    : 0;

  return (
    <motion.div
      className="relative group cursor-pointer"
      onClick={onClick}
      whileHover={{ scale: 1.05, y: -5 }}
      whileTap={{ scale: 0.95 }}
    >
      <div className="relative bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-lilac/20 rounded-xl overflow-hidden card-hover">
        {/* Portada */}
        {anime.coverImage ? (
          <img
            src={anime.coverImage}
            alt={anime.title.romaji || anime.title.english}
            className="w-full h-48 object-cover border-b-2 border-lilac/20"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-48 bg-gradient-to-br from-lilac/20 to-rosa/20 flex items-center justify-center">
            <span className="text-4xl">📺</span>
          </div>
        )}

        {/* Información */}
        <div className="p-3">
          <h4 className="text-sm font-bold text-white truncate mb-1">
            {anime.title.romaji || anime.title.english || anime.title.native}
          </h4>
          
          {anime.episodes && (
            <p className="text-xs text-gray-400">
              {anime.episodes} episodios
            </p>
          )}

          {progress && anime.episodes && (
            <div className="mt-2">
              <div className="h-1 bg-[#0F0A1A] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-mint to-rosa transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {progress}/{anime.episodes} ({progressPercent}%)
              </p>
            </div>
          )}

          {anime.score && (
            <div className="mt-1 flex items-center gap-1">
              <span className="text-xs text-yellow-400">⭐</span>
              <span className="text-xs text-gray-400">{(anime.score / 10).toFixed(1)}</span>
            </div>
          )}
        </div>

        {/* Brillo en hover */}
        <div className="absolute inset-0 bg-gradient-to-r from-mint via-lilac to-rosa opacity-0 group-hover:opacity-10 blur-xl transition-opacity duration-300" />
      </div>
    </motion.div>
  );
}

/**
 * AnimeDetailsModal - Modal con detalles del anime y opción de maratón
 */
function AnimeDetailsModal({ anime, onClose, onScheduleMarathon }) {
  const [marathonInfo, setMarathonInfo] = useState(null);
  const [showMarathon, setShowMarathon] = useState(false);

  const handleScheduleMarathon = () => {
    const info = calculateMarathonTime(anime, 0);
    setMarathonInfo(info);
    setShowMarathon(true);
  };

  const confirmMarathon = () => {
    onScheduleMarathon(anime, 0);
    onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-mint rounded-3xl max-w-4xl w-full mx-4 my-8 overflow-hidden"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', damping: 15 }}
      >
        {/* Banner */}
        {anime.bannerImage && (
          <div
            className="h-48 bg-cover bg-center relative"
            style={{ backgroundImage: `url(${anime.bannerImage})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A1A] to-transparent" />
          </div>
        )}

        <div className="p-6">
          <div className="flex gap-6">
            {/* Portada */}
            {anime.coverImage && (
              <img
                src={anime.coverImage}
                alt={anime.title.romaji || anime.title.english}
                className="w-32 h-48 object-cover rounded-xl border-2 border-lilac/30 flex-shrink-0"
              />
            )}

            {/* Información */}
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-rosa mb-2">
                {anime.title.romaji || anime.title.english || anime.title.native}
              </h2>

              {anime.title.native && (
                <p className="text-gray-400 text-sm mb-2">
                  {anime.title.native}
                </p>
              )}

              <div className="flex gap-4 text-sm text-gray-300 mb-4">
                {anime.episodes && <span>📺 {anime.episodes} episodios</span>}
                {anime.duration && <span>⏱️ {anime.duration} min/ep</span>}
                {anime.status && <span>📊 {anime.status}</span>}
                {anime.score && <span>⭐ {(anime.score / 10).toFixed(1)}</span>}
              </div>

              {anime.genres && (
                <div className="flex flex-wrap gap-1 mb-4">
                  {anime.genres.map((genre, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-[#0F0A1A] border border-lilac/30 rounded-full text-xs text-gray-300"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              )}

              {anime.description && (
                <p className="text-sm text-gray-400 mb-4 line-clamp-3">
                  {anime.description.replace(/<[^>]*>/g, '')}
                </p>
              )}

              {/* Botón de maratón */}
              <button
                onClick={handleScheduleMarathon}
                className="px-6 py-3 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-full font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all card-hover"
              >
                🎬 Programar Maratón de Fin de Semana
              </button>
            </div>
          </div>
        </div>

        {/* Modal de confirmación de maratón */}
        {showMarathon && marathonInfo && (
          <motion.div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-[9999]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-gradient-to-br from-[#1a1a2e] to-[#2a1a3e] border-2 border-rosa rounded-2xl p-6 max-w-md w-full mx-4 text-center"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <h3 className="text-xl font-bold text-rosa mb-4">
                🎬 Confirmar Maratón
              </h3>
              <p className="text-gray-300 mb-4">
                ¿Programar un maratón de <strong>{anime.title.romaji || anime.title.english}</strong> en la agenda?
              </p>
              <div className="bg-[#0F0A1A]/50 rounded-xl p-4 mb-4">
                <p className="text-sm text-gray-300">
                  Episodios restantes: <strong>{marathonInfo.remainingEpisodes}</strong>
                </p>
                <p className="text-sm text-gray-300">
                  Tiempo total: <strong>{marathonInfo.formatted}</strong>
                </p>
                <p className="text-sm text-gray-300">
                  Bloques de 2h: <strong>{marathonInfo.blocksNeeded}</strong>
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowMarathon(false)}
                  className="flex-1 px-4 py-2 bg-[#1a1a2e] border border-lilac text-gray-300 rounded-lg hover:bg-[#2a1a3e] transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmMarathon}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] rounded-lg font-bold hover:shadow-[0_0_15px_rgba(244,114,182,0.5)] transition-all"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}
