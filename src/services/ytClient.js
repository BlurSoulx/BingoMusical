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
  return request(apiUrl('/api/yt/prepare'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: list, priority }),
  });
}

/* Un límite por petición evita dejar la interfaz esperando una conexión colgada. */
async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await readJson(res);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function ytStatus(ids) {
  return request(apiUrl(`/api/yt/status?ids=${(ids || []).join(',')}`));
}

/** Espera el audio y comunica el motivo de un fallo o de la cancelación. */
export async function whenReady(id, { timeoutMs = 120000, intervalMs = 1500, onTick, isCurrent = () => true } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs && isCurrent()) {
    const status = await ytStatus([id]);
    if (!isCurrent()) return { state: 'cancelled' };
    if (!status || !Array.isArray(status.ready) || !Array.isArray(status.failed)) {
      return { state: 'connection' };
    }
    if (status.ready.includes(id)) return { state: 'ready' };
    const failure = status.failed.find((f) => f.id === id);
    if (failure) return { state: 'failed', error: failure.error };
    if (onTick) onTick(Math.round((Date.now() - start) / 1000));
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return { state: isCurrent() ? 'timeout' : 'cancelled' };
}
