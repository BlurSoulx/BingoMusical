import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { shuffle } from './src/utils/random.js';
import { limpiarTitulo, limpiarArtista } from './src/utils/limpiarTitulo.js';
import { randomUUID } from 'node:crypto';
import { dealCards, unionOfCards } from './src/utils/bingoGenerator.js';
import { ytRouter, checkTools } from './ytService.js';

const app = express();
const server = createServer(app);
/* Orígenes permitidos: por defecto cualquiera (la web vive en GitHub Pages
   y se prueba por LAN). Se puede acotar con CORS_ORIGINS en .env. */
const ORIGENES = (process.env.CORS_ORIGINS || '*')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const corsOpts = { origin: ORIGENES.includes('*') ? '*' : ORIGENES };
/* maxHttpBufferSize: un socket no debería poder mandar payloads gigantes. */
const io = new Server(server, { cors: corsOpts, maxHttpBufferSize: 64 * 1024 });
const PORT = process.env.PORT || 3001;

app.use(cors(corsOpts));
app.use(express.json({ limit: '64kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});

/* Rate limit en memoria (sin dependencias): ventana por IP. */
function limitar(ventanaMs, max) {
  const golpes = new Map();
  return (req, res, next) => {
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'anon';
    const ahora = Date.now();
    let e = golpes.get(ip);
    if (!e || ahora > e.fin) {
      e = { fin: ahora + ventanaMs, n: 0 };
      golpes.set(ip, e);
    }
    e.n++;
    if (golpes.size > 5000) {
      for (const [k, v] of golpes) if (ahora > v.fin) golpes.delete(k);
    }
    if (e.n > max) {
      res.set('Retry-String', '');
      res.set('Retry-After', String(Math.max(1, Math.ceil((e.fin - ahora) / 1000))));
      return res.status(429).json({ error: 'Demasiadas peticiones: esperá un momento' });
    }
    next();
  };
}

/* Lo mismo, por socket, para los eventos con costo (crear/unir salas, etc.). */
function pasoLimite(socket, clave, ventanaMs, max) {
  if (!socket._lim) socket._lim = new Map();
  const ahora = Date.now();
  let e = socket._lim.get(clave);
  if (!e || ahora > e.fin) {
    e = { fin: ahora + ventanaMs, n: 0 };
    socket._lim.set(clave, e);
  }
  e.n++;
  return e.n <= max;
}

// Fase 2: playlist de YouTube -> mp3 locales (cola con prefetch y caché).
/* La playlist dispara yt-dlp (caro); prepare encola descargas; status es un
   polling cada 1.5s que hay que dejar pasar. Cada subruta con su tope. */
app.use('/api/yt/playlist', limitar(60_000, 10));
app.use('/api/yt/prepare', limitar(60_000, 60));
app.use('/api/yt/status', limitar(60_000, 240));
app.use('/api/yt', ytRouter);

const rooms = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/* Nombre de jugador apto para guardarlo y re-enviarlo a todos los clientes:
   sin caracteres de control, sin '<'/'>' (defensa extra ante XSS en quien
   renderice con innerHTML) y con tope de largo. */
/* Copia profunda apta para reenviar a todos los clientes: los strings se
   limpian de '<'/'>', los números y booleanos se normalizan y se acota la
   profundidad. Cualquier campo nuevo que agregue el cliente pasa igual. */
function sanitizarValor(v, prof = 0) {
  if (prof > 3) return null;
  if (typeof v === 'string') return v.replace(/[<>]/g, '').slice(0, 300);
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 60).map((x) => sanitizarValor(x, prof + 1));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v).slice(0, 40)) {
      out[String(k).slice(0, 40)] = sanitizarValor(val, prof + 1);
    }
    return out;
  }
  return null;
}

function sanitizarSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return sanitizarValor(raw, 1) || {};
}

function sanitizarNombre(raw) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 24);
}

function sanitizeRoom(room) {
  return {
    code: room.code,
    masterName: room.masterName,
    players: room.players.map((p) => ({ id: p.id, name: p.name, role: p.role, connected: p.connected !== false })),
    state: room.state,
    settings: room.settings,
    currentSongIndex: room.currentSongIndex,
    songsCount: room.songs.length,
  };
}


function checkBingo(markedCells, rows, cols) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const key of Object.keys(markedCells)) {
    const parts = key.split('-');
    const row = parseInt(parts[parts.length - 2], 10);
    const col = parseInt(parts[parts.length - 1], 10);
    if (row >= 0 && row < rows && col >= 0 && col < cols) {
      grid[row][col] = true;
    }
  }

  for (let r = 0; r < rows; r++) {
    if (grid[r].every(Boolean)) return { type: 'line', detail: `fila ${r + 1}` };
  }
  for (let c = 0; c < cols; c++) {
    if (grid.every((row) => row[c])) return { type: 'line', detail: `columna ${c + 1}` };
  }
  const minDim = Math.min(rows, cols);
  if (rows === cols) {
    if (grid.every((row, i) => row[i])) return { type: 'line', detail: 'diagonal' };
    if (grid.every((row, i) => row[cols - 1 - i])) return { type: 'line', detail: 'diagonal inversa' };
  }
  if (grid.every((row) => row.every(Boolean))) return { type: 'bingo', detail: 'cartón completo' };

  return null;
}

/** Dos canciones son la misma aunque vengan de fuentes distintas. */
function mismoTema(a, b) {
  if (!a || !b) return false;
  if (a.id != null && b.id != null) return a.id === b.id;
  return a.title === b.title && (a.artist || '') === (b.artist || '');
}

/** Las celdas que este jugador ya tiene tachadas (para devolverlas al volver). */
function marcasDe(room, player) {
  return Object.keys(room.markedSongs || {})
    .filter((k) => k.startsWith(`${player.token}-`))
    .map((k) => {
      const partes = k.split('-');
      return { row: parseInt(partes[partes.length - 2], 10), col: parseInt(partes[partes.length - 1], 10) };
    });
}

/** Cartón para el que se quedó sin uno (era el host cuando se repartió). */
function repartirCartonTardio(room, player) {
  const rows = room.cardRows || 5;
  const cols = room.cardCols || 3;
  // Con las canciones que faltan: así lo que ya sonó no lo deja sin ganar.
  const futuras = room.songs.slice(room.currentSongIndex);
  const [carta] = dealCards(futuras.length >= rows * cols ? futuras : room.songs, 1, rows, cols);
  if (carta) player.card = carta;
}

app.get('/api/search', async (req, res) => {
  try {
    const { q, limit = 50 } = req.query;
    const searchRes = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=${limit}&country=AR`
    );
    if (!searchRes.ok) return res.status(searchRes.status).json({ error: 'iTunes search failed' });
    const data = await searchRes.json();
    const tracks = (data.results || [])
      .filter((t) => t.previewUrl)
      .map((t) => ({
        id: String(t.trackId),
        /* iTunes viene bastante limpio, pero a veces trae "(Single)" o
           "(Deluxe Edition)": mismo tratamiento que YouTube. */
        title: limpiarTitulo(t.trackName),
        artist: limpiarArtista(t.artistName),
        album: t.collectionName || '',
        year: t.releaseDate?.substring(0, 4) || '',
        previewUrl: t.previewUrl,
        image: t.artworkUrl100 || '',
        duration: t.trackTimeMillis || 0,
        genre: t.primaryGenreName || '',
      }));
    res.json({ tracks });
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', provider: 'itunes' });
});

/* Estadísticas de la partida para la pantalla final: cuántas marcas hubo,
   cuántos tacharon la canción que sonaba y qué tan rápido reaccionó la
   sala. Todo vive en memoria, igual que la sala. */
function estadisticasSala(room) {
  const log = room.markLog || [];
  const porJugador = {};
  log.forEach((m) => { porJugador[m.name] = (porJugador[m.name] || 0) + 1; });
  const top = Object.entries(porJugador)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));
  const reacciones = log
    .filter((m) => room.songStarts && room.songStarts[m.song] != null)
    .map((m) => m.t - room.songStarts[m.song])
    .filter((ms) => ms >= 0 && ms < 10 * 60 * 1000);
  const avgReactionMs = reacciones.length
    ? Math.round(reacciones.reduce((a, b) => a + b, 0) / reacciones.length)
    : 0;
  return {
    songsPlayed: (room.currentSongIndex || 0) + 1,
    marks: log.length,
    marksThisSong: log.filter((m) => m.song === room.currentSongIndex).length,
    avgReactionMs,
    top,
  };
}

io.on('connection', (socket) => {
  console.log(`Connected: ${socket.id}`);

  socket.on('create-room', ({ playerName, settings }, callback) => {
    const ack = typeof callback === 'function' ? callback : () => {};
    if (!pasoLimite(socket, 'crear', 300_000, 6)) {
      return ack({ error: 'Creaste muchas salas seguidas: esperá unos minutos' });
    }
    if (rooms.size >= 300) {
      return ack({ error: 'Hay demasiadas salas activas en este momento' });
    }
    const nombre = sanitizarNombre(playerName) || 'Master';
    let code;
    do { code = generateCode(); } while (rooms.has(code));
    const room = {
      code,
      masterId: socket.id,
      masterName: nombre,
      players: [{ id: socket.id, token: randomUUID(), name: nombre, role: 'master', card: null, connected: true }],
      settings: sanitizarSettings(settings),
      songs: [],
      currentSongIndex: 0,
      markedSongs: {},
      state: 'waiting',
      winners: [],
      /* Para las estadísticas de la pantalla final. */
      markLog: [],
      songStarts: {},
    };
    rooms.set(code, room);
    socket.join(code);
    socket.roomCode = code;
    socket.playerRole = 'master';
    ack({ code, room: sanitizeRoom(room), token: room.players[0].token });
    console.log(`Room created: ${code}`);
  });

  socket.on('join-room', ({ code, playerName, token }, callback) => {
    const ack = typeof callback === 'function' ? callback : () => {};
    if (!pasoLimite(socket, 'unir', 60_000, 20)) {
      return ack({ error: 'Demasiados intentos: esperá un momento' });
    }
    const nombre = sanitizarNombre(playerName);
    const room = rooms.get((code || '').toUpperCase());
    if (!room) return ack({ error: 'Esa sala no existe: revisá el código o pedile uno nuevo al host' });
    const vivos = room.players.filter((p) => p.connected !== false);
    if (vivos.length >= 20) return ack({ error: 'Sala llena (hasta 20 jugadores): probá de nuevo en un rato' });

    // 1) Con token: recupera el asiento aunque la partida ya haya empezado.
    let player = token ? room.players.find((p) => p.token === token) : null;
    // 2) Sin token: sólo se retoma un asiento que quedó libre (alguien que se cayó).
    if (!player) {
      const porNombre = room.players.find((p) => p.name === nombre);
      if (porNombre && porNombre.connected === false) player = porNombre;
      else if (porNombre) return ack({ error: 'Ya hay alguien con ese nombre en la sala' });
    }

    if (player) {
      player.id = socket.id;
      player.connected = true;
      if (nombre) player.name = nombre;
      // Si vuelve el host y había otro mandando, retoma el mando (queda uno solo).
      if (player.role === 'master') {
        room.masterId = socket.id;
        room.players.forEach((p) => { if (p.id !== socket.id && p.role === 'master') p.role = 'player'; });
      }
      socket.join(room.code);
      socket.roomCode = room.code;
      socket.playerRole = player.role;
      if (room.vacioTimer) { clearTimeout(room.vacioTimer); room.vacioTimer = null; }
      ack({ code: room.code, room: sanitizeRoom(room), token: player.token, role: player.role });
      io.to(room.code).emit('room-update', sanitizeRoom(room));
      if (room.state === 'playing') {
        if (!player.card) repartirCartonTardio(room, player);
        io.to(socket.id).emit('game-started', { songs: room.songs, currentSongIndex: room.currentSongIndex });
        if (player.card) io.to(socket.id).emit('your-card', player.card);
        io.to(socket.id).emit('your-marks', marcasDe(room, player));
        if (room.winners.length > 0) {
          io.to(socket.id).emit('bingo-won', room.winners[room.winners.length - 1]);
        }
      }
      console.log(`${player.name} reconnected to ${room.code}`);
      return;
    }

    if (room.state === 'playing') return ack({ error: 'La partida ya empezó: esperá a que el host reinicie para poder entrar' });
    const nuevo = {
      id: socket.id,
      token: randomUUID(),
      name: nombre || `Jugador ${room.players.length + 1}`,
      role: 'player',
      card: null,
      connected: true,
    };
    room.players.push(nuevo);
    socket.join(room.code);
    socket.roomCode = room.code;
    socket.playerRole = 'player';
    if (room.vacioTimer) { clearTimeout(room.vacioTimer); room.vacioTimer = null; }
    ack({ code: room.code, room: sanitizeRoom(room), token: nuevo.token, role: 'player' });
    io.to(room.code).emit('room-update', sanitizeRoom(room));
    console.log(`${nuevo.name} joined ${room.code}`);
  });

  socket.on('update-room-settings', ({ settings }, callback) => {
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) {
      if (callback) callback({ error: 'Solo el host puede cambiar la configuración' });
      return;
    }
    if (room.state !== 'waiting') {
      if (callback) callback({ error: 'La partida ya comenzó' });
      return;
    }
    room.settings = sanitizarSettings(settings);
    io.to(room.code).emit('room-update', sanitizeRoom(room));
    if (callback) callback({ ok: true });
  });

  socket.on('start-game', ({ songs, cardRows, cardCols }, callback) => {
    const ack = typeof callback === 'function' ? callback : () => {};
    if (!pasoLimite(socket, 'empezar', 60_000, 10)) {
      return ack({ error: 'Demasiados intentos de inicio' });
    }
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return ack({ error: 'Solo el host puede iniciar' });
    /* Catálogo saneado: sólo ids/títulos acotados y hasta 500 temas. */
    /* Dedupe por id: una playlist puede repetir el mismo video; sin esto el
       reparto equilibrado las trata como distintas y la misma canción sale
       en dos cartones aunque haya pool de sobra. */
    const vistosIds = new Set();
    const catalogo = (Array.isArray(songs) ? songs : [])
      .filter((c) => c && typeof c.id === 'string' && c.id.length <= 80)
      .filter((c) => {
        if (vistosIds.has(c.id)) return false;
        vistosIds.add(c.id);
        return true;
      })
      .slice(0, 500)
      .map((c) => ({
        id: c.id,
        /* Defensa en profundidad: aunque el cliente mande títulos con
           ruido de YouTube, el catálogo de la sala queda limpio. */
        title: limpiarTitulo(String(c.title ?? '')).slice(0, 200),
        artist: limpiarArtista(String(c.artist ?? '')).slice(0, 200),
        /* Audio: sin videoId/previewUrl el cliente no puede reproducir
           nada en el modo online (songAudioUrl devuelve null). Se acotan
           como el resto de campos. */
        ...(typeof c.videoId === 'string' && c.videoId.length <= 20
          ? { videoId: c.videoId } : {}),
        ...(typeof c.previewUrl === 'string' && c.previewUrl.length <= 500
          ? { previewUrl: c.previewUrl } : {}),
      }));
    if (catalogo.length === 0) return ack({ error: 'No hay canciones válidas para empezar' });
    const catalog = shuffle(catalogo);
    /* Se guarda el catálogo ORIGINAL: sirve para repartir cartones nuevos
       al repetir la partida (room.songs es solo la unión de los cartones). */
    room.catalog = catalog;
    room.state = 'playing';
    room.currentSongIndex = 0;
    room.markedSongs = {};
    room.winners = [];
    room.markLog = [];
    room.songStarts = { 0: Date.now() };
    const r = parseInt(cardRows, 10);
    const c = parseInt(cardCols, 10);
    const rows = Number.isFinite(r) && r >= 2 && r <= 8 ? r : 5;
    const cols = Number.isFinite(c) && c >= 2 && c <= 8 ? c : 3;
    room.cardRows = rows;
    room.cardCols = cols;

    // Reparto equilibrado con la MISMA funcion que usa el cliente.
    const players = room.players.filter((p) => p.role !== 'master');
    const cards = dealCards(catalog, players.length, rows, cols);
    players.forEach((p, i) => {
      p.card = cards[i] || null;
    });

    // Se reproduce solo la union de los cartones: nada de temas que nadie tiene.
    const union = unionOfCards(cards);
    room.songs = union.length > 0 ? shuffle(union) : catalog;
    io.to(room.code).emit('game-started', { songs: room.songs, currentSongIndex: 0 });
    room.players.forEach((p) => {
      if (p.role !== 'master' && p.card) io.to(p.id).emit('your-card', p.card);
    });
    if (callback) callback({ ok: true });
    console.log(`Game started in ${room.code} with ${room.songs.length} songs`);
  });

  /* Repetir la partida con la MISMA sala y el mismo catálogo: cartones
     nuevos, índice en 0 y marcas limpias. Sin esto el host tenía que crear
     otra sala y volver a repartir el código a todo el mundo. */
  socket.on('restart-game', (callback) => {
    const ack = typeof callback === 'function' ? callback : () => {};
    if (!pasoLimite(socket, 'empezar', 60_000, 10)) {
      return ack({ error: 'Demasiados intentos: esperá un momento' });
    }
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return ack({ error: 'Solo el host puede reiniciar' });
    if (room.state !== 'playing' || !room.songs || room.songs.length === 0) {
      return ack({ error: 'No hay partida activa para repetir' });
    }

    room.currentSongIndex = 0;
    room.markedSongs = {};
    room.winners = [];
    room.markLog = [];
    room.songStarts = { 0: Date.now() };

    const pool = room.catalog && room.catalog.length > 0 ? room.catalog : room.songs;
    const rows = room.cardRows || 5;
    const cols = room.cardCols || 3;
    const players = room.players.filter((p) => p.role !== 'master');
    const cards = dealCards(pool, players.length, rows, cols);
    players.forEach((p, i) => { p.card = cards[i] || null; });

    // Como al inicio: se reproduce solo la unión de los cartones nuevos.
    const union = unionOfCards(cards);
    if (union.length > 0) room.songs = shuffle(union);

    io.to(room.code).emit('game-started', {
      songs: room.songs,
      currentSongIndex: 0,
      restarted: true,
    });
    room.players.forEach((p) => {
      if (p.role === 'master') return;
      if (p.card) io.to(p.id).emit('your-card', p.card);
      io.to(p.id).emit('your-marks', []);
    });
    ack({ ok: true });
    console.log(`Game restarted in ${room.code} with ${room.songs.length} songs`);
  });

  /* El cliente pide el estado cuando monta la vista de juego: así no se
     pierde el cartón si `your-card` llegó antes de que hubiera escucha
     (navigate ya no monta la vista de forma síncrona con View Transitions). */
  socket.on('sync-game', () => {
    const room = rooms.get(socket.roomCode);
    if (!room || room.state !== 'playing') return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;
    io.to(socket.id).emit('game-started', { songs: room.songs, currentSongIndex: room.currentSongIndex });
    if (player.card) io.to(socket.id).emit('your-card', player.card);
    io.to(socket.id).emit('your-marks', marcasDe(room, player));
    /* Si la partida ya tiene ganador, el que vuelve no se pierde la
       pantalla de victoria (el evento bingo-won es de una sola vez). */
    if (room.winners.length > 0) {
      io.to(socket.id).emit('bingo-won', room.winners[room.winners.length - 1]);
    }
  });
  socket.on('next-song', (callback) => {
    /* El ack SIEMPRE se contesta: si no, la promesa del cliente queda
       colgada para siempre (le pasaba a cualquier no-host). */
    const ack = typeof callback === 'function' ? callback : () => {};
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return ack({ error: 'Solo el host puede avanzar' });
    if (room.currentSongIndex < room.songs.length - 1) room.currentSongIndex++; // tope: no se pasa del final
    if (!room.songStarts) room.songStarts = {};
    room.songStarts[room.currentSongIndex] = Date.now();
    io.to(room.code).emit('song-changed', { currentSongIndex: room.currentSongIndex });
    ack({ currentSongIndex: room.currentSongIndex });
  });

  socket.on('prev-song', (callback) => {
    const ack = typeof callback === 'function' ? callback : () => {};
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return ack({ error: 'Solo el host puede retroceder' });
    if (room.currentSongIndex > 0) room.currentSongIndex--;
    if (!room.songStarts) room.songStarts = {};
    room.songStarts[room.currentSongIndex] = Date.now();
    io.to(room.code).emit('song-changed', { currentSongIndex: room.currentSongIndex });
    ack({ currentSongIndex: room.currentSongIndex });
  });

  socket.on('mark-cell', ({ row, col }) => {
    if (!pasoLimite(socket, 'marcar', 1000, 60)) return;
    const room = rooms.get(socket.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player || !player.card) return;
    if (!Number.isInteger(row) || !Number.isInteger(col)) return;
    if (row < 0 || row >= player.card.rows || col < 0 || col >= player.card.cols) return;

    const key = `${player.token}-${row}-${col}`;
    if (!room.markedSongs) room.markedSongs = {};
    const yaEstaba = !!room.markedSongs[key];

    if (yaEstaba) {
      // Des-tachar siempre está permitido, así se puede corregir un error.
      delete room.markedSongs[key];
    } else {
      // Sólo se tacha si esa canción es la que está sonando ahora.
      const sonando = room.songs[room.currentSongIndex];
      const celda = player.card.grid?.[row]?.[col];
      if (!mismoTema(sonando, celda)) return;
      room.markedSongs[key] = { playerId: socket.id, row, col };
    }

    const marked = !!room.markedSongs[key];
    if (marked) {
      if (!room.markLog) room.markLog = [];
      if (room.markLog.length < 5000) {
        room.markLog.push({ name: player.name || 'Jugador', song: room.currentSongIndex, t: Date.now() });
      }
    }
    io.to(room.code).emit('cell-marked', {
      playerId: socket.id,
      playerName: player.name || 'Jugador',
      row, col, marked,
    });

    if (marked) {
      const playerMarks = {};
      for (const k of Object.keys(room.markedSongs)) {
        if (k.startsWith(`${player.token}-`)) {
          const partes = k.split('-');
          playerMarks[`${partes[partes.length - 2]}-${partes[partes.length - 1]}`] = true;
        }
      }
      const result = checkBingo(playerMarks, player.card.rows, player.card.cols);
      const yaGano = room.winners.find((w) => w.uid === player.token);
      if (result && !yaGano) {
        const winner = { playerId: socket.id, uid: player.token, playerName: player.name, type: result.type, detail: result.detail };
        room.winners.push(winner);
        /* El payload viaja con stats: cada pantalla final las pinta. */
        winner.stats = estadisticasSala(room);
        io.to(room.code).emit('bingo-won', winner);
        console.log(`BINGO! ${player.name} - ${result.type} (${result.detail}) in ${room.code}`);
      }
    }
  });

  socket.on('disconnect', () => {
    const room = rooms.get(socket.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    // El asiento se conserva (con sus marcas): si vuelve con su token, retoma el lugar.
    if (player) player.connected = false;

    // Si se va el host, alguien que siga conectado toma el mando.
    if (socket.id === room.masterId) {
      const nuevo = room.players.find((p) => p.connected !== false && p.id !== socket.id);
      if (nuevo) {
        room.masterId = nuevo.id;
        nuevo.role = 'master';
        if (player) player.role = 'player';
        io.to(room.code).emit('new-master', { playerId: nuevo.id, playerName: nuevo.name });
      }
    }

    const vivos = room.players.filter((p) => p.connected !== false);
    if (vivos.length === 0) {
      // Gracia: un corte de red no debería tirar abajo la sala entera.
      // Si en 60s nadie vuelve, recién ahí se borra.
      if (room.vacioTimer) return;
      room.vacioTimer = setTimeout(() => {
        const ahora = rooms.get(room.code);
        if (ahora && ahora.players.every((p) => p.connected === false)) {
          rooms.delete(room.code);
          console.log(`Room ${room.code} deleted (empty)`);
        }
      }, 60000);
    } else {
      io.to(room.code).emit('room-update', sanitizeRoom(room));
    }
    console.log(`Disconnected: ${socket.id}`);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Music Bingo server running on http://0.0.0.0:${PORT}`);
  checkTools().then((tools) => {
    console.log(`yt-dlp: ${tools.ytdlp || 'NO ENCONTRADO (revisar PATH, bin o YT_DLP_BIN)'}`);
    console.log(`ffmpeg: ${tools.ffmpeg || 'NO ENCONTRADO (revisar PATH o YT_FFMPEG_BIN)'}`);
  });
});
