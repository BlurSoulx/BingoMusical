import { io } from 'socket.io-client';
import { writeFileSync } from 'node:fs';

const LOG = 'C:/Users/Usuario/AppData/Local/Temp/opencode/host-code.txt';
const log = (linea) => { try { writeFileSync(LOG, linea + '\n'); } catch { /* sin archivo */ } };

const URL = 'http://localhost:3001';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function conectar(nombre) {
  const s = io(URL, { transports: ['websocket'], reconnection: false });
  s.nombre = nombre;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('no conectó')), 8000);
    s.once('connect', () => { clearTimeout(t); resolve(s); });
    s.once('connect_error', (e) => { clearTimeout(t); reject(e); });
  });
}

const emitCb = (s, ev, data) =>
  new Promise((res) => (data === undefined ? s.emit(ev, res) : s.emit(ev, data, res)));

const host = await conectar('HostIA');
const creada = await emitCb(host, 'create-room', { playerName: 'HostIA', settings: {} });
console.log('CODIGO=' + creada.code);
log('CODIGO=' + creada.code);

// esperar a que entre el jugador de prueba
host.on('room-update', (room) => {
  const vivos = room.players.filter((p) => p.connected !== false);
  if (vivos.length >= 2 && !host._arrancó) {
    host._arrancó = true;
    (async () => {
      const songs = Array.from({ length: 30 }, (_, i) => ({ id: 's' + (i + 1), title: 'Canción ' + (i + 1), artist: 'Artista ' + (i + 1) }));
      const r = await emitCb(host, 'start-game', { songs, cardRows: 5, cardCols: 3 });
      console.log('PARTIDA=' + JSON.stringify(r && !r.error ? 'ok' : r));
log('PARTIDA=' + JSON.stringify(r && !r.error ? 'ok' : r));
      console.log('ESPERANDO: el jugador ya puede marcar (canción 1 = s1)');
    })();
  }
});

// mantener vivo el host y avanzar cuando se pida
process.stdin.resume();
setInterval(() => {}, 1 << 30);