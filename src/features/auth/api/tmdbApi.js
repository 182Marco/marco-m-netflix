import axios from 'axios';
import { BASE_URL as CHAT_API_URL } from '@/features/chat/config';

// Le chiamate a TMDb passano dal backend (GET /tmdb/...): la chiave resta sul server e non
// finisce nel bundle JavaScript. Il backend accetta solo gli endpoint e i parametri usati qui.
const PROXY_URL = `${CHAT_API_URL}/tmdb`;

const FALLBACK_LANGUAGE = 'en-US';

const tmdb = (path, params) => axios.get(`${PROXY_URL}/${path}`, { params });

export const getPopularTrends = async (type, language = FALLBACK_LANGUAGE) => {
  try {
    return await tmdb(`${type}/popular`, { language, page: 1 });
  } catch (error) {
    console.error('getPopularTrends error:', error);
    throw error;
  }
};

export const getTrending = async (type, language = FALLBACK_LANGUAGE) =>
  tmdb(`trending/${type}/day`, { language, page: 1 });

// genres: id separati da "|" (OR) o ","(AND), come vuole TMDB
export const discoverByGenre = async ({
  type,
  genres,
  language = FALLBACK_LANGUAGE,
}) =>
  tmdb(`discover/${type}`, {
    language,
    with_genres: genres,
    sort_by: 'popularity.desc',
    page: 1,
  });

export const getTrailerVideos = async ({
  id,
  isMovie,
  language = FALLBACK_LANGUAGE,
}) => {
  const endpoint = isMovie ? 'movie' : 'tv';
  const get = (lang) => tmdb(`${endpoint}/${id}/videos`, { language: lang });

  try {
    const response = await get(language);

    // spesso non ci sono trailer nella lingua scelta: si ripiega sull'inglese
    if (response.data.results.length === 0 && language !== FALLBACK_LANGUAGE) {
      return await get(FALLBACK_LANGUAGE);
    }

    return response;
  } catch (error) {
    console.error('getTrailerVideos error:', error);
    throw error;
  }
};

export const searchMovies = async ({ query, language }) => {
  try {
    return await tmdb('search/movie', { query, language });
  } catch (error) {
    console.error('searchMovies error:', error);
    throw error;
  }
};

export const searchSeries = async ({ query, language }) => {
  try {
    return await tmdb('search/tv', { query, language });
  } catch (error) {
    console.error('searchSeries error:', error);
    throw error;
  }
};
