import { apiUrl } from './api.js';

/**
 * Cliente del backend de YouTube (ytService.js en el server).
 *
 *   GET  /api/yt/playlist?url=...  -> {title, videos:[{id,title,artist,duration}]}
 *   POST /api/yt/prepare           -> encola descargas (prefetch)
 *   GET  /api/yt/status?ids=a,b    -> { ready, pending, failed }
 *   GET  /api/yt/audio/:id         -> bytes de audio (mp3) con Range
 */

export function isYtSong(song) {
  return !!(song && song.videoId);
}

export function ytAudioUrl(videoId) {
  return apiUrl(`/api/yt/audio/${videoId}`);
}

/** URL de audio: YouTube si tiene videoId, si no el preview de Spotify. */
export function songAudioUrl(song) {
  if (!song) return null;
  if (song.videoId) return ytAudioUrl(song.videoId);
  return song.previewUrl || null;
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

/** Lee una playlist de YouTube. Lanza Error con mensaje apto para el usuario. */
export async function fetchYtPlaylist(url) {
  const res = await fetch(apiUrl(`/api/yt/playlist?url=${encodeURIComponent(url)}`));
  const data = await readJson(res);
  if (!res.ok) throw new Error(data.error || 'No se pudo leer la playlist de YouTube');
  const videos = Array.isArray(data.videos) ? data.videos : [];
  if (videos.length === 0) throw new Error('La playlist está vacía');
  return { title: String(data.title || ''), videos };
}

/** Encola descargas. Nunca lanza: el prefetch es best-effort. */
export async function prepare(ids, priority = 5) {
  const list = (ids || []).filter(Boolean);
  if (list.length === 0) return null;
  try {
    const res = await fetch(apiUrl('/api/yt/prepare'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: list, priority }),
    });
    return res.ok ? await readJson(res) : null;
  } catch {
    return null;
  }
}

export async function ytStatus(ids) {
  try {
    const res = await fetch(apiUrl(`/api/yt/status?ids=${(ids || []).join(',')}`));
    if (!res.ok) return { ready: [], pending: ids || [], failed: [] };
    return await readJson(res);
  } catch {
    return { ready: [], pending: ids || [], failed: [] };
  }
}

/**
 * Espera a que el audio de id esté listo para servir.
 * Devuelve true/false; onTick(segundos) sirve para mostrar progreso.
 */
export async function whenReady(id, { timeoutMs = 120000, intervalMs = 1500, onTick } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const status = await ytStatus([id]);
    if (status.ready.includes(id)) return true;
    if ((status.failed || []).some((f) => f.id === id)) return false;
    if (onTick) onTick(Math.round((Date.now() - start) / 1000));
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}
