import { getState, setState } from '../state/appState.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { confirmDialog } from '../components/Confirm.js';
import { nextSong, prevSong, restartGame, onCellMarked, onBingoWon, onGameStarted, disconnect } from '../services/socketService.js';
import * as audio from '../services/audioService.js';
import { playVictory } from '../services/audioEffects.js';
import { showToast } from '../components/Toast.js';
import { icon } from '../components/icons.js';
import { ConnectionBanner } from '../components/ConnectionBanner.js';
import { songAudioUrl, isYtSong, prepare, ytStatus, whenReady } from '../services/ytClient.js';
import { formatElapsed, formatReaction } from '../utils/formatters.js';

export function MasterGameView({ onNavigate }) {
  const cleanups = [];
  const playerMarks = {};
  /* Cuántos tacharon LA canción que está sonando: se limpia al avanzar. */
  let marksThisSong = new Set();

  function updateMarksCount() {
    const n = marksThisSong.size;
    const node = el.querySelector('#marks-count');
    if (!node) return;
    node.hidden = n === 0;
    node.textContent = n === 1
      ? '1 jugador tachó esta canción'
      : `${n} jugadores tacharon esta canción`;
  }
  // Cambia en cada render: cancela los callbacks tardíos de una vista vieja.
  let renderToken = 0;
  let disposed = false;
  /* Cuenta regresiva antes de arrancar: sólo cuando el host acaba de pedir
     empezar (o repetir). Se consume una sola vez. */
  let inicioBloqueado = getState().masterPendingStart === true;
  let timerInicio = null;
  if (inicioBloqueado) setState({ masterPendingStart: false });

  const el = document.createElement('div');
  el.className = 'view game-view';

  async function exitGame() {
    const ok = await confirmDialog({
      title: 'Salir de la partida',
      message: '¿Salir de la partida? Los jugadores quedarán sin host.',
      confirmText: 'Salir',
      danger: true,
    });
    if (!ok) return;
    localStorage.removeItem('bingo-session');
    audio.stop();
    disconnect();
    setState({
      onlineSongs: [],
      onlineCurrentSongIndex: 0,
      onlineRole: null,
      onlineRoomCode: null,
      onlineCard: null,
      onlineMarkedSongs: {},
    });
    onNavigate('home');
  }

  /* Cuenta 3-2-1 y recién ahí arranca el audio de la primera canción. */
  function arrancarCuenta() {
    let n = 3;
    const num = el.querySelector('#countdown-number');
    const btn = el.querySelector('#btn-start-game');
    if (btn) btn.disabled = true;
    if (num) num.textContent = String(n);
    timerInicio = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(timerInicio);
        timerInicio = null;
        inicioBloqueado = false;
        render(); // acá sí arranca el audio
        return;
      }
      if (num) num.textContent = String(n);
    }, 1000);
  }

  function render() {
    // Siempre del estado: si no, "siguiente" no cambiaría la canción en pantalla.
    const { onlineSongs, onlineCurrentSongIndex, onlineRoomCode } = getState();
    const songs = onlineSongs || [];
    const idx = onlineCurrentSongIndex || 0;
    const currentSong = songs[idx];
    const token = ++renderToken;

    if (!currentSong) {
      el.innerHTML = '<div class="now-playing"><p>No hay canciones</p></div>';
      return;
    }

    /* Título de la pestaña: sirve para no perder la ventana en una fiesta
       con un montón de pestañas abiertas. */
    document.title = `${idx + 1}/${songs.length} · Tachados`;

    if (inicioBloqueado) {
      el.innerHTML = `
        <div class="start-countdown">
          <p class="now-playing-label">♪ PREPARADOS</p>
          <div class="countdown-number" id="countdown-number">3</div>
          <p class="text-muted">Los cartones ya están repartidos. Cuando estén todos listos, arrancá.</p>
          <button class="btn btn-primary btn-lg" id="btn-start-game">EMPEZAR EN 3</button>
        </div>
      `;
      el.querySelector('#btn-start-game').addEventListener('click', arrancarCuenta);
      return;
    }

    const audioUrl = songAudioUrl(currentSong);
    const hasAudio = !!audioUrl;

    const marksHtml = Object.keys(playerMarks).length > 0
      ? `<div class="master-marks">
          <h3 class="section-label">Marcas de Jugadores</h3>
          ${Object.values(playerMarks).map((m) => `
            <div class="mark-item ${m.marked ? 'mark-add' : 'mark-remove'}">
              <span>${escapeHtml(m.playerName)}</span>
              <span class="text-muted">${m.marked ? 'marcó' : 'desmarcó'} (${m.row + 1},${m.col + 1})</span>
            </div>
          `).join('')}
        </div>`
      : '';

    el.innerHTML = `
      <div class="now-playing">
        <div style="display:flex;align-items:center;justify-content:center;gap:var(--sp-3);margin-bottom:var(--sp-3);">
          <div class="now-playing-label" style="margin-bottom:0;">🎧 MODO MASTER</div>
          <div style="font-size:var(--text-caption);color:var(--color-secondary);font-family:var(--font-mono);font-weight:700;letter-spacing:0.1em;">SALA: ${onlineRoomCode}</div>
        </div>
        <div class="now-playing-label">♪ NOW PLAYING</div>
        <div class="now-playing-song">${escapeHtml(currentSong.title)}</div>
        <div class="now-playing-artist">${escapeHtml(currentSong.artist)}</div>
        <div class="audio-progress" id="audio-progress">
          <div class="audio-progress-bar" id="audio-progress-bar"></div>
        </div>
        <div class="game-controls">
          <button class="ctrl-btn" id="btn-prev" aria-label="Canción anterior">${icon('arrowLeft', { size: 22 })}</button>
          <button class="ctrl-btn ctrl-btn--play" id="btn-play-pause" aria-label="Reproducir">${icon('play', { size: 26 })}</button>
          <button class="ctrl-btn" id="btn-next" aria-label="Canción siguiente">${icon('arrowRight', { size: 22 })}</button>
        </div>
        ${hasAudio ? '<p class="text-muted" id="audio-status" style="font-size:var(--text-caption);margin-top:var(--sp-3);min-height:1em;"></p>' : '<p class="text-muted" style="font-size:var(--text-caption);margin-top:var(--sp-3);">Sin audio disponible</p>'}
        <div class="game-progress">
          <span aria-live="polite">Canción ${idx + 1} / ${songs.length}</span>
        </div>
        <p class="marks-count" id="marks-count" aria-live="polite" hidden></p>
        <button class="btn btn-ghost btn-sm" id="btn-exit" style="margin-top:var(--sp-3);font-size:var(--text-caption);">Salir</button>
      </div>
      ${marksHtml}
    `;

    const playPauseBtn = el.querySelector('#btn-play-pause');
    const progressBar = el.querySelector('#audio-progress-bar');
    const statusEl = el.querySelector('#audio-status');

    if (hasAudio) {
      const onTimeUpdate = (currentTime, duration) => {
        if (progressBar && duration > 0) {
          progressBar.style.width = `${(currentTime / duration) * 100}%`;
        }
      };
      audio.onTimeUpdate(onTimeUpdate);
      cleanups.push(() => audio.onTimeUpdate(null));

      const startPlayback = () => {
        if (disposed || token !== renderToken) return;
        audio.play(audioUrl);
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
        if (statusEl) statusEl.textContent = '';
      };

      const upcoming = songs.slice(idx + 1, idx + 11);

      if (isYtSong(currentSong)) {
        // Prefetch de lo que viene + espera si esta aún se está descargando.
        // La actual primero: si no, y queda fuera del prefetch inicial, nunca se descarga.
        prepare([currentSong.videoId, ...upcoming.map((x) => x.videoId)].filter(Boolean), 4);
        ytStatus([currentSong.videoId]).then((st) => {
          if (disposed || token !== renderToken) return;
          if (st.ready.includes(currentSong.videoId)) {
            startPlayback();
            return;
          }
          if (statusEl) statusEl.textContent = 'Preparando audio…';
          whenReady(currentSong.videoId, {
            onTick: (sec) => {
              if (statusEl && !disposed && token === renderToken) {
                statusEl.textContent = `Preparando audio… ${sec}s`;
              }
            },
          }).then((ok) => {
            if (disposed || token !== renderToken) return;
            if (ok) startPlayback();
            else if (statusEl) statusEl.textContent = 'No se pudo descargar el audio de esta canción.';
          });
        });
      } else {
        startPlayback();
        const urls = upcoming.map((x) => x.previewUrl).filter(Boolean);
        if (urls.length) audio.preload(urls);
      }

      const onEnded = () => {
        marksThisSong.clear();
        nextSong().then((res) => {
          if (res && res.error) return;
          setState({ onlineCurrentSongIndex: res.currentSongIndex });
          audio.stop();
          render();
        });
      };
      audio.onEnd(onEnded);
      cleanups.push(() => audio.onEnd(null));
    }

    playPauseBtn.addEventListener('click', () => {
      if (!hasAudio) return;
      if (audio.isPlaying()) {
        audio.pause();
        playPauseBtn.innerHTML = icon('play', { size: 26 });
      } else {
        audio.play(audioUrl);
        playPauseBtn.innerHTML = icon('pause', { size: 26 });
      }
    });

    el.querySelector('#btn-prev').addEventListener('click', async () => {
      audio.stop();
      marksThisSong.clear();
      const res = await prevSong();
      if (res && res.error) { showToast(res.error, 'error'); return; }
      setState({ onlineCurrentSongIndex: res.currentSongIndex });
      showToast(`Canción ${res.currentSongIndex + 1} de ${songs.length}`);
      render();
    });

    el.querySelector('#btn-next').addEventListener('click', async () => {
      audio.stop();
      marksThisSong.clear();
      const res = await nextSong();
      if (res && res.error) { showToast(res.error, 'error'); return; }
      setState({ onlineCurrentSongIndex: res.currentSongIndex });
      showToast(`Canción ${res.currentSongIndex + 1} de ${songs.length}`);
      render();
    });

    el.querySelector('#btn-exit')?.addEventListener('click', exitGame);
  }

  render();

  /* "JUGAR OTRA VEZ": limpiar marcas locales, cerrar el overlay de
     victoria y volver a la canción 1 con los cartones recién repartidos. */
  cleanups.push(onGameStarted(({ restarted }) => {
    if (!getState().onlineStartedAt) setState({ onlineStartedAt: Date.now() });
    if (!restarted) return;
    Object.keys(playerMarks).forEach((k) => delete playerMarks[k]);
    marksThisSong.clear();
    document.querySelectorAll('.bingo-overlay').forEach((o) => o.remove());
    audio.stop();
    inicioBloqueado = true;
    setState({ onlineCurrentSongIndex: 0, carouselIndex: 0, onlineStartedAt: Date.now() });
    render();
    showToast('Nueva partida · cartones nuevos', 'success');
  }));

  cleanups.push(onCellMarked((data) => {
    playerMarks[`${data.playerId}-${data.row}-${data.col}`] = data;
    if (data.marked) marksThisSong.add(data.playerId);
    else marksThisSong.delete(data.playerId);
    updateMarksCount();
    let marksSection = el.querySelector('.master-marks');
    if (!marksSection) {
      // Primera marca: crear la sección si no existía
      marksSection = document.createElement('div');
      marksSection.className = 'master-marks';
      el.appendChild(marksSection);
    }
    const items = Object.values(playerMarks).slice(-6);
    marksSection.innerHTML = `
      <h3 class="section-label">Marcas de Jugadores</h3>
      ${items.map((m) => `
        <div class="mark-item ${m.marked ? 'mark-add' : 'mark-remove'}">
          <span>${escapeHtml(m.playerName)}</span>
          <span class="text-muted">${m.marked ? 'marcó' : 'desmarcó'} (${m.row + 1},${m.col + 1})</span>
        </div>
      `).join('')}
    `;
  }));

  /* Estadísticas de la partida (las manda el servidor con la victoria). */
  function statsHtml(stats) {
    const fila = (k, v) => `<div class="stat-row"><span>${k}</span><b>${v}</b></div>`;
    const top = Array.isArray(stats.top) && stats.top.length
      ? `<p class="text-muted stat-top">Tacharon más: ${stats.top
          .map((t) => `${escapeHtml(t.name)} (${t.count})`).join(' · ')}</p>`
      : '';
    return `<div class="stat-list">` +
      fila('Canciones jugadas', stats.songsPlayed) +
      fila('Marcas de la sala', stats.marks) +
      fila('Tacharon la que sonaba', stats.marksThisSong) +
      fila('Reacción promedio', formatReaction(stats.avgReactionMs)) +
      `</div>` + top;
  }

  cleanups.push(onBingoWon((winner) => {
    playVictory();
    const overlay = document.createElement('div');
    overlay.className = 'bingo-overlay';
    overlay.innerHTML = `
      <div class="bingo-popup">
        <div class="winner-icon">🏆</div>
        <h2>¡BINGO!</h2>
        <p class="winner-name">${escapeHtml(winner.playerName)}</p>
        <p class="winner-detail">${winner.type === 'bingo' ? 'Cartón completo' : 'Línea en ' + winner.detail}</p>
        ${getState().onlineStartedAt ? `<p class="text-muted">Partida de ${formatElapsed(Date.now() - getState().onlineStartedAt)}</p>` : ''}
        ${winner.stats ? statsHtml(winner.stats) : ''}
        <div class="bingo-actions">
          <button class="btn btn-primary btn-lg" id="btn-restart-bingo">JUGAR OTRA VEZ</button>
          <button class="btn btn-ghost btn-lg" id="btn-close-bingo">CONTINUAR</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#btn-close-bingo').addEventListener('click', () => overlay.remove());
    overlay.querySelector('#btn-restart-bingo').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      const res = await restartGame();
      if (res && res.error) {
        btn.disabled = false;
        showToast(res.error, 'error');
        return;
      }
      // El estado lo repone el listener de `game-started` (restarted).
      overlay.remove();
    });
  }));

  cleanups.push(ConnectionBanner());

  el._cleanup = () => {
    disposed = true;
    if (timerInicio) clearInterval(timerInicio);
    document.title = 'Tachados';
    audio.stop();
    cleanups.forEach((fn) => fn && fn());
  };

  return el;
}
