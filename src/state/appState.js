const listeners = new Map();

const state = {
  currentView: 'home',
  settings: {
    preset: null,
    genres: [],
    decades: [],
    region: null,
    cardRows: 5,
    cardCols: 3,
    cardCount: 4,
    popularity: 'mix',
    sound: true,
    shuffle: true,
    // URL de playlist de YouTube (vacía = catálogo normal)
    // 'playlist' = usa la playlist de YouTube; 'custom' = géneros/décadas de siempre
    source: 'playlist',
    youtubePlaylist: '',
  },
  songs: [],
  // Título de la playlist de YouTube recién leída (para el historial)
  playlistTitle: '',
  bingoCards: [],
  currentCard: null,
  // Orden de reproducción local (null = orden del cartón). Se fija al entrar
  // a la partida para que no cambie entre renders.
  playOrder: null,
  currentSongIndex: 0,
  carouselIndex: 0,
  markedSongs: {},
  playedSongs: new Set(),
  isLoading: false,
  loadingMessage: '',
  onlineSongs: [],
  onlineCurrentSongIndex: 0,
  onlineRole: null,
  onlineRoomCode: null,
  onlineCard: null,
  onlineMarkedSongs: {},
};

export function getState() {
  return state;
}

export function setState(partial) {
  Object.assign(state, partial);
  notify();
}

export function updateSettings(partial) {
  Object.assign(state.settings, partial);
  notify();
}

export function markSongPlayed(songId) {
  state.playedSongs.add(songId);
}

export function isSongPlayed(songId) {
  return state.playedSongs.has(songId);
}

export function resetPlayedSongs() {
  state.playedSongs = new Set();
}

export function subscribe(key, callback) {
  if (!listeners.has(key)) {
    listeners.set(key, new Set());
  }
  listeners.get(key).add(callback);
  return () => listeners.get(key).delete(callback);
}

function notify() {
  listeners.forEach((callbacks) => {
    callbacks.forEach((cb) => cb(state));
  });
}
