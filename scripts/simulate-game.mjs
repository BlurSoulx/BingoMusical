/**
 * Simulación de una partida ONLINE con N jugadores contra el backend local.
 *
 *   node scripts/simulate-game.mjs            -> http://localhost:3001
 *   SIM_URL=... SIM_N=12 node scripts/simulate-game.mjs
 *
 * No toca la UI: habla el mismo protocolo socket que usa el cliente
 * (create-room / join-room / start-game / next-song / mark-cell).
 * Sirve para ver qué aguanta el servidor y qué se rompe cuando hay
 * mucha gente a la vez.
 */
import { io } from 'socket.io-client';

const URL = process.env.SIM_URL || 'http://localhost:3001';
const N = Number(process.env.SIM_N || 10); // jugadores en total (1 host + N-1)
const ROWS = 5;
const COLS = 3;
const ESPERA = 4000;

const hallazgos = [];
const nota = (cat, estado, msg) => {
  hallazgos.push({ cat, estado, msg });
  const tag = estado === 'OK' ? '  OK ' : estado === 'NOTA' ? ' NOTA' : ' FALLA';
  console.log(`${tag} [${cat}] ${msg}`);
};

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function conTimeout(promesa, ms, etiqueta) {
  return Promise.race([
    promesa,
    esperar(ms).then(() => { throw new Error(`Timeout: ${etiqueta}`); }),
  ]);
}

function conectar(nombre) {
  const s = io(URL, { transports: ['websocket'], reconnection: false });
  s.nombre = nombre;
  s.eventos = {};
  s.onAny((ev, ...args) => {
    (s.eventos[ev] ||= []).push(args);
  });
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`No conectó ${nombre}`)), ESPERA);
    s.once('connect', () => { clearTimeout(t); resolve(s); });
    s.once('connect_error', (e) => { clearTimeout(t); reject(e); });
  });
}

const emitCb = (s, ev, data) =>
  conTimeout(
    new Promise((res) => (data === undefined ? s.emit(ev, res) : s.emit(ev, data, res))),
    ESPERA,
    `${ev} de ${s.nombre}`
  );
const emitFire = (s, ev, data) => s.emit(ev, data);

const ultimos = (s, ev) => (s.eventos[ev] || []).slice(-1)[0];
const cuenta = (s, ev) => (s.eventos[ev] || []).length;

/** Canciones sintéticas: el reparto sólo necesita identidad estable. */
function catalogo(cant) {
  return Array.from({ length: cant }, (_, i) => ({
    id: `s${i + 1}`,
    title: `Canción ${i + 1}`,
    artist: `Artista ${i + 1}`,
  }));
}

async function main() {
  console.log(`\n=== Simulación de partida: ${N} jugadores contra ${URL} ===\n`);

  // ── 1. Conexión y sala ────────────────────────────────────────────────
  const clientes = [];
  for (let i = 0; i < N; i++) clientes.push(await conectar(i === 0 ? 'Facu' : `Jugador ${i}`));
  nota('conexión', 'OK', `${N} clientes conectados`);

  const host = clientes[0];
  const creada = await emitCb(host, 'create-room', { playerName: 'Facu', settings: {} });
  if (creada.error) return nota('sala', 'FALLA', `create-room: ${creada.error}`);
  const codigo = creada.code;
  host.token = creada.token;
  nota('sala', host.token ? 'OK' : 'FALLA', `sala creada: ${codigo} · token del host ${host.token ? 'entregado' : 'FALTANTE'}`);

  for (let i = 1; i < N; i++) {
    const r = await emitCb(clientes[i], 'join-room', { code: codigo, playerName: clientes[i].nombre });
    if (r.error) nota('sala', 'FALLA', `${clientes[i].nombre} no pudo entrar: ${r.error}`);
    else clientes[i].token = r.token;
  }
  await esperar(500);
  const vistaHost = ultimos(host, 'room-update');
  const cantidad = vistaHost ? vistaHost[0].players.length : -1;
  nota('sala', cantidad === N ? 'OK' : 'FALLA', `el host ve ${cantidad} jugadores (esperaba ${N})`);
  const conToken = clientes.filter((c) => c.token).length;
  nota('sala', conToken === N ? 'OK' : 'FALLA', `${conToken} de ${N} jugadores recibieron token`);

  // ── 2. Reparto ────────────────────────────────────────────────────────
  const songs = catalogo(120);
  const arranque = await emitCb(host, 'start-game', { songs, cardRows: ROWS, cardCols: COLS });
  if (!arranque || arranque.error) return nota('reparto', 'FALLA', `start-game: ${JSON.stringify(arranque)}`);
  await esperar(700);

  const gs = ultimos(host, 'game-started');
  const canciones = gs ? gs[0].songs : [];
  nota('reparto', canciones.length > 0 ? 'OK' : 'FALLA', `la partida tiene ${canciones.length} canciones (catálogo de ${songs.length})`);
  nota('reparto', cuenta(host, 'your-card') === 0 ? 'OK' : 'FALLA', `el host recibió ${cuenta(host, 'your-card')} cartón (debe ser 0)`);

  const cartones = [];
  for (let i = 1; i < N; i++) {
    const c = ultimos(clientes[i], 'your-card');
    if (!c) nota('reparto', 'FALLA', `${clientes[i].nombre} no recibió cartón`);
    else cartones.push({ jugador: clientes[i], carton: c[0] });
  }
  nota('reparto', cartones.length === N - 1 ? 'OK' : 'FALLA', `${cartones.length} de ${N - 1} jugadores recibieron cartón`);

  let celdasMalas = 0, repetidas = 0;
  for (const { carton } of cartones) {
    if (!carton.grid || carton.grid.length !== ROWS) { celdasMalas++; continue; }
    const vistos = new Set();
    for (const fila of carton.grid) {
      if (!fila || fila.length !== COLS) { celdasMalas++; continue; }
      for (const s of fila) {
        const k = s && s.id != null ? s.id : JSON.stringify(s);
        if (vistos.has(k)) repetidas++;
        vistos.add(k);
      }
    }
  }
  nota('reparto', celdasMalas === 0 ? 'OK' : 'FALLA', `${celdasMalas} cartones con celdas incompletas`);
  nota('reparto', repetidas === 0 ? 'OK' : 'FALLA', `${repetidas} canciones repetidas dentro de un cartón`);

  const idsEnCartones = new Set();
  for (const { carton } of cartones) for (const fila of carton.grid) for (const s of fila) if (s && s.id != null) idsEnCartones.add(s.id);
  const sinCarton = canciones.filter((s) => !idsEnCartones.has(s.id));
  nota('reparto', sinCarton.length === 0 ? 'OK' : 'NOTA', `${sinCarton.length} canciones reproducidas sin tenerlas nadie`);

  // ── 3. Juego legítimo: avanzar y marcar lo que corresponde ────────────
  const marcasPorCliente = new Map(clientes.map((c) => [c, []]));
  for (const c of clientes) c.on('cell-marked', (m) => marcasPorCliente.get(c).push(m));

  const marcaron = [];
  let avanzadas = 0, marcasLegitimas = 0;
  for (let paso = 0; paso < 40 && marcasLegitimas < 12; paso++) {
    const r = await emitCb(host, 'next-song', undefined);
    if (!r || r.currentSongIndex == null) break;
    avanzadas++;
    await esperar(120);
    const actual = canciones[r.currentSongIndex];
    if (!actual) break;
    for (const { jugador, carton } of cartones) {
      for (let fila = 0; fila < ROWS; fila++) {
        for (let col = 0; col < COLS; col++) {
          const s = carton.grid[fila][col];
          if (s && s.id === actual.id) {
            emitFire(jugador, 'mark-cell', { row: fila, col });
            marcasLegitimas++;
            if (!marcaron.includes(jugador)) marcaron.push(jugador);
          }
        }
      }
    }
    await esperar(180);
  }
  await esperar(600);
  nota('juego', marcasLegitimas > 0 ? 'OK' : 'FALLA', `el host avanzó ${avanzadas} canciones y se marcaron ${marcasLegitimas} celdas legítimas`);

  const conteos = clientes.map((c) => cuenta(c, 'cell-marked'));
  const mismo = conteos.every((x) => x === conteos[0]);
  nota('juego', mismo ? 'OK' : 'FALLA', `cell-marked recibidos por cliente: ${conteos.join('/')}${mismo ? '' : ' (DESYNC)'}`);
  const firmas = clientes.map((c) => JSON.stringify((c.eventos['cell-marked'] || []).map((m) => `${m.playerName}:${m.row}x${m.col}:${m.marked}`)));
  const mismoFlujo = firmas.every((f) => f === firmas[0]);
  nota('juego', mismoFlujo ? 'OK' : 'FALLA', mismoFlujo ? 'todos los clientes ven el mismo flujo de marcas' : 'los clientes ven flujos de marcas DISTINTOS');

  // ── 4. Trampa: marcar toda la carta de una, en una sala LIMPIA ───────
  const tramposo = await conectar('Tramposo');
  const hostTrampa = await conectar('HostTrampa');
  const salaTrampa = await emitCb(hostTrampa, 'create-room', { playerName: 'HostTrampa', settings: {} });
  await emitCb(tramposo, 'join-room', { code: salaTrampa.code, playerName: 'Tramposo' });
  await emitCb(hostTrampa, 'start-game', { songs: catalogo(60), cardRows: ROWS, cardCols: COLS });
  await esperar(700);
  const cartonTrampa = ultimos(tramposo, 'your-card');
  if (!cartonTrampa) {
    nota('seguridad', 'FALLA', 'el tramposo no recibió cartón en la sala limpia');
  } else {
    const antes = cuenta(tramposo, 'bingo-won');
    for (let fila = 0; fila < ROWS; fila++) {
      for (let col = 0; col < COLS; col++) emitFire(tramposo, 'mark-cell', { row: fila, col });
    }
    await esperar(900);
    const gano = cuenta(tramposo, 'bingo-won') > antes;
    nota('seguridad', gano ? 'FALLA' : 'OK',
      gano
        ? 'TRAMPA: marcó el cartón entero de una y el servidor le dio BINGO (no valida la canción sonando)'
        : 'el servidor rechazó tachar sin que la canción corresponda');

    // ...y la celda SÍ correspondiente tiene que pasar
    const sonando = (ultimos(tramposo, 'game-started') || [{ songs: [] }])[0].songs;
    const idx = (ultimos(hostTrampa, 'song-changed') || [{ currentSongIndex: 0 }])[0].currentSongIndex;
    const actual = sonando[idx];
    const g = cartonTrampa[0].grid;
    let donde = null;
    for (let f = 0; f < ROWS && !donde; f++) for (let cc = 0; cc < COLS && !donde; cc++) if (g[f][cc] && actual && g[f][cc].id === actual.id) donde = { f, cc };
    if (donde) {
      const antesOk = cuenta(tramposo, 'cell-marked');
      emitFire(tramposo, 'mark-cell', { row: donde.f, col: donde.cc });
      await esperar(600);
      const llego = cuenta(tramposo, 'cell-marked') > antesOk;
      nota('seguridad', llego ? 'OK' : 'FALLA', llego ? 'la celda que corresponde sí se tacha' : 'la celda que corresponde NO se tacha (rompería el juego normal)');
    }
  }

  // ── 5. Un jugador sin host intenta avanzar la canción ────────────────
  const idxAntes = (ultimos(host, 'song-changed') || [{}])[0].currentSongIndex;
  emitFire(clientes[6], 'next-song', undefined);
  await esperar(600);
  const idxDespues = (ultimos(host, 'song-changed') || [{}])[0].currentSongIndex;
  nota('seguridad', idxAntes === idxDespues ? 'OK' : 'FALLA',
    idxAntes === idxDespues ? 'un jugador intentó avanzar la canción y el servidor lo ignoró' : `un jugador avanzó la canción (${idxAntes} -> ${idxDespues})`);

  // ── 6. Entradas basura ────────────────────────────────────────────────
  const antesMalas = cuenta(clientes[6], 'bingo-won');
  emitFire(clientes[6], 'mark-cell', { row: -5, col: -5 });
  emitFire(clientes[6], 'mark-cell', { row: 'abc', col: null });
  emitFire(clientes[6], 'mark-cell', { row: 9999, col: 9999 });
  emitFire(clientes[6], 'mark-cell', {});
  await esperar(700);
  const ganoBasura = cuenta(clientes[6], 'bingo-won') > antesMalas;
  const sigueVivo = host.connected;
  nota('seguridad', !ganoBasura && sigueVivo ? 'OK' : 'FALLA',
    `entradas inválidas: bingo fals${ganoBasura ? 'O (falso positivo)' : 'o'}, servidor ${sigueVivo ? 'sigue vivo' : 'SE CAYÓ'}`);

  tramposo.disconnect(); hostTrampa.disconnect();

  // ── 7. Reconexión a mitad de partida (con token) ─────────────────────
  const caido = marcaron[0] || clientes[3];
  const nombreCaido = caido.nombre;
  const tokenCaido = caido.token;
  const marcasAntes = marcaron.includes(caido) ? 1 : 0;
  caido.disconnect();
  await esperar(900);
  const reconectado = await conectar(nombreCaido);
  const rRe = await emitCb(reconectado, 'join-room', { code: codigo, playerName: nombreCaido, token: tokenCaido });
  await esperar(1000);
  const rechazado = !!rRe.error;
  nota('reconexión', !rechazado ? 'OK' : 'FALLA',
    rechazado
      ? `reconectar con token: RECHAZADO con "${rRe.error}" → el jugador queda fuera`
      : `reconectar con token: aceptado (rol que devuelve el servidor: ${rRe.role})`);
  nota('reconexión', cuenta(reconectado, 'game-started') > 0 && cuenta(reconectado, 'your-card') > 0 ? 'OK' : 'FALLA',
    `al volver recibió game-started=${cuenta(reconectado, 'game-started') > 0}, your-card=${cuenta(reconectado, 'your-card') > 0}`);
  const marcasVuelta = (ultimos(reconectado, 'your-marks') || [[]])[0];
  nota('reconexión', marcasAntes === 0 ? 'NOTA' : Array.isArray(marcasVuelta) && marcasVuelta.length > 0 ? 'OK' : 'FALLA',
    marcasAntes === 0
      ? 'este jugador no tenía marcas, no se pudo medir la resincronización'
      : `your-marks devolvió ${Array.isArray(marcasVuelta) ? marcasVuelta.length : 0} celdas (tenía ${marcasAntes}) → ${
          Array.isArray(marcasVuelta) && marcasVuelta.length > 0 ? 'las marcas vuelven' : 'LAS MARCAS SE PIERDEN'
        }`);
  if (!rechazado) reconectado.disconnect();

  // ── 8. El host se va ─────────────────────────────────────────────────
  const observador = clientes[4];
  const antesHost = cuenta(observador, 'new-master');
  host.disconnect();
  await esperar(1000);
  const hayNuevo = cuenta(observador, 'new-master') > antesHost;
  const nuevoNombre = hayNuevo ? (observador.eventos['new-master'].slice(-1)[0][0] || {}).playerName : null;
  const mando = clientes.find((x) => x.nombre === nuevoNombre && x.connected);
  const rAvance = hayNuevo && mando ? await emitCb(mando, 'next-song', undefined) : null;
  await esperar(500);
  nota('host', hayNuevo && rAvance && rAvance.currentSongIndex != null ? 'OK' : 'FALLA',
    hayNuevo
      ? `el host se fue → nuevo host: ${nuevoNombre}. ${rAvance && rAvance.currentSongIndex != null ? 'El nuevo host pudo avanzar la canción.' : 'Pero el nuevo host NO pudo avanzar.'}`
      : 'el host se fue y nadie recibió new-master (la sala queda sin mando)');

  // ── 9. Desborde del índice de canciones ─────────────────────────────
  let desborde = null;
  const avanzador = mando || observador;
  for (let i = 0; i < canciones.length + 5; i++) emitFire(avanzador, 'next-song', undefined);
  await esperar(1500);
  try { const r = await emitCb(avanzador, 'next-song', undefined); desborde = r && r.currentSongIndex; } catch { desborde = -1; }
  const tope = canciones.length - 1;
  nota('juego', desborde === tope ? 'OK' : 'FALLA',
    desborde == null ? 'no se pudo medir el desborde'
      : `next-song repetido deja el índice en ${desborde} con ${canciones.length} canciones (tope esperado ${tope}) → ${
          desborde === tope ? 'está topeado' : desborde > tope ? 'SE PASA DEL FINAL' : 'no llegó al final'
        }`);

  // 🏁 9b. Victoria: bingo-won se ve en todos y también al reconectar
  // Sala aparte con 15 canciones (todos los cartones idénticos).
  const vicHost = await conectar('VicHost');
  const vic = [];
  for (let i = 0; i < 3; i++) vic.push(await conectar('Vic ' + i));
  const vicRe = await conectar('VicRe');
  const salaVic = await emitCb(vicHost, 'create-room', { playerName: 'VicHost', settings: {} });
  for (const c of vic) await emitCb(c, 'join-room', { code: salaVic.code, playerName: c.nombre });
  const ackVicRe = await emitCb(vicRe, 'join-room', { code: salaVic.code, playerName: 'VicRe' });
  vicRe.token = ackVicRe && ackVicRe.token;
  await emitCb(vicHost, 'start-game', { songs: catalogo(ROWS * COLS), cardRows: ROWS, cardCols: COLS });
  await esperar(700);

  // VicRe se va ANTES del bingo: es el caso que antes perdía la victoria.
  vicRe.disconnect();
  await esperar(200);

  const gsVic = ultimos(vicHost, 'game-started');
  const songsVic = gsVic ? gsVic[0].songs : [];
  const evtCarton = ultimos(vic[0], 'your-card');
  const cartonVic = evtCarton ? evtCarton[0] : null;
  // Gana quien complete una LÍNEA, y solo se puede tachar la canción que
  // suena: hay que avanzar la partida hasta cubrir la fila 0 entera.
  const fila = cartonVic ? cartonVic.grid[0].map((celda) => celda.id) : [];
  const colDe = new Map(fila.map((id, col) => [id, col]));
  let marcadas = 0;
  let idxActual = 0;
  const marcarSiCorresponde = () => {
    const actual = songsVic[idxActual];
    if (!actual || !colDe.has(actual.id)) return false;
    emitFire(vic[0], 'mark-cell', { row: 0, col: colDe.get(actual.id) });
    return true;
  };
  if (marcarSiCorresponde()) marcadas++;
  for (let i = 0; i < songsVic.length && marcadas < fila.length; i++) {
    const ack = await emitCb(vicHost, 'next-song');
    if (!ack || typeof ack.currentSongIndex !== 'number' || ack.currentSongIndex === idxActual) break;
    idxActual = ack.currentSongIndex;
    await esperar(150);
    if (marcarSiCorresponde()) marcadas++;
  }
  await esperar(500);


  const bingoA = vic.filter((c) => !!ultimos(c, 'bingo-won')).length;
  // ultimos() devuelve el array de args del onAny: [payload].
  const ganador = vic
    .map((c) => ultimos(c, 'bingo-won'))
    .filter((args) => args && args.length > 0)
    .map((args) => args[0].playerName)[0];
  const victoriaOk = bingoA === vic.length && ganador === 'Vic 0';

  // Las estadísticas viajan DENTRO del bingo-won: si no, la pantalla
  // final se queda sin números y nadie se da cuenta hasta jugarla.
  const payloadVic = vic.map((c) => ultimos(c, 'bingo-won')).find((a) => a && a.length > 0);
  const stats = payloadVic ? payloadVic[0].stats : null;
  const statsOk = !!stats
    && Number.isFinite(stats.songsPlayed) && stats.songsPlayed > 0
    && Number.isFinite(stats.marks) && stats.marks >= marcadas
    && Number.isFinite(stats.avgReactionMs) && stats.avgReactionMs > 0
    && Array.isArray(stats.top) && stats.top.length > 0;
  nota(
    'victoria',
    statsOk ? 'OK' : 'FALLA',
    statsOk
      ? `el payload trae stats: ${stats.marks} marcas, top ${stats.top.length} jugador${stats.top.length > 1 ? 'es' : ''}, reacción promedio ${Math.round(stats.avgReactionMs / 100) / 10}s`
      : `bingo-won vino SIN stats: ${JSON.stringify(stats)}`,
  );
  nota(
    'victoria',
    victoriaOk ? 'OK' : 'FALLA',
    victoriaOk
      ? `todos los conectados ven la victoria (${bingoA}/${vic.length}) y el ganador es ${ganador || 'nadie'}`
      : `bingo-won vino a ${bingoA}/${vic.length} clientes y el ganador fue ${ganador || 'nadie'}`,
  );

  // Reconectar después del bingo: el sync-game debe reponer la victoria.
  const vicRe2 = await conectar('VicRe');
  await emitCb(vicRe2, 'join-room', { code: salaVic.code, playerName: 'VicRe', token: vicRe.token });
  await esperar(500);
  const bingoRe = ultimos(vicRe2, 'bingo-won');
  nota(
    'victoria',
    bingoRe ? 'OK' : 'FALLA',
    bingoRe
      ? 'el que se reconecta después del bingo recibe bingo-won'
      : 'bingo-won no llegó al reconectar: esa persona no vería la pantalla de victoria',
  );

  // 🔁 9c. El host repite la partida: índice 0, cartones nuevos y sin ganador.
  const antesSync = cuenta(vic[1], 'bingo-won');
  const ackReinit = await emitCb(vicHost, 'restart-game');
  await esperar(700);
  const argsReinit = ultimos(vicHost, 'game-started');
  const argsCarton = ultimos(vic[1], 'your-card');
  const argsMarcas = ultimos(vic[1], 'your-marks');
  const idxReinit = argsReinit ? argsReinit[0].currentSongIndex : -1;
  const flagReinit = argsReinit ? argsReinit[0].restarted === true : false;
  const cartonNuevo = !!(argsCarton && argsCarton[0]);
  const marcasVacias = !!(argsMarcas && Array.isArray(argsMarcas[0]) && argsMarcas[0].length === 0);
  const reinicioOk = ackReinit && !ackReinit.error && idxReinit === 0 && flagReinit && cartonNuevo && marcasVacias;
  nota(
    'reinicio',
    reinicioOk ? 'OK' : 'FALLA',
    reinicioOk
      ? 'restart-game: índice en 0, restarted=true, cartón nuevo y marcas vacías'
      : `restart-game mal: ack=${JSON.stringify(ackReinit)} idx=${idxReinit} restarted=${flagReinit} cartón=${cartonNuevo} marcas=${marcasVacias}`,
  );

  // Si sigue habiendo ganador viejo, sync-game le volvería a mandar el
  // bingo-won y el jugador se quedaría en la pantalla de victoria.
  emitFire(vic[1], 'sync-game'); // sync-game no tiene ack
  await esperar(500);
  const despuesSync = cuenta(vic[1], 'bingo-won');
  nota(
    'reinicio',
    despuesSync === antesSync ? 'OK' : 'FALLA',
    despuesSync === antesSync
      ? 'tras reiniciar, sync-game ya no reenvía el ganador viejo'
      : `sync-game reenvió bingo-won otra vez (${antesSync} → ${despuesSync})`,
  );

  // ── 10. Ráfaga: todos marcan a la vez ───────────────────────────────
  // Sala aparte con exactamente 15 canciones: así TODOS los cartones tienen
  // las mismas y cualquier marca es válida (si no, el servidor la rechaza
  // y el test no mide nada).
  const rafagaHost = await conectar('RafagaHost');
  const rafaga = [];
  for (let i = 0; i < 8; i++) rafaga.push(await conectar('Rafaga ' + i));
  const salaRafaga = await emitCb(rafagaHost, 'create-room', { playerName: 'RafagaHost', settings: {} });
  for (const c of rafaga) await emitCb(c, 'join-room', { code: salaRafaga.code, playerName: c.nombre });
  await emitCb(rafagaHost, 'start-game', { songs: catalogo(ROWS * COLS), cardRows: ROWS, cardCols: COLS });
  await esperar(700);
  const gsRafaga = ultimos(rafagaHost, 'game-started');
  const actualRafaga = gsRafaga ? gsRafaga[0].songs[0] : null;
  // Cada cartón tiene las canciones en distinto orden: cada jugador busca
  // la celda de la canción actual en SU cartón.
  const celdasPorCliente = new Map();
  for (const c of rafaga) {
    const miCarton = ultimos(c, 'your-card');
    let d = null;
    if (miCarton && actualRafaga) {
      for (let f = 0; f < ROWS && !d; f++) {
        for (let cc = 0; cc < COLS && !d; cc++) {
          const celda = miCarton[0].grid[f][cc];
          if (celda && celda.id === actualRafaga.id) d = { f, cc };
        }
      }
    }
    celdasPorCliente.set(c, d);
  }
  const dondeMarcar = [...celdasPorCliente.values()].filter(Boolean).length === rafaga.length ? 'todos' : null;
  const todos = [rafagaHost, ...rafaga];
  if (!dondeMarcar) {
    nota('carga', 'FALLA', 'no se encontró la celda de la canción actual para la ráfaga');
  } else {
    const antesRafaga = todos.map((x) => cuenta(x, 'cell-marked'));
    for (let ronda = 0; ronda < 3; ronda++) {
      for (const x of rafaga) {
        const d = celdasPorCliente.get(x);
        if (d) emitFire(x, 'mark-cell', { row: d.f, col: d.cc });
      }
      await esperar(250);
      for (const x of rafaga) {
        const d = celdasPorCliente.get(x);
        if (d) emitFire(x, 'mark-cell', { row: d.f, col: d.cc }); // des-tacha
      }
      await esperar(250);
    }
    await esperar(1500);
    const despuesRafaga = todos.map((x) => cuenta(x, 'cell-marked'));
    const recibidos = despuesRafaga.map((x, i) => x - antesRafaga[i]);
    const esperados = 6 * rafaga.length; // 8 jugadores × (3 marcas + 3 des-marcas)
    const completo = recibidos.every((x) => x === esperados);
    nota('carga', completo ? 'OK' : 'FALLA',
      'ráfaga de ' + esperados + ' marcas válidas: cada cliente recibió ' + [...new Set(recibidos)].join('/') +
      ' de ' + esperados + (completo ? '' : ' (SE PERDIERON EVENTOS)'));
  }
  rafagaHost.disconnect();
  for (const c of rafaga) c.disconnect();

  // ── 11. Dos jugadores con el mismo nombre ───────────────────────────
  const original = clientes.find((x) => x.connected && x.nombre !== 'Facu') || clientes[5];
  const duplicado = await conectar(original.nombre);
  const rDuplicado = await emitCb(duplicado, 'join-room', { code: codigo, playerName: original.nombre });
  await esperar(700);
  nota('seguridad', rDuplicado.error ? 'OK' : 'FALLA',
    rDuplicado.error
      ? `otro entra con el mismo nombre → rechazado: "${rDuplicado.error}"`
      : `otro entró con el mismo nombre y le tomó el asiento (el original queda fantasma)`);
  duplicado.disconnect();
  await esperar(500);

  // ── 12. ¿El cliente puede reengancharse solo? ───────────────────────
  const flaky = io(URL, { transports: ['websocket'] }); // reconnection: true, como la app real
  await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Flaky no conectó')), ESPERA); flaky.once('connect', () => { clearTimeout(t); res(); }); flaky.once('connect_error', (e) => { clearTimeout(t); rej(e); }); });
  await emitCb(flaky, 'create-room', { playerName: 'Flaky', settings: {} });
  const eventos = [];
  flaky.on('reconnect', () => eventos.push('reconnect-en-socket'));
  flaky.io.on('reconnect', () => eventos.push('reconnect-en-manager'));
  flaky.io.engine.close();
  await esperar(3000);
  nota('reconexión', eventos.length > 0 ? 'OK' : 'FALLA',
    eventos.length ? `al cortarse el transporte se disparó: ${eventos.join(', ')}` : 'NO se disparó ningún evento "reconnect"');
  flaky.disconnect();

  const vivos = clientes.filter((x) => x.connected).length;
  nota('carga', 'NOTA', `quedaron ${vivos} de ${N} clientes conectados tras las pruebas`);

  // ── Reporte ───────────────────────────────────────────────────────────
  const fallas = hallazgos.filter((h) => h.estado === 'FALLA');
  const notas = hallazgos.filter((h) => h.estado === 'NOTA');
  console.log(`\n=== Resumen: ${hallazgos.length - fallas.length - notas.length} OK, ${notas.length} notas, ${fallas.length} fallas ===`);
  for (const f of fallas) console.log(`  FALLA [${f.cat}] ${f.msg}`);
  for (const f of notas) console.log(`  NOTA  [${f.cat}] ${f.msg}`);

  for (const c of clientes) c.disconnect();
  process.exit(0);
}

main().catch((e) => {
  console.error('\nLa simulación se cortó:', e.message);
  process.exit(1);
});
