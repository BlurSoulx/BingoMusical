import { getState, setState } from '../state/appState.js';
import { SongCarousel } from '../components/SongCarousel.js';
import { playMark } from '../services/audioEffects.js';
import { icon } from '../components/icons.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import * as audio from '../services/audioService.js';
import { songAudioUrl } from '../services/ytClient.js';
import { montarAudio } from '../services/gameAudio.js';

let cleanupFns = [];

/* Corre y vacía los cleanups de la instancia anterior (o de esta, al
   salir). Se llama al crear una GameView nueva y desde `el._cleanup`. */
function ejecutarCleanups() {
  const fns = cleanupFns;
  cleanupFns = [];
  fns.forEach((fn) => { try { fn(); } catch { /* noop */ } });
}

export function GameView({ onNavigate }) {
  ejecutarCleanups();

  const { currentCard, bingoCards, currentSongIndex, markedSongs, settings, songs, playOrder } = getState();

  // true cuando el usuario navegó fuera: evita que arranque un play tardío.
  let disposed = false;
  let timerVictoria = null;
  cleanupFns.push(() => { disposed = true; });

  if (!currentCard && bingoCards.length > 0) {
    setState({ currentCard: bingoCards[0] });
  }

  const card = currentCard || bingoCards[0];
  if (!card) {
    onNavigate('setup');
    return document.createElement('div');
  }

  // playOrder = orden mezclado fijado al entrar (null = orden del cartón)
  const allSongs = playOrder && playOrder.length ? playOrder : card.grid.flat();
  const currentSong = allSongs[currentSongIndex % allSongs.length];
  const audioUrl = songAudioUrl(currentSong);
  const hasAudio = !!audioUrl;

  const el = document.createElement('div');
  el.className = 'view game-view';

  el.innerHTML = `
    <div class="now-playing">
      <div class="now-playing-label">♪ NOW PLAYING</div>
      <div class="now-playing-song">${escapeHtml(currentSong.title)}</div>
      <div class="now-playing-artist">${escapeHtml(currentSong.artist)}</div>
      <div class="audio-progress" id="audio-progress">
        <div class="audio-progress-bar" id="audio-progress-bar"></div>
      </div>
      <div class="game-controls">
        <button class="ctrl-btn" id="btn-prev" aria-label="Canción anterior">${icon('arrowLeft', { size: 22 })}</button>
        <button class="ctrl-btn ctrl-btn--play" id="btn-play-pause" aria-label="Reproducir">${icon('play', { size: 26 })}</button>
        <button class="ctrl-btn" id="btn-next" aria-label="Canción siguiente">${icon('arrowRight', { size: 22 })}</button>
      </div>
      ${hasAudio ? `<p class="text-muted" id="audio-status" style="font-size:var(--text-caption); margin-top:var(--sp-3); min-height:1em;"></p>` : `<p class="text-muted" style="font-size:var(--text-caption); margin-top:var(--sp-3);">Sin audio disponible</p>`}
      <div class="game-progress">
        <span>Canción ${(currentSongIndex % allSongs.length) + 1} / ${allSongs.length}</span>
        ${songs.length > 0 ? `<span> · ${songs.length} canciones en catálogo</span>` : ''}
      </div>
      <div style="margin-top:var(--sp-4); display:flex; gap:var(--sp-3); justify-content:center; flex-wrap:wrap;">
        <button class="btn btn-ghost btn-sm" id="btn-all-cards">Ver Todos los Cartones</button>
        <button class="btn btn-ghost btn-sm" id="btn-back-home">Inicio</button>
      </div>
    </div>

    <div class="game-card-section">
      <h2>Mi Cartón</h2>
      <div id="game-card"></div>
    </div>
  `;

  const cardContainer = el.querySelector('#game-card');
  cardContainer.appendChild(
    SongCarousel({
      songs: allSongs,
      marked: markedSongs,
      initialIndex: getState().carouselIndex || 0,
      onIndexChange: (i) => setState({ carouselIndex: i }),
      onMarkToggle: (song, isMarked) => {
        const newMarked = { ...(getState().markedSongs || {}) };
        if (isMarked) newMarked[song.id] = true;
        else delete newMarked[song.id];
        setState({ markedSongs: newMarked });
        if (isMarked) playMark();
        // Bingo: tachó todas → pantalla de victoria
        if (isMarked && Object.keys(newMarked).length >= allSongs.length) {
          audio.stop();
          timerVictoria = setTimeout(() => onNavigate('result'), 500);
        }
      },
    })
  );

  /* Todo el bloque de audio (prefetch, espera de YouTube, play, barra
     y play/pausa) vive en gameAudio.js, compartido con MasterGameView. */
  const audioCtl = montarAudio({
    el,
    song: currentSong,
    songs: allSongs,
    index: currentSongIndex,
    esVigente: () => !disposed,
    onEnded: () => goToNextSong(allSongs, currentSongIndex, onNavigate),
  });
  cleanupFns.push(audioCtl.cleanup);

  el.querySelector('#btn-prev')?.addEventListener('click', () => {
    audio.stop();
    if (currentSongIndex > 0) {
      setState({ currentSongIndex: currentSongIndex - 1 });
      onNavigate('game');
    }
  });

  el.querySelector('#btn-next')?.addEventListener('click', () => {
    audio.stop();
    goToNextSong(allSongs, currentSongIndex, onNavigate);
  });

  el.querySelector('#btn-all-cards').addEventListener('click', () => {
    audio.stop();
    onNavigate('cards');
  });
  el.querySelector('#btn-back-home').addEventListener('click', () => {
    audio.stop();
    onNavigate('home');
  });

  /* Al salir de la vista: parar timers, audio y listeners (el navegador
     puede navegar fuera sin pasar por los botones de la propia vista). */
  el._cleanup = () => {
    if (timerVictoria) clearTimeout(timerVictoria);
    ejecutarCleanups();
    audio.stop();
  };

  return el;
}

function goToNextSong(allSongs, currentIndex, onNavigate) {
  // Loop infinito: el bingo no termina hasta que alguien tache todo
  const next = currentIndex < allSongs.length - 1 ? currentIndex + 1 : 0;
  setState({ currentSongIndex: next });
  onNavigate('game');
}
