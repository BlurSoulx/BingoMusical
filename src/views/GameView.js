import { getState, setState } from '../state/appState.js';
import { SongCarousel } from '../components/SongCarousel.js';
import { playMark } from '../services/audioEffects.js';
import { icon } from '../components/icons.js';
import * as audio from '../services/audioService.js';

let cleanupFns = [];

export function GameView({ onNavigate }) {
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];

  const { currentCard, bingoCards, currentSongIndex, markedSongs, settings, songs, playOrder } = getState();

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
  const hasAudio = !!currentSong.previewUrl;

  const el = document.createElement('div');
  el.className = 'view game-view';

  el.innerHTML = `
    <div class="now-playing">
      <div class="now-playing-label">♪ NOW PLAYING</div>
      <div class="now-playing-song">${currentSong.title}</div>
      <div class="now-playing-artist">${currentSong.artist}</div>
      <div class="audio-progress" id="audio-progress">
        <div class="audio-progress-bar" id="audio-progress-bar"></div>
      </div>
      <div class="game-controls">
        <button class="ctrl-btn" id="btn-prev" aria-label="Canción anterior">${icon('arrowLeft', { size: 22 })}</button>
        <button class="ctrl-btn ctrl-btn--play" id="btn-play-pause" aria-label="Reproducir">${icon('play', { size: 26 })}</button>
        <button class="ctrl-btn" id="btn-next" aria-label="Canción siguiente">${icon('arrowRight', { size: 22 })}</button>
      </div>
      ${!hasAudio ? `<p class="text-muted" style="font-size:var(--text-caption); margin-top:var(--sp-3);">Sin preview de audio (configura Spotify para música real)</p>` : ''}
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
          setTimeout(() => onNavigate('result'), 500);
        }
      },
    })
  );

  const playPauseBtn = el.querySelector('#btn-play-pause');
  const progressBar = el.querySelector('#audio-progress-bar');

  if (hasAudio) {
    const onEnded = () => {
      goToNextSong(allSongs, currentSongIndex, onNavigate);
    };

    const onTimeUpdate = (currentTime, duration) => {
      if (progressBar && duration > 0) {
        progressBar.style.width = `${(currentTime / duration) * 100}%`;
      }
    };

    audio.onEnd(onEnded);
    audio.onTimeUpdate(onTimeUpdate);
    cleanupFns.push(() => audio.onEnd(null));
    cleanupFns.push(() => audio.onTimeUpdate(null));

    audio.play(currentSong.previewUrl);
    playPauseBtn.innerHTML = icon('pause', { size: 26 });

    const nextIdx = currentSongIndex + 1;
    if (nextIdx < allSongs.length) {
      const nextUrls = allSongs
        .slice(nextIdx, nextIdx + 10)
        .map((s) => s.previewUrl)
        .filter(Boolean);
      audio.preload(nextUrls);
    }
  }

  playPauseBtn.addEventListener('click', () => {
    if (!hasAudio) return;
    if (audio.isPlaying()) {
      audio.pause();
      playPauseBtn.innerHTML = icon('play', { size: 26 });
    } else {
      audio.play(currentSong.previewUrl);
      playPauseBtn.innerHTML = icon('pause', { size: 26 });
    }
  });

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

  return el;
}

function goToNextSong(allSongs, currentIndex, onNavigate) {
  // Loop infinito: el bingo no termina hasta que alguien tache todo
  const next = currentIndex < allSongs.length - 1 ? currentIndex + 1 : 0;
  setState({ currentSongIndex: next });
  onNavigate('game');
}
