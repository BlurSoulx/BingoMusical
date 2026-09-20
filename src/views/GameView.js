import { getState, setState } from '../state/appState.js';
import { BingoCard } from '../components/BingoCard.js';
import { Modal } from '../components/Modal.js';
import * as audio from '../services/audioService.js';

let cleanupFns = [];

export function GameView({ onNavigate }) {
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];

  const { currentCard, bingoCards, currentSongIndex, markedSongs, settings, songs } = getState();

  if (!currentCard && bingoCards.length > 0) {
    setState({ currentCard: bingoCards[0] });
  }

  const card = currentCard || bingoCards[0];
  if (!card) {
    onNavigate('setup');
    return document.createElement('div');
  }

  const allSongs = card.grid.flat();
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
        <button class="btn btn-secondary" id="btn-prev">← Anterior</button>
        <button class="btn btn-accent" id="btn-play-pause">▶ PLAY</button>
        <button class="btn btn-secondary" id="btn-next">Siguiente →</button>
      </div>
      ${!hasAudio ? `<p class="text-muted" style="font-size:var(--text-caption); margin-top:var(--sp-3);">Sin preview de audio (configura Spotify para música real)</p>` : ''}
      <div class="game-progress">
        <span>Canción ${currentSongIndex + 1} / ${allSongs.length}</span>
        ${songs.length > 0 ? `<span> · ${songs.length} canciones en catálogo</span>` : ''}
      </div>
      <div style="margin-top:var(--sp-4); display:flex; gap:var(--sp-3); justify-content:center; flex-wrap:wrap;">
        <button class="btn btn-ghost btn-sm" id="btn-all-cards">Ver Todos los Cartones</button>
        <button class="btn btn-ghost btn-sm" id="btn-playlist">Crear Playlist</button>
        <button class="btn btn-ghost btn-sm" id="btn-back-home">Inicio</button>
      </div>
    </div>

    <div class="game-card-section">
      <h2>Mi Cartón</h2>
      <div id="game-card"></div>
    </div>
  `;

  const cardContainer = el.querySelector('#game-card');
  const cardEl = BingoCard(card, {
    markedSongs,
    onCellClick: (cardId, r, c) => {
      const key = `${cardId}-${r}-${c}`;
      const newMarked = { ...markedSongs };
      if (newMarked[key]) {
        delete newMarked[key];
      } else {
        newMarked[key] = true;
      }
      setState({ markedSongs: newMarked });
      const cells = cardEl.querySelectorAll('.bingo-cell');
      const idx = r * card.cols + c;
      cells[idx].classList.toggle('marked');
    },
  });
  cardContainer.appendChild(cardEl);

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
    playPauseBtn.textContent = '⏸ PAUSE';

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
      playPauseBtn.textContent = '▶ PLAY';
    } else {
      audio.play(currentSong.previewUrl);
      playPauseBtn.textContent = '⏸ PAUSE';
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

  el.querySelector('#btn-playlist').addEventListener('click', () => {
    const totalSongs = bingoCards.reduce((acc, c) => acc + c.rows * c.cols, 0);
    const modal = Modal({
      id: 'playlist-modal',
      title: 'Crear Playlist',
      content: createPlaylistContent(totalSongs, bingoCards.length, settings),
    });
    document.body.appendChild(modal.el);
  });

  return el;
}

function goToNextSong(allSongs, currentIndex, onNavigate) {
  if (currentIndex < allSongs.length - 1) {
    setState({ currentSongIndex: currentIndex + 1 });
    onNavigate('game');
  }
}

function createPlaylistContent(totalSongs, cardCount, settings) {
  const div = document.createElement('div');
  div.className = 'playlist-modal';
  div.innerHTML = `
    <div class="stats">
      <div class="stat">
        <div class="stat-value">${totalSongs}</div>
        <div class="stat-label">Canciones</div>
      </div>
      <div class="stat">
        <div class="stat-value">${cardCount}</div>
        <div class="stat-label">Cartones</div>
      </div>
      <div class="stat">
        <div class="stat-value">${settings.cardCols}×${settings.cardRows}</div>
        <div class="stat-label">Tamaño</div>
      </div>
    </div>
    <p class="text-secondary" style="margin-bottom:var(--sp-4); text-align:center;">
      Tu bingo contiene ${totalSongs} canciones. ¿Dónde quieres crearla?
    </p>
    <div class="platform-list">
      <button class="platform-btn">
        <span class="platform-icon">🟢</span>
        <span>Spotify</span>
      </button>
      <button class="platform-btn">
        <span class="platform-icon">🔴</span>
        <span>YouTube</span>
      </button>
    </div>
    <p class="text-muted" style="margin-top:var(--sp-4); text-align:center; font-size:var(--text-caption);">
      Próximamente disponible
    </p>
  `;
  return div;
}
