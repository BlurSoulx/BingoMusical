/**
 * Historial de playlists de YouTube usadas en el bingo.
 * Guardadas en localStorage para volver a cargarlas sin buscar la URL otra vez.
 */
const KEY = 'bingo-playlists';
const MAX = 6;

export function loadPlaylists() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(raw) ? raw.filter((p) => p && p.url) : [];
  } catch {
    return [];
  }
}

/** Agrega (o actualiza) una playlist arriba del historial. Devuelve la lista. */
export function savePlaylist({ url, title, count }) {
  if (!url) return loadPlaylists();
  const list = loadPlaylists().filter((p) => p.url !== url);
  list.unshift({ url, title: title || '', count: count || 0, at: Date.now() });
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* sin storage: el historial es un detalle, no rompe el juego */
  }
  return loadPlaylists();
}

export function removePlaylist(url) {
  const list = loadPlaylists().filter((p) => p.url !== url);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* noop */
  }
  return list;
}
