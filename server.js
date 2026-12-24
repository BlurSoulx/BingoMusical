import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { shuffle } from './src/utils/random.js';
import { ytRouter, checkTools } from './ytService.js';

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Fase 2: playlist de YouTube -> mp3 locales (cola con prefetch y caché).
app.use('/api/yt', ytRouter);

const rooms = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function sanitizeRoom(room) {
  return {
    code: room.code,
    masterName: room.masterName,
    players: room.players.map((p) => ({ id: p.id, name: p.name, role: p.role })),
    state: room.state,
    settings: room.settings,
    currentSongIndex: room.currentSongIndex,
    songsCount: room.songs.length,
  };
}

function generateCardForPlayer(songs, rows, cols) {
  const cellsNeeded = rows * cols;
  const available = shuffle(songs);
  const selected = available.slice(0, Math.min(cellsNeeded, available.length));
  while (selected.length < cellsNeeded) selected.push(songs[selected.length % songs.length]);
  const shuffled = shuffle(selected);
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) row.push(shuffled[r * cols + c]);
    grid.push(row);
  }
  return { rows, cols, grid };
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
        title: t.trackName,
        artist: t.artistName,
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

io.on('connection', (socket) => {
  console.log(`Connected: ${socket.id}`);

  socket.on('create-room', ({ playerName, settings }, callback) => {
    let code;
    do { code = generateCode(); } while (rooms.has(code));
    const room = {
      code,
      masterId: socket.id,
      masterName: playerName || 'Master',
      players: [{ id: socket.id, name: playerName || 'Master', role: 'master', card: null }],
      settings: settings || {},
      songs: [],
      currentSongIndex: 0,
      markedSongs: {},
      state: 'waiting',
      winners: [],
    };
    rooms.set(code, room);
    socket.join(code);
    socket.roomCode = code;
    socket.playerRole = 'master';
    callback({ code, room: sanitizeRoom(room) });
    console.log(`Room created: ${code}`);
  });

  socket.on('join-room', ({ code, playerName }, callback) => {
    const room = rooms.get(code?.toUpperCase());
    if (!room) return callback({ error: 'Sala no encontrada' });
    if (room.players.length >= 20) return callback({ error: 'Sala llena' });

    const existingPlayer = room.players.find((p) => p.name === playerName);
    if (existingPlayer) {
      existingPlayer.id = socket.id;
      socket.join(code.toUpperCase());
      socket.roomCode = code.toUpperCase();
      socket.playerRole = existingPlayer.role;
      callback({ code: code.toUpperCase(), room: sanitizeRoom(room) });
      io.to(code.toUpperCase()).emit('room-update', sanitizeRoom(room));
      if (room.state === 'playing') {
        io.to(socket.id).emit('game-started', { songs: room.songs, currentSongIndex: room.currentSongIndex });
        if (existingPlayer.card) io.to(socket.id).emit('your-card', existingPlayer.card);
      }
      console.log(`${playerName} reconnected to ${code.toUpperCase()}`);
      return;
    }

    if (room.state === 'playing') return callback({ error: 'La partida ya comenzó' });
    const player = { id: socket.id, name: playerName || `Jugador ${room.players.length}`, role: 'player', card: null };
    room.players.push(player);
    socket.join(code.toUpperCase());
    socket.roomCode = code.toUpperCase();
    socket.playerRole = 'player';
    callback({ code: code.toUpperCase(), room: sanitizeRoom(room) });
    io.to(code.toUpperCase()).emit('room-update', sanitizeRoom(room));
    console.log(`${player.name} joined ${code.toUpperCase()}`);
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
    room.settings = settings || {};
    io.to(room.code).emit('room-update', sanitizeRoom(room));
    if (callback) callback({ ok: true });
  });

  socket.on('start-game', ({ songs, cardRows, cardCols }, callback) => {
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return;
    room.songs = shuffle(songs || []);
    room.state = 'playing';
    room.currentSongIndex = 0;
    room.markedSongs = {};
    room.winners = [];
    const rows = cardRows || 5;
    const cols = cardCols || 3;
    room.players.forEach((p) => {
      if (p.role !== 'master') p.card = generateCardForPlayer(room.songs, rows, cols);
    });
    io.to(room.code).emit('game-started', { songs: room.songs, currentSongIndex: 0 });
    room.players.forEach((p) => {
      if (p.role !== 'master' && p.card) io.to(p.id).emit('your-card', p.card);
    });
    if (callback) callback({ ok: true });
    console.log(`Game started in ${room.code} with ${room.songs.length} songs`);
  });

  socket.on('next-song', (callback) => {
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return;
    room.currentSongIndex++;
    io.to(room.code).emit('song-changed', { currentSongIndex: room.currentSongIndex });
    if (callback) callback({ currentSongIndex: room.currentSongIndex });
  });

  socket.on('prev-song', (callback) => {
    const room = rooms.get(socket.roomCode);
    if (!room || socket.id !== room.masterId) return;
    if (room.currentSongIndex > 0) room.currentSongIndex--;
    io.to(room.code).emit('song-changed', { currentSongIndex: room.currentSongIndex });
    if (callback) callback({ currentSongIndex: room.currentSongIndex });
  });

  socket.on('mark-cell', ({ row, col }) => {
    const room = rooms.get(socket.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    const key = `${socket.id}-${row}-${col}`;
    if (!room.markedSongs) room.markedSongs = {};
    if (room.markedSongs[key]) {
      delete room.markedSongs[key];
    } else {
      room.markedSongs[key] = { playerId: socket.id, row, col };
    }
    const marked = !!room.markedSongs[key];
    io.to(room.code).emit('cell-marked', {
      playerId: socket.id,
      playerName: player?.name || 'Jugador',
      row, col, marked,
    });

    if (marked && player?.card) {
      const playerMarks = {};
      for (const k of Object.keys(room.markedSongs)) {
        if (k.startsWith(`${socket.id}-`)) {
          const parts = k.split('-');
          playerMarks[`${parts[1]}-${parts[2]}`] = true;
        }
      }
      const result = checkBingo(playerMarks, player.card.rows, player.card.cols);
      if (result && !room.winners.find((w) => w.playerId === socket.id)) {
        const winner = { playerId: socket.id, playerName: player.name, type: result.type, detail: result.detail };
        room.winners.push(winner);
        io.to(room.code).emit('bingo-won', winner);
        console.log(`BINGO! ${player.name} - ${result.type} (${result.detail}) in ${room.code}`);
      }
    }
  });

  socket.on('disconnect', () => {
    const room = rooms.get(socket.roomCode);
    if (!room) return;
    room.players = room.players.filter((p) => p.id !== socket.id);
    if (room.players.length === 0) {
      rooms.delete(room.code);
      console.log(`Room ${room.code} deleted (empty)`);
    } else {
      if (socket.id === room.masterId) {
        const newMaster = room.players.find((p) => p.role === 'master') || room.players[0];
        room.masterId = newMaster.id;
        newMaster.role = 'master';
        io.to(room.code).emit('new-master', { playerId: newMaster.id, playerName: newMaster.name });
      }
      io.to(room.code).emit('room-update', sanitizeRoom(room));
    }
    console.log(`Disconnected: ${socket.id}`);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Music Bingo server running on http://0.0.0.0:${PORT}`);
  checkTools().then((tools) => {
    console.log(`yt-dlp: ${tools.ytdlp || 'NO ENCONTRADO (winget install yt-dlp.yt-dlp)'}`);
    console.log(`ffmpeg: ${tools.ffmpeg || 'NO ENCONTRADO (winget install Gyan.FFmpeg)'}`);
  });
});
