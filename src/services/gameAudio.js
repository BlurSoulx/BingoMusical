import * as audio from './audioService.js';
import { songAudioUrl, isYtSong, prepare, ytStatus, whenReady } from './ytClient.js';
import { icon } from '../components/icons.js';

/**
 * Bloque de audio compartido por GameView (local) y MasterGameView (host).
 *
 * Antes esta lógica estaba escrita dos veces: prefetch de las próximas
 * canciones, espera de la descarga de YouTube con el contador "Preparando
 * audio… Ns", play automático, barra de progreso y el botón play/pausa.
 * Un fix de audio (p. ej. el orden del prefetch) se arreglaba en un solo
 * lugar acá en vez de en las dos vistas.
 *
 * opts:
 *   el         contenedor ya pintado (busca #btn-play-pausa, barra y status)
 *   song       canción actual
 *   songs      lista completa (para el prefetch de las próximas 10)
 *   index      índice de la actual dentro de songs
 *   esVigente  () => bool — false cuando la vista cambió (render nuevo o
 *              dispose): evita que un play/estado tardío pinte en otra vista
 *   onEnded    qué hacer cuando termina la canción (local: avanzar ·
 *              host: pedirle al servidor la siguiente)
 *
 * Devuelve { hasAudio, cleanup }.
 */
export function montarAudio({ el, song, songs, index, esVigente, onEnded }) {
  const audioUrl = songAudioUrl(song);
  const hasAudio = !!audioUrl;
  const cleanups = [];
  if (!hasAudio) return { hasAudio, cleanup: () => {} };

  const playPauseBtn = el.querySelector('#btn-play-pause');
  const progressBar = el.querySelector('#audio-progress-bar');
  const statusEl = el.querySelector('#audio-status');

  const onTimeUpdate = (currentTime, duration) => {
    if (progressBar && duration > 0) {
      progressBar.style.width = `${(currentTime / duration) * 100}%`;
    }
  };
  audio.onTimeUpdate(onTimeUpdate);
  cleanups.push(() => audio.onTimeUpdate(null));

  const startPlayback = () => {
    if (!esVigente()) return;
    audio.play(audioUrl);
    if (playPauseBtn) playPauseBtn.innerHTML = icon('pause', { size: 26 });
    if (statusEl) statusEl.textContent = '';
  };

  const upcoming = songs.slice(index + 1, index + 11);

  if (isYtSong(song)) {
    // Prefetch de lo que viene: YouTube encola descargas.
    // La actual primero: si no, y queda fuera del prefetch inicial, nunca
    // se descarga.
    prepare([song.videoId, ...upcoming.map((x) => x.videoId)].filter(Boolean), 4);
    ytStatus([song.videoId]).then((st) => {
      if (!esVigente()) return;
      if (st.ready.includes(song.videoId)) {
        startPlayback();
        return;
      }
      if (statusEl) statusEl.textContent = 'Preparando audio…';
      whenReady(song.videoId, {
        onTick: (sec) => {
          if (statusEl && esVigente()) statusEl.textContent = `Preparando audio… ${sec}s`;
        },
      }).then((ok) => {
        if (!esVigente()) return;
        if (ok) startPlayback();
        else if (statusEl) statusEl.textContent = 'No se pudo descargar el audio de esta canción.';
      });
    });
  } else {
    // Spotify/iTunes: el preview ya está disponible, se precarga lo que viene.
    startPlayback();
    const urls = upcoming.map((x) => x.previewUrl).filter(Boolean);
    if (urls.length) audio.preload(urls);
  }

  if (onEnded) {
    audio.onEnd(onEnded);
    cleanups.push(() => audio.onEnd(null));
  }

  if (playPauseBtn) {
    playPauseBtn.addEventListener('click', () => {
      if (audio.isPlaying()) {
        audio.pause();
        playPauseBtn.innerHTML = icon('play', { size: 26 });
      } else if (audio.getCurrentUrl() === audioUrl) {
        /* Misma canción: reanudar. Llamar play(audioUrl) acá recargaba el
           src y la canción arrancaba de 0 al volver de la pausa. */
        audio.resume();
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
      } else {
        audio.play(audioUrl);
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
      }
    });
  }

  return {
    hasAudio,
    cleanup: () => cleanups.forEach((fn) => { try { fn(); } catch { /* noop */ } }),
  };
}
