import { getState, setState } from '../state/appState.js';
import { confirmDialog } from '../components/Confirm.js';
import { onSongChanged, onYourCard, onBingoWon, markCell as sendMark, getSocket, disconnect } from '../services/socketService.js';
import { SongCarousel } from '../components/SongCarousel.js';
import { playMark, playVictory } from '../services/audioEffects.js';
import { showToast } from '../components/Toast.js';
import { icon } from '../components/icons.js';

export function PlayerGameView({ onNavigate }) {
  const cleanups = [];
  let won = false;

  const el = document.createElement('div');
  el.className = 'view game-view player-game';

  async function exitGame() {
    const ok = await confirmDialog({
      title: 'Salir de la partida',
      message: '¿Salir de la partida? Vas a perder tu cartón.',
      confirmText: 'Salir',
      danger: true,
    });
    if (!ok) return;
    localStorage.removeItem('bingo-session');
    disconnect();
    setState({
      onlineSongs: [],
      onlineCurrentSongIndex: 0,
      onlineRole: null,
      onlineRoomCode: null,
      onlineCard: null,
      onlineMarkedSongs: {},
    });
    onNavigate('home');
  }

  function render() {
    if (won) return;

    const { onlineSongs, onlineCurrentSongIndex, onlineCard, onlineMarkedSongs, onlineRoomCode } = getState();
    const songs = onlineSongs || [];
    const idx = onlineCurrentSongIndex || 0;
    const card = onlineCard;
    const marked = onlineMarkedSongs || {};

    el.innerHTML = `
      <div class="player-rotate-container">
        <div class="player-topbar">
          <button class="btn btn-ghost btn-icon" id="btn-exit" aria-label="Salir de la partida">${icon('arrowLeft', { size: 20 })}</button>
          <span class="player-room-code">${onlineRoomCode}</span>
          <span class="player-song-count">${idx + 1}/${songs.length}</span>
        </div>
        <div class="player-card-wrapper">
          <div id="player-card">${card ? '' : '<p class="text-muted">Esperando cartón...</p>'}</div>
        </div>
      </div>
    `;

    if (card) {
      const cardContainer = el.querySelector('#player-card');
      cardContainer.innerHTML = '';
      const flatSongs = card.grid.flat();
      cardContainer.appendChild(
        SongCarousel({
          songs: flatSongs,
          marked,
          initialIndex: getState().carouselIndex || 0,
          onIndexChange: (i) => setState({ carouselIndex: i }),
          onMarkToggle: (song, isMarked, i) => {
            const row = Math.floor(i / card.cols);
            const col = i % card.cols;
            sendMark(row, col);
            playMark();
            const newMarked = { ...(getState().onlineMarkedSongs || {}) };
            if (isMarked) newMarked[song.id] = true;
            else delete newMarked[song.id];
            setState({ onlineMarkedSongs: newMarked });
          },
        })
      );
    }

    el.querySelector('#btn-exit')?.addEventListener('click', exitGame);
  }

  function showWinner(winner) {
    won = true;
    playVictory();
    const isMe = winner.playerId === (getSocket()?.id);
    el.innerHTML = `
      <div class="winner-screen">
        <div class="winner-icon">${isMe ? '🏆' : '🎉'}</div>
        <h1 class="winner-title">${isMe ? '¡GANASTE!' : '¡BINGO!'}</h1>
        <p class="winner-name">${winner.playerName}</p>
        <p class="winner-detail">${winner.type === 'bingo' ? 'Cartón completo' : 'Línea en ' + winner.detail}</p>
        <p class="text-muted" style="margin-top:var(--sp-6);">Esperando al host...</p>
      </div>
    `;
  }

  render();

  cleanups.push(onSongChanged(({ currentSongIndex }) => {
    setState({ onlineCurrentSongIndex: currentSongIndex });
    const { onlineSongs } = getState();
    showToast(`Canción ${currentSongIndex + 1} de ${(onlineSongs || []).length}`);
    render();
  }));

  cleanups.push(onYourCard((cardData) => {
    setState({ onlineCard: cardData });
    render();
  }));

  cleanups.push(onBingoWon((winner) => {
    showWinner(winner);
  }));

  el._cleanup = () => cleanups.forEach((fn) => fn && fn());

  return el;
}
