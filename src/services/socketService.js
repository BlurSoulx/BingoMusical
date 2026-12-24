import { io } from 'socket.io-client';
import { showToast } from '../components/Toast.js';

let socket = null;

const BACKEND_URL = (import.meta.env.VITE_SOCKET_URL || '').replace(/\/+$/, '');

function getSocketUrl() {
  if (BACKEND_URL) return BACKEND_URL;
  if (window.location.protocol === 'https:') return window.location.origin;
  return `http://${window.location.hostname}:3001`;
}

export function getSocket() {
  if (!socket) {
    socket = io(getSocketUrl(), { transports: ['websocket', 'polling'] });
    socket.on('reconnect', async () => {
      try {
        const saved = JSON.parse(localStorage.getItem('bingo-session'));
        if (!saved || !saved.code) return;
        const res = await joinRoom(saved.code, saved.playerName);
        if (res.error) {
          localStorage.removeItem('bingo-session');
          showToast('La sala ya no existe, creá una nueva');
        }
      } catch (err) {
        console.warn('Could not rejoin room after reconnect:', err);
      }
    });
  }
  return socket;
}

export function ensureConnected(timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const s = getSocket();
    if (s.connected) return resolve(s);
    const timer = setTimeout(() => {
      s.off('connect', onConnect);
      reject(new Error('Timeout conectando al servidor'));
    }, timeoutMs);
    function onConnect() {
      clearTimeout(timer);
      resolve(s);
    }
    s.once('connect', onConnect);
    s.connect();
  });
}

export function disconnect() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export async function createRoom(playerName, settings) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('create-room', { playerName, settings }, resolve);
  });
}

export async function joinRoom(code, playerName) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('join-room', { code, playerName }, resolve);
  });
}

export async function startGame(songs, cardRows = 5, cardCols = 3) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('start-game', { songs, cardRows, cardCols }, resolve);
  });
}

export async function updateRoomSettings(settings) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('update-room-settings', { settings }, resolve);
  });
}

export function nextSong() {
  return new Promise((resolve) => {
    getSocket().emit('next-song', resolve);
  });
}

export function prevSong() {
  return new Promise((resolve) => {
    getSocket().emit('prev-song', resolve);
  });
}

export function markCell(row, col) {
  getSocket().emit('mark-cell', { row, col });
}

export function onRoomUpdate(cb) {
  getSocket().on('room-update', cb);
  return () => getSocket().off('room-update', cb);
}

export function onGameStarted(cb) {
  getSocket().on('game-started', cb);
  return () => getSocket().off('game-started', cb);
}

export function onSongChanged(cb) {
  getSocket().on('song-changed', cb);
  return () => getSocket().off('song-changed', cb);
}

export function onYourCard(cb) {
  getSocket().on('your-card', cb);
  return () => getSocket().off('your-card', cb);
}

export function onCellMarked(cb) {
  getSocket().on('cell-marked', cb);
  return () => getSocket().off('cell-marked', cb);
}

export function onBingoWon(cb) {
  getSocket().on('bingo-won', cb);
  return () => getSocket().off('bingo-won', cb);
}

export function onNewMaster(cb) {
  getSocket().on('new-master', cb);
  return () => getSocket().off('new-master', cb);
}
