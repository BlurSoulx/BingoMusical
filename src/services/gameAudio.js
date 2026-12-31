import * as audio from './audioService.js';
import { songAudioUrl, isYtSong, prepare, whenReady } from './ytClient.js';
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

  /* data-playing gobierna el vinilo de la consola del host: arranca
     parado y sólo gira mientras el audio suena de verdad. */
  el.dataset.playing = 'false';

  const playPauseBtn = el.querySelector('#btn-play-pause');
  const progressBar = el.querySelector('#audio-progress-bar');
  const statusEl = el.querySelector('#audio-status');

  /* mm:ss / mm:ss del elemento #audio-time (si la vista lo tiene). */
  const timeEl = el.querySelector('#audio-time');
  const fmt = (s) => {
    if (!isFinite(s) || s < 0) return '--:--';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const onTimeUpdate = (currentTime, duration) => {
    if (progressBar && duration > 0) {
      progressBar.style.width = `${(currentTime / duration) * 100}%`;
    }
    if (timeEl) {
      /* Sin metadata todavía: la duración se muestra como --:-- */
      timeEl.textContent = `${fmt(currentTime)} / ${duration > 0 ? fmt(duration) : '--:--'}`;
    }
  };
  audio.onTimeUpdate(onTimeUpdate);
  cleanups.push(() => audio.onTimeUpdate(null));

  /* Click en cualquier punto de la barra: la canción salta ahí. El
     target es el riel (#audio-progress), que mide 100% del ancho, así
     que la posición del click ya viene en porcentaje. */
  const track = el.querySelector('#audio-progress');
  if (track) {
    const onSeek = (ev) => {
      const dur = audio.getDuration();
      if (!isFinite(dur) || dur <= 0) return;
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
      audio.seek(ratio * dur);
      /* El timeupdate llega en el próximo tick; pintamos ya para que no
         se note el retraso. */
      onTimeUpdate(audio.getCurrentTime(), dur);
    };
    track.addEventListener('click', onSeek);
    cleanups.push(() => track.removeEventListener('click', onSeek));
  }

  const startPlayback = () => {
    if (!esVigente()) return;
    audio.play(audioUrl);
    el.dataset.playing = 'true';
    if (playPauseBtn) playPauseBtn.innerHTML = icon('pause', { size: 26 });
    if (statusEl) statusEl.textContent = '';
  };

  const upcoming = songs.slice(index + 1, index + 11);

  let audioReady = !isYtSong(song);
  let cancelled = false;
  cleanups.push(() => { cancelled = true; });
  if (isYtSong(song)) {
    if (playPauseBtn) playPauseBtn.disabled = true;
    const vigente = () => !cancelled && esVigente();
    const mostrar = (message) => { if (statusEl && vigente()) statusEl.textContent = message; };
    mostrar('Solicitando audio…');
    (async () => {
      const queued = await prepare([song.videoId, ...upcoming.map((x) => x.videoId)].filter(Boolean), 4);
      if (!vigente()) return;
      if (!queued) {
        mostrar('No se pudo solicitar el audio al servidor. Probá otra canción.');
        return;
      }
      mostrar('Preparando audio…');
      const result = await whenReady(song.videoId, {
        isCurrent: vigente,
        onTick: (sec) => mostrar(`Preparando audio… ${sec}s`),
      });
      if (!vigente()) return;
      if (result.state === 'ready') {
        audioReady = true;
        if (playPauseBtn) playPauseBtn.disabled = false;
        startPlayback();
      } else if (result.state === 'failed' && /sign in to confirm|login required|YouTube solicita iniciar sesión/i.test(result.error || '')) {
        mostrar('YouTube rechazó el audio. Probá otra canción.');
      } else if (result.state === 'connection') {
        mostrar('No se pudo consultar el servidor. Probá otra canción.');
      } else if (result.state === 'timeout') {
        mostrar('La preparación tardó demasiado. Probá otra canción.');
      } else {
        mostrar('No se pudo preparar el audio. Probá otra canción.');
      }
    })();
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
      if (!audioReady || cancelled) return;
      if (audio.isPlaying()) {
        audio.pause();
        el.dataset.playing = 'false';
        playPauseBtn.innerHTML = icon('play', { size: 26 });
      } else if (audio.getCurrentUrl() === audioUrl) {
        /* Misma canción: reanudar. Llamar play(audioUrl) acá recargaba el
           src y la canción arrancaba de 0 al volver de la pausa. */
        audio.resume();
        el.dataset.playing = 'true';
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
      } else {
        audio.play(audioUrl);
        el.dataset.playing = 'true';
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
      }
    });
  }

  return {
    hasAudio,
    cleanup: () => cleanups.forEach((fn) => { try { fn(); } catch { /* noop */ } }),
  };
}
