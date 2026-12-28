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
  isLoading: false,
  loadingMessage: '',
  onlineSongs: [],
  onlineCurrentSongIndex: 0,
  onlineRole: null,
  onlineRoomCode: null,
  onlineCard: null,
  onlineMarkedSongs: {},
  /* Momento en que empezó la partida actual (para el tiempo en la
     pantalla de victoria). 0 = todavía no arrancó. */
  onlineStartedAt: 0,
  /* El host recién pidió empezar: MasterGameView lo consume para
     mostrar la cuenta regresiva en vez de arrancar sola. */
  masterPendingStart: false,
};

export function getState() {
  return state;
}

export function setState(partial) {
  Object.assign(state, partial);
}

export function updateSettings(partial) {
  Object.assign(state.settings, partial);
}

