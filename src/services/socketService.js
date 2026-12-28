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
    /* socket.io v4: el evento "reconnect" se dispara en el Manager
       (socket.io) y no en el socket. Acá estaba registrado en el socket,
       así que este bloque nunca corría y un corte de red te dejaba fuera. */
    socket.io.on('reconnect', async () => {
      try {
        const saved = JSON.parse(localStorage.getItem('bingo-session'));
        if (!saved || !saved.code) return;
        const res = await joinRoom(saved.code, saved.playerName, saved.token);
        if (res.error) {
          localStorage.removeItem('bingo-session');
          showToast('La sala ya no existe, creá una nueva');
        } else if (res.token) {
          saved.token = res.token;
          localStorage.setItem('bingo-session', JSON.stringify(saved));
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

export async function joinRoom(code, playerName, token) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('join-room', { code, playerName, token }, resolve);
  });
}

export async function startGame(songs, cardRows = 5, cardCols = 3) {
  await ensureConnected();
  return new Promise((resolve) => {
    getSocket().emit('start-game', { songs, cardRows, cardCols }, resolve);
  });
}

/* Repetir la partida: mismo catálogo, cartones nuevos, índice en 0. */
export function restartGame() {
  return new Promise((resolve) => {
    getSocket().emit('restart-game', resolve);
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

/* Pedir el estado de la partida (cartón, marcas y canción actual). */
export function syncGame() {
  getSocket().emit('sync-game');
}

export function onYourCard(cb) {
  getSocket().on('your-card', cb);
  return () => getSocket().off('your-card', cb);
}

/* Las celdas que ya tenías tachadas: el servidor las manda al reconectar. */
export function onYourMarks(cb) {
  getSocket().on('your-marks', cb);
  return () => getSocket().off('your-marks', cb);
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
/* Estado del enlace: sirve para avisar en pantalla si se cortó el wifi.
   El `reason` permite ignorar la desconexión manual al salir de la sala. */
export function onDisconnect(cb) {
  getSocket().on('disconnect', cb);
  return () => getSocket().off('disconnect', cb);
}

export function onConnect(cb) {
  getSocket().on('connect', cb);
  return () => getSocket().off('connect', cb);
}
