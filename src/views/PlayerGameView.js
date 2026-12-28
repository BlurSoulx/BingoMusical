import { getState, setState } from '../state/appState.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { confirmDialog } from '../components/Confirm.js';
import { onSongChanged, onYourCard, onYourMarks, onBingoWon, onGameStarted, syncGame, markCell as sendMark, getSocket, disconnect } from '../services/socketService.js';
import { SongCarousel } from '../components/SongCarousel.js';
import { playMark, playVictory } from '../services/audioEffects.js';
import { showToast } from '../components/Toast.js';
import { icon } from '../components/icons.js';
import { ConnectionBanner } from '../components/ConnectionBanner.js';
import { formatElapsed } from '../utils/formatters.js';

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
    setState({ onlineStartedAt: 0 });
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

    /* Sólo se tacha la canción que está sonando (y se puede des-tachar
       cualquiera ya tachada, para corregir un error). */
    /* Título de la pestaña: sirve para no perder la ventana en una fiesta
       con un montón de pestañas abiertas. */
    document.title = `${idx + 1}/${songs.length} · Tachados`;

    const sonando = songs[idx];
    const puedeTachar = (s, yaMarcada) => {
      if (yaMarcada) return true;
      if (!sonando || !s) return false;
      if (sonando.id != null && s.id != null) return sonando.id === s.id;
      return sonando.title === s.title && (sonando.artist || '') === (s.artist || '');
    };

    el.innerHTML = `
      <div class="player-rotate-container">
        <div class="player-topbar">
          <button class="btn btn-ghost btn-icon" id="btn-exit" aria-label="Salir de la partida">${icon('arrowLeft', { size: 20 })}</button>
          <span class="player-room-code">${onlineRoomCode}</span>
          <span class="player-song-count" aria-live="polite">${idx + 1}/${songs.length}</span>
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
          canMark: puedeTachar,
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
    // Estadísticas de la partida (estado, no variables de render()).
    const st = getState();
    const total = st.onlineCard ? st.onlineCard.grid.flat().length : 0;
    const tachadas = Object.keys(st.onlineMarkedSongs || {}).length;
    const tiempo = st.onlineStartedAt ? ` · ${formatElapsed(Date.now() - st.onlineStartedAt)}` : '';
    el.innerHTML = `
      <div class="winner-screen">
        <div class="winner-icon">${isMe ? '🏆' : '🎉'}</div>
        <h1 class="winner-title">${isMe ? '¡GANASTE!' : '¡BINGO!'}</h1>
        <p class="winner-name">${escapeHtml(winner.playerName)}</p>
        <p class="winner-detail">${winner.type === 'bingo' ? 'Cartón completo' : 'Línea en ' + winner.detail}</p>
        <p class="winner-stats">Tachaste ${tachadas} de ${total}${tiempo}</p>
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

  /* Al volver de una desconexión el servidor manda las celdas que ya
     tenías tachadas: sin esto el cartón volvía en blanco. */
  cleanups.push(onYourMarks((celdas) => {
    const { onlineCard } = getState();
    if (!onlineCard || !Array.isArray(celdas)) return;
    const marcadas = { ...(getState().onlineMarkedSongs || {}) };
    celdas.forEach(({ row, col }) => {
      const s = onlineCard.grid && onlineCard.grid[row] && onlineCard.grid[row][col];
      if (s && s.id != null) marcadas[s.id] = true;
    });
    setState({ onlineMarkedSongs: marcadas });
    render();
  }));

  /* Si se reconecta a mitad de partida, reponer el estado de la canción. */
  cleanups.push(onGameStarted(({ songs, currentSongIndex, restarted }) => {
    if (restarted || !getState().onlineStartedAt) setState({ onlineStartedAt: Date.now() });
    /* El host reinició: se borran las marcas, se vuelve a la canción 1 y
       se quita la pantalla de victoria (si la había). */
    if (restarted) {
      won = false;
      setState({ onlineMarkedSongs: {}, carouselIndex: 0 });
      showToast('Nueva partida · cartones nuevos', 'success');
    }
    setState({ onlineSongs: songs, onlineCurrentSongIndex: currentSongIndex });
    render();
  }));

  // Aviso de "sin conexión" mientras se juega (fuera del innerHTML del render).
  cleanups.push(ConnectionBanner());

  /* Pedir el estado DESPUÉS de suscribirse: si el servidor ya mandó
     `your-card` antes de que existiera la vista, esto lo repone. */
  syncGame();

  el._cleanup = () => {
    document.title = 'Tachados';
    cleanups.forEach((fn) => fn && fn());
  };

  return el;
}
