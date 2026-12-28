/* Jugador-bot para probar la UI del host sin abrir otra pestaña.
   Se une a una sala, espera a que arranque la partida y tacha la
   canción que está sonando (la que tiene en su cartón).

   Uso:  node scripts/marcar-jugador.mjs CODIGO [nombre]
   (el host tiene que iniciar la partida después de lanzarlo) */
import { io } from 'socket.io-client';

const args = process.argv.slice(2);
const code = (args[0] || '').toUpperCase();
/* --linea: sigue tachando en cada canción hasta cantar bingo (sirve
   para probar la pantalla final con sus estadísticas). */
const modoLinea = args.includes('--linea');
const nombre = args.find((a, i) => i > 0 && !a.startsWith('--')) || 'Bot';
if (!/^[A-Z0-9]{4}$/.test(code)) {
  console.error('uso: node scripts/marcar-jugador.mjs CODIGO [nombre] [--linea]');
  process.exit(1);
}

const url = process.env.SOCKET_URL || 'http://localhost:3001';
const socket = io(url, { transports: ['websocket'] });

const esperar = (ev, ms = 120000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`timeout esperando ${ev}`)), ms);
  socket.once(ev, (...args) => {
    clearTimeout(timer);
    resolve(args);
  });
});

const emitir = (ev, payload) => new Promise((resolve) => {
  if (payload === undefined) socket.emit(ev, resolve);
  else socket.emit(ev, payload, resolve);
});

/* BOT_DEBUG=1: imprime todos los eventos que llegan (para averiguar
   dónde se corta la cadena cuando algo falla). */
if (true) {
  socket.onAny((ev, ...args) => {
    const p = args[0];
    console.log('EVT', ev, p && typeof p === 'object' ? JSON.stringify(p).slice(0, 140) : '');
  });
  socket.on('disconnect', (reason) => console.log('DESC', reason));
}

socket.on('connect_error', (err) => {
  console.error('FALLA conexión:', err.message);
  process.exit(1);
});

socket.on('connect', async () => {
  try {
    /* Se suscribe ANTES de unirse: si el host arranca en ese instante,
       el evento no se pierde. */
    const enJuego = esperar('game-started');
    const cartonP = esperar('your-card');

    const join = await emitir('join-room', { code, playerName: nombre });
    if (join.error) throw new Error(join.error);
    console.log(`OK  unido a ${join.code} como ${join.role} · socket ${socket.id}`);

    const [inicio] = await enJuego;
    console.log(`OK  partida arrancada · canción ${inicio.currentSongIndex + 1}/${inicio.songs.length}`);
    const [carton] = await cartonP;

    const sonando = inicio.songs[inicio.currentSongIndex];
    let celda = null;
    carton.grid.forEach((fila, row) => {
      fila.forEach((s, col) => {
        if (!celda && s && sonando && s.id === sonando.id) celda = { row, col };
      });
    });
    if (!celda && !modoLinea) {
      console.log(`FALLA «${sonando?.title}» no está en el cartón`);
      process.exit(1);
    }

    /* ── Modo línea: se queda marcando hasta cantar bingo ── */
    if (modoLinea) {
      const yaMarcadas = new Set();
      const tacharActual = (idx) => {
        const tema = inicio.songs[idx];
        if (!tema) return;
        carton.grid.forEach((fila, row) => {
          fila.forEach((s, col) => {
            if (!s || s.id !== tema.id) return;
            const k = `${row}-${col}`;
            if (yaMarcadas.has(k)) return;
            yaMarcadas.add(k);
            socket.emit('mark-cell', { row, col });
          });
        });
      };
      socket.on('song-changed', ({ currentSongIndex }) => tacharActual(currentSongIndex));
      tacharActual(inicio.currentSongIndex);
      const [ganan] = await esperar('bingo-won', 120000);
      const st = ganan && ganan.stats;
      console.log(`OK  ${ganan.playerName} cantó ${ganan.type} · ${st ? `${st.marks} marcas, reacción ${Math.round(st.avgReactionMs / 100) / 10}s` : 'SIN STATS'}`);
      socket.close();
      process.exit(st ? 0 : 1);
    }

    const recibida = esperar('cell-marked', 8000);
    socket.emit('mark-cell', celda);
    const [marca] = await recibida;
    console.log(`OK  tachó (${marca.row + 1},${marca.col + 1}) de ${nombre} · marked=${marca.marked}`);
    socket.close();
    process.exit(0);
  } catch (err) {
    console.error('FALLA', err.message);
    process.exit(1);
  }
});
