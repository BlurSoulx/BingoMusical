import { getState, setState } from '../state/appState.js';
import { onSongChanged, onYourCard, onBingoWon, markCell as sendMark, getSocket, disconnect } from '../services/socketService.js';
import { BingoCard } from '../components/BingoCard.js';
import { playMark, playVictory } from '../services/audioEffects.js';

export function PlayerGameView({ onNavigate }) {
  const cleanups = [];
  let won = false;

  const el = document.createElement('div');
  el.className = 'view game-view player-game';

  function exitGame() {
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
        <div class="player-top-row">
          <div class="player-info-card">
            <div class="player-instruction">♪ ESCUCHÁ Y TACHÁ</div>
            <div class="player-meta">
              <span class="player-room-code">${onlineRoomCode}</span>
              <span class="player-song-count">${idx + 1}/${songs.length}</span>
            </div>
          </div>
          <button class="btn btn-ghost btn-sm player-exit-btn" id="btn-exit">Salir</button>
        </div>
        <div class="player-card-wrapper">
          <div id="player-card">${card ? '' : '<p class="text-muted">Esperando cartón...</p>'}</div>
        </div>
      </div>
    `;

    if (card) {
      const cardContainer = el.querySelector('#player-card');
      cardContainer.innerHTML = '';
      const cardData = { id: 'player-card', number: 1, rows: card.rows, cols: card.cols, grid: card.grid };
      const cardEl = BingoCard(cardData, {
        markedSongs: marked,
        onCellClick: (cardId, r, c) => {
          sendMark(r, c);
          playMark();
          const key = `${r}-${c}`;
          const newMarked = { ...marked };
          if (newMarked[key]) {
            delete newMarked[key];
          } else {
            newMarked[key] = true;
          }
          setState({ onlineMarkedSongs: newMarked });
          const cells = cardEl.querySelectorAll('.bingo-cell');
          const cellIdx = r * card.cols + c;
          cells[cellIdx].classList.toggle('marked');
        },
      });
      cardContainer.appendChild(cardEl);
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
