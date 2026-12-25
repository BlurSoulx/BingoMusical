import './styles/main.css';
import { getState, setState } from './state/appState.js';
import { MarqueeTop, MarqueeBottom } from './components/Marquee.js';
import { HomeView } from './views/HomeView.js';
import { SetupView } from './views/SetupView.js';
import { PreviewView } from './views/PreviewView.js';
import { CardsView } from './views/CardsView.js';
import { GameView } from './views/GameView.js';
import { ResultView } from './views/ResultView.js';
import { OnlineSetupView } from './views/OnlineSetupView.js';
import { RoomView } from './views/RoomView.js';
import { MasterGameView } from './views/MasterGameView.js';
import { PlayerGameView } from './views/PlayerGameView.js';
import { joinRoom, onGameStarted, getSocket } from './services/socketService.js';

const app = document.getElementById('app');
let currentCleanup = null;

function navigate(view, params) {
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  setState({ currentView: view, _viewParams: params });
  render();
}

function render() {
  const { currentView, _viewParams } = getState();

  /* El toast vive dentro de #app; al limpiar no lo pierde (si no, "Ahora sos
     el host" desaparecía apenas se navegaba). */
  const toastContainer = app.querySelector('.toast-container');
  app.innerHTML = '';
  if (toastContainer) app.appendChild(toastContainer);

  const hideNav = currentView === 'player-game' || currentView === 'master-game';
  if (!hideNav) {
    app.appendChild(MarqueeTop());
  }

  let view;
  const p = { onNavigate: navigate, params: _viewParams };

  switch (currentView) {
    case 'setup':
      view = SetupView(p);
      break;
    case 'preview':
      view = PreviewView(p);
      break;
    case 'cards':
      view = CardsView(p);
      break;
    case 'game':
      view = GameView(p);
      break;
    case 'result':
      view = ResultView(p);
      break;
    case 'online':
      view = OnlineSetupView(p);
      break;
    case 'room':
      view = RoomView(p);
      if (view._cleanup) currentCleanup = view._cleanup;
      break;
    case 'master-game':
      view = MasterGameView(p);
      if (view._cleanup) currentCleanup = view._cleanup;
      break;
    case 'player-game':
      view = PlayerGameView(p);
      if (view._cleanup) currentCleanup = view._cleanup;
      break;
    case 'home':
    default:
      view = HomeView(p);
      break;
  }

  app.appendChild(view);

  if (!hideNav) {
    app.appendChild(MarqueeBottom());
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function restoreSession() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('bingo-session'));
  } catch {
    saved = null;
  }
  if (!saved || !saved.code || !saved.role) return false;

  const s = getSocket();
  const onRestoreGameStarted = ({ songs, currentSongIndex }) => {
    setState({
      onlineSongs: songs,
      onlineCurrentSongIndex: currentSongIndex,
      onlineRole: saved.role,
      onlineRoomCode: saved.code,
      onlineMarkedSongs: {},
    });
    navigate(saved.role === 'master' ? 'master-game' : 'player-game');
  };
  s.once('game-started', onRestoreGameStarted);

  try {
    const res = await joinRoom(saved.code, saved.playerName);
    if (res.error) {
      s.off('game-started', onRestoreGameStarted);
      localStorage.removeItem('bingo-session');
      return false;
    }
    if (res.room && res.room.state === 'playing') {
      return true;
    }
    s.off('game-started', onRestoreGameStarted);
    navigate('room', { role: saved.role, code: res.code, room: res.room });
    return true;
  } catch (err) {
    console.warn('Could not restore session:', err);
    s.off('game-started', onRestoreGameStarted);
    return false;
  }
}

async function init() {
  render();
  try {
    await restoreSession();
  } catch (err) {
    console.warn('Could not restore session:', err);
  }
}

init();
