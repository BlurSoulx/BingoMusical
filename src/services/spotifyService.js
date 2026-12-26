import { mockSongs } from '../data/mockSongs.js';
import { apiUrl } from './api.js';
import { fetchYtPlaylist, prepare } from './ytClient.js';
import { setState } from '../state/appState.js';

let available = null;

export async function checkMusicService() {
  if (available !== null) return available;
  try {
    const res = await fetch(apiUrl('/api/health'));
    const data = await res.json();
    available = data.status === 'ok';
  } catch {
    available = false;
  }
  return available;
}

export async function searchTracks(query, limit = 30) {
  const res = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(query)}&limit=${limit}`));
  if (!res.ok) throw new Error('Search failed');
  const data = await res.json();
  return data.tracks || [];
}

export async function buildCatalog(settings) {
  // Playlist de YouTube: manda sobre Spotify/mock y usa el backend yt-dlp.
  if (settings && settings.source === 'playlist' && settings.youtubePlaylist) {
    const { title, videos } = await fetchYtPlaylist(settings.youtubePlaylist);
    setState({ playlistTitle: title });
    const songs = videos.map((v) => ({
      id: `yt-${v.id}`,
      videoId: v.id,
      title: v.title,
      artist: v.artist || 'Desconocido',
      year: 0,
      genre: settings.genres && settings.genres.length ? settings.genres[0] : 'YouTube',
      country: '',
      popularity: 80,
      duration: v.duration || 0,
    }));
    // Prefetch acotado: las primeras 20 (8 con prioridad) para arrancar rápido.
    // El resto se encola desde GameView a medida que avanza la partida.
    prepare(songs.slice(0, 20).map((x) => x.videoId), 8);
    return songs;
  }

  const hasService = await checkMusicService();
  if (!hasService) {
    return filterMockSongs(settings);
  }

  const queries = buildSearchQueries(settings);
  const allTracks = [];

  for (const q of queries) {
    try {
      const tracks = await searchTracks(q, 25);
      allTracks.push(...tracks);
    } catch {
      continue;
    }
  }

  const unique = deduplicateTracks(allTracks);

  if (unique.length === 0) {
    return filterMockSongs(settings);
  }

  return unique.map((t) => ({
    id: t.id,
    title: t.title,
    artist: t.artist,
    year: parseInt(t.year) || 0,
    genre: t.genre || inferGenre(settings),
    country: '',
    popularity: 80,
    previewUrl: t.previewUrl,
    image: t.image,
  }));
}

function buildSearchQueries(settings) {
  const queries = [];
  const genres = settings.genres.length > 0 ? settings.genres : ['pop'];
  const decades = settings.decades.length > 0 ? settings.decades : [];

  for (const genre of genres) {
    const genreTerm = mapGenre(genre);
    if (decades.length > 0) {
      for (const decade of decades) {
        queries.push(`${genreTerm} hits ${decade}`);
      }
    } else {
      queries.push(`${genreTerm} hits`);
    }
  }

  return queries;
}

function mapGenre(genre) {
  const map = {
    'Pop': 'pop',
    'Rock': 'rock',
    'Cumbia': 'cumbia',
    'Reggaeton': 'reggaeton',
    'Electronic': 'electronic dance',
    'Disco': 'disco',
    'Hip Hop': 'hip hop',
    'R&B': 'r&b',
    'Cuarteto': 'cuarteto',
    'Rock Nacional': 'rock argentino',
    'Latino': 'latin',
    'Indie': 'indie',
  };
  return map[genre] || genre.toLowerCase();
}

function deduplicateTracks(tracks) {
  const seen = new Set();
  return tracks.filter((t) => {
    const key = `${t.title.toLowerCase()}-${t.artist.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function inferGenre(settings) {
  if (settings.genres.length > 0) return settings.genres[0];
  return 'Pop';
}

function filterMockSongs(settings) {
  let pool = [...mockSongs];

  if (settings.genres.length > 0) {
    pool = pool.filter((s) =>
      settings.genres.some((g) => s.genre.toLowerCase() === g.toLowerCase())
    );
  }

  if (settings.decades.length > 0) {
    pool = pool.filter((s) => {
      const decade = getDecadeLabel(s.year);
      return settings.decades.includes(decade);
    });
  }

  if (settings.region && settings.region !== 'Internacional') {
    pool = pool.filter((s) => s.country === settings.region);
  }

  if (pool.length === 0) pool = [...mockSongs];

  if (settings.popularity === 'hits') {
    pool = pool.filter((s) => s.popularity >= 90);
  } else if (settings.popularity === 'surprise') {
    pool = pool.filter((s) => s.popularity < 90);
  }

  if (pool.length === 0) pool = [...mockSongs];

  return pool;
}

function getDecadeLabel(year) {
  if (year < 1980) return '70s';
  if (year < 1990) return '80s';
  if (year < 2000) return '90s';
  if (year < 2010) return '2000s';
  if (year < 2020) return '2010s';
  return '2020s';
}
