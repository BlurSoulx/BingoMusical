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
import { showToast } from './components/Toast.js';

const app = document.getElementById('app');
let currentCleanup = null;

/* ── View Transitions ─────────────────────────────────────────────
   Al cambiar de pantalla la vista vieja se desliza hacia afuera y la
   nueva entra desde el lado que corresponde (adelante = derecha,
   atrás = izquierda). Si el navegador no lo soporta o el usuario pidió
   menos movimiento, el cambio sigue siendo directo y no se rompe nada. */
const supportsViewTransition =
  typeof document.startViewTransition === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Historial corto de pantallas: sirve para saber si vamos para adelante
   o para atrás (la flecha de volver debe entrar en sentido contrario). */
const navHistory = [];

/* Transición de vista en curso (para saltearla si llega otra antes). */
let vtActiva = null;

function navigate(view, params) {
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }

  const back =
    view === 'home' ||
    (navHistory.length > 1 && navHistory[navHistory.length - 2] === view);
  if (back) navHistory.pop();
  else if (navHistory[navHistory.length - 1] !== view) navHistory.push(view);

  setState({ currentView: view, _viewParams: params });
  render(back ? 'back' : 'forward');
}

function render(direction = 'forward') {
  const update = () => renderView(direction);

  if (!supportsViewTransition) {
    update();
    return;
  }

  document.documentElement.classList.toggle('vt-back', direction === 'back');
  /* Si ya hay una transición en curso la salteamos: si no, el navegador la
     cancela sola y tira un AbortError en consola (ruidoso e inútil). */
  if (vtActiva) { try { vtActiva.skipTransition(); } catch { /* ya terminó */ } }
  const vt = document.startViewTransition(update);
  vtActiva = vt;
  vt.finished
    .catch(() => {})
    .finally(() => { if (vtActiva === vt) vtActiva = null; });
}

function renderView() {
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
      break;
    case 'master-game':
      view = MasterGameView(p);
      break;
    case 'player-game':
      view = PlayerGameView(p);
      break;
    case 'home':
    default:
      view = HomeView(p);
      break;
  }

  /* Cualquier vista puede declarar `_cleanup`: se ejecuta al navegar fuera
     (antes solo3 vistas lo tenían en cuenta y el resto dejaba timers y
     listeners de socket colgados). */
  currentCleanup = typeof view._cleanup === 'function' ? view._cleanup : null;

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
  /* El rol puede haber cambiado en el servidor (si el host original se fue y
     volvió, ya no manda): manda lo que diga la respuesta del join. */
  let rol = saved.role;
  const onRestoreGameStarted = ({ songs, currentSongIndex }) => {
    setState({
      onlineSongs: songs,
      onlineCurrentSongIndex: currentSongIndex,
      onlineRole: rol,
      onlineRoomCode: saved.code,
      onlineMarkedSongs: {},
    });
    navigate(rol === 'master' ? 'master-game' : 'player-game');
  };
  s.once('game-started', onRestoreGameStarted);

  try {
    const res = await joinRoom(saved.code, saved.playerName, saved.token);
    if (res.error) {
      s.off('game-started', onRestoreGameStarted);
      localStorage.removeItem('bingo-session');
      /* La sesión guardada apuntaba a una sala que ya no existe (Render se
         reinicia y las salas viven solo en memoria): sin este aviso el
         usuario volvía a la home sin saber qué pasó. */
      showToast(res.error, 'error');
      return false;
    }
    if (res.role) rol = res.role;
    if (res.room && res.room.state === 'playing') {
      return true;
    }
    s.off('game-started', onRestoreGameStarted);
    navigate('room', { role: rol, code: res.code, room: res.room });
    return true;
  } catch (err) {
    console.warn('Could not restore session:', err);
    s.off('game-started', onRestoreGameStarted);
    return false;
  }
}

async function init() {
  /* Link de invitación (?room=XXXX): abrir directo en "unirse con código"
     y limpiar la URL para que no se repita en cada navegación. */
  let invite = null;
  try {
    const v = (new URLSearchParams(location.search).get('room') || '')
      .toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (v.length === 4) {
      invite = v;
      history.replaceState(null, '', location.pathname);
    }
  } catch { /* sin URL */ }
  if (invite) {
    let haySesion = false;
    try { haySesion = !!localStorage.getItem('bingo-session'); } catch { /* sin storage */ }
    /* Si ya hay una sesión guardada, manda restoreSession igual. */
    if (!haySesion) setState({ currentView: 'online', _viewParams: { invite } });
  }

  render(); /* primer pintado: con el fade de siempre, sin transición */
  /* Recién acá se habilita: así la primera pantalla sí usa el fade de
     .view y las siguientes usan la transición de vista. */
  if (supportsViewTransition) document.documentElement.classList.add('vt');
  try {
    await restoreSession();
  } catch (err) {
    console.warn('Could not restore session:', err);
  }
}

init();
