import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    const host = window.location.hostname;
    socket = io(`http://${host}:3001`, { transports: ['websocket', 'polling'] });
  }
  return socket;
}

export function ensureConnected() {
  return new Promise((resolve) => {
    const s = getSocket();
    if (s.connected) return resolve(s);
    s.once('connect', () => resolve(s));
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
