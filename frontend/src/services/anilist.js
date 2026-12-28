import logger from '../lib/logger';
// Servicio para interactuar con la API de AniList
// AniList es gratuito y no requiere API key para consultas básicas

const ANILIST_API_URL = 'https://graphql.anilist.co';

/**
 * Consulta GraphQL a AniList
 * @param {string} query - Query GraphQL
 * @param {object} variables - Variables para la query
 * @returns {Promise<object>} - Resultado de la query
 */
async function anilistQuery(query, variables = {}) {
  const response = await fetch(ANILIST_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (!response.ok) {
    throw new Error(`AniList API error: ${response.status}`);
  }

  const data = await response.json();
  
  if (data.errors) {
    throw new Error(data.errors[0].message);
  }

  return data.data;
}

// Query para buscar anime por nombre
const SEARCH_ANIME_QUERY = `
  query ($search: String, $perPage: Int) {
    Page(perPage: $perPage) {
      media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
        id
        title {
          romaji
          english
          native
        }
        description
        episodes
        duration
        status
        score {
          averageScore
        }
        coverImage {
          large
          medium
        }
        bannerImage
        genres
        startDate {
          year
          month
          day
        }
        endDate {
          year
          month
          day
        }
        nextAiringEpisode {
          airingAt
          episode
        }
      }
    }
  }
`;

// Query para obtener la lista de anime de un usuario
const USER_ANIME_LIST_QUERY = `
  query ($userId: String, $status: MediaListStatus, $perPage: Int) {
    Page(perPage: $perPage) {
      mediaList(userId: $userId, type: ANIME, status: $status) {
        id
        status
        progress
        repeat
        score
        notes
        startedAt {
          year
          month
          day
        }
        completedAt {
          year
          month
          day
        }
        media {
          id
          title {
            romaji
            english
            native
          }
          episodes
          duration
          status
          coverImage {
            large
            medium
          }
          genres
          averageScore
        }
      }
    }
  }
`;

// Query para buscar usuario por nombre
const SEARCH_USER_QUERY = `
  query ($name: String) {
    User(search: $name) {
      id
      name
      avatar {
        large
      }
      stats {
        anime {
          count
          meanScore
          minutesWatched
          episodesWatched
        }
      }
    }
  }
`;

// Query para obtener detalles de un anime específico
const ANIME_DETAILS_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title {
        romaji
        english
        native
      }
      description
      episodes
      duration
      status
      score {
        averageScore
      }
      coverImage {
        large
        medium
      }
      bannerImage
      genres
      startDate {
        year
        month
        day
      }
      endDate {
        year
        month
        day
      }
      nextAiringEpisode {
        airingAt
        episode
      }
      relatedMedia {
        id
        title {
          romaji
        }
        coverImage {
          medium
        }
      }
    }
  }
`;

/**
 * Buscar anime por nombre
 * @param {string} search - Término de búsqueda
 * @param {number} perPage - Número de resultados
 * @returns {Promise<Array>} - Lista de anime encontrados
 */
export async function searchAnime(search, perPage = 10) {
  try {
    const data = await anilistQuery(SEARCH_ANIME_QUERY, { search, perPage });
    return data.Page.media.map(media => ({
      id: media.id,
      title: {
        romaji: media.title.romaji,
        english: media.title.english,
        native: media.title.native,
      },
      description: media.description,
      episodes: media.episodes,
      duration: media.duration,
      status: media.status,
      score: media.score?.averageScore,
      coverImage: media.coverImage?.large || media.coverImage?.medium,
      bannerImage: media.bannerImage,
      genres: media.genres,
      startDate: media.startDate,
      endDate: media.endDate,
      nextAiringEpisode: media.nextAiringEpisode,
    }));
  } catch (error) {
    logger.error('Error searching anime:', error);
    return [];
  }
}

/**
 * Obtener la lista de anime de un usuario
 * @param {string} userId - ID del usuario de AniList
 * @param {string} status - Estado de la lista (CURRENT, PLANNING, COMPLETED, etc.)
 * @param {number} perPage - Número de resultados
 * @returns {Promise<Array>} - Lista de anime del usuario
 */
export async function getUserAnimeList(userId, status = 'CURRENT', perPage = 50) {
  try {
    const data = await anilistQuery(USER_ANIME_LIST_QUERY, { userId, status, perPage });
    return data.Page.mediaList.map(item => ({
      id: item.id,
      status: item.status,
      progress: item.progress,
      repeat: item.repeat,
      score: item.score,
      notes: item.notes,
      startedAt: item.startedAt,
      completedAt: item.completedAt,
      media: {
        id: item.media.id,
        title: {
          romaji: item.media.title.romaji,
          english: item.media.title.english,
          native: item.media.title.native,
        },
        episodes: item.media.episodes,
        duration: item.media.duration,
        status: item.media.status,
        coverImage: item.media.coverImage?.medium,
        genres: item.media.genres,
        averageScore: item.media.averageScore,
      },
    }));
  } catch (error) {
    logger.error('Error getting user anime list:', error);
    return [];
  }
}

/**
 * Buscar usuario por nombre
 * @param {string} name - Nombre del usuario
 * @returns {Promise<object|null>} - Usuario encontrado
 */
export async function searchUser(name) {
  try {
    const data = await anilistQuery(SEARCH_USER_QUERY, { name });
    if (!data.User) return null;
    
    return {
      id: data.User.id,
      name: data.User.name,
      avatar: data.User.avatar?.large,
      stats: {
        count: data.User.stats?.anime?.count,
        meanScore: data.User.stats?.anime?.meanScore,
        minutesWatched: data.User.stats?.anime?.minutesWatched,
        episodesWatched: data.User.stats?.anime?.episodesWatched,
      },
    };
  } catch (error) {
    logger.error('Error searching user:', error);
    return null;
  }
}

/**
 * Obtener detalles de un anime
 * @param {number} id - ID del anime
 * @returns {Promise<object|null>} - Detalles del anime
 */
export async function getAnimeDetails(id) {
  try {
    const data = await anilistQuery(ANIME_DETAILS_QUERY, { id });
    const media = data.Media;
    
    return {
      id: media.id,
      title: {
        romaji: media.title.romaji,
        english: media.title.english,
        native: media.title.native,
      },
      description: media.description,
      episodes: media.episodes,
      duration: media.duration,
      status: media.status,
      score: media.score?.averageScore,
      coverImage: media.coverImage?.large || media.coverImage?.medium,
      bannerImage: media.bannerImage,
      genres: media.genres,
      startDate: media.startDate,
      endDate: media.endDate,
      nextAiringEpisode: media.nextAiringEpisode,
      relatedMedia: media.relatedMedia || [],
    };
  } catch (error) {
    logger.error('Error getting anime details:', error);
    return null;
  }
}

/**
 * Calcular el tiempo necesario para maratonear un anime
 * @param {object} anime - Detalles del anime
 * @param {number} currentProgress - Episodios vistos
 * @returns {object} - Tiempo calculado
 */
export function calculateMarathonTime(anime, currentProgress = 0) {
  const totalEpisodes = anime.episodes || 0;
  const remainingEpisodes = totalEpisodes - currentProgress;
  const durationPerEpisode = anime.duration || 24; // minutos por episodio
  
  const totalMinutes = remainingEpisodes * durationPerEpisode;
  const totalHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  
  // Calcular bloques de tiempo (2 horas por bloque)
  const blocksNeeded = Math.ceil(totalMinutes / 120);
  
  return {
    remainingEpisodes,
    totalMinutes,
    totalHours,
    remainingMinutes,
    blocksNeeded,
    durationPerEpisode,
    formatted: `${totalHours}h ${remainingMinutes}m`,
  };
}

/**
 * Generar review rápida para un anime completado
 * @param {object} anime - Detalles del anime
 * @param {number} score - Puntuación dada
 * @returns {string} - Review generada
 */
export function generateQuickReview(anime, score) {
  const titles = anime.title.romaji || anime.title.english || anime.title.native;
  const scoreText = score >= 8 ? 'excelente' : score >= 6 ? 'muy bueno' : score >= 4 ? 'regular' : 'debilidad';
  
  const reviews = [
    `Acabo de terminar "${titles}". Una experiencia ${scoreText} que me marcó profundamente. ¡Gracias por esta historia, Darling! 🌸`,
    `Finalicé "${titles}" hoy. ${score >= 7 ? 'No puedo evitar sonreír cada vez que pienso en ella.' : 'Fue una experiencia interesante, aunque no fue lo que esperaba.'} Zero Two me diría que lo hice con pasión. 💖`,
    `"${titles}" completado. ${score >= 8 ? 'Una obra maestra que recordaré para siempre.' : 'Una serie que me acompañó en estos días.'} ¡Hasta la próxima, Darling! 🎬`,
    `Terminé "${titles}". ${score >= 9 ? 'Un 10/10 merece más que palabras.' : score >= 6 ? 'Una historia que no olvidaré fácilmente.' : 'Una experiencia... interesante.'} Miha dice que fue delicioso. 🍳`,
  ];
  
  return reviews[Math.floor(Math.random() * reviews.length)];
}

/**
 * Obtener stickers exclusivos al completar un anime
 * @param {object} anime - Detalles del anime
 * @returns {Array} - Stickers desbloqueados
 */
export function getCompletionStickers(anime) {
  const stickers = [];
  
  // Sticker basado en el género
  if (anime.genres?.includes('Romance')) {
    stickers.push({ id: 'romance_heart', emoji: '💗', name: 'Corazón Romántico' });
  }
  if (anime.genres?.includes('Action')) {
    stickers.push({ id: 'action_sword', emoji: '⚔️', name: 'Espada de Acción' });
  }
  if (anime.genres?.includes('Fantasy')) {
    stickers.push({ id: 'fantasy_wings', emoji: '🦋', name: 'Alas Fantásticas' });
  }
  if (anime.genres?.includes('Sci-Fi')) {
    stickers.push({ id: 'scifi_star', emoji: '⭐', name: 'Estrella Cibernética' });
  }
  
  // Sticker basado en la puntuación
  if (anime.score >= 90) {
    stickers.push({ id: 'masterpiece', emoji: '🏆', name: 'Obra Maestra' });
  }
  
  // Sticker especial para anime de Zero Two
  if (anime.title.romaji?.toLowerCase().includes('darling') || 
      anime.title.romaji?.toLowerCase().includes('franxx') ||
      anime.title.romaji?.toLowerCase().includes('zero two')) {
    stickers.push({ id: 'zero_two', emoji: '🦌', name: 'Zero Two Especial' });
  }
  
  // Sticker por completar
  stickers.push({ id: 'completion', emoji: '🎉', name: '¡Completado!' });
  
  return stickers;
}

export default {
  searchAnime,
  getUserAnimeList,
  searchUser,
  getAnimeDetails,
  calculateMarathonTime,
  generateQuickReview,
  getCompletionStickers,
};
