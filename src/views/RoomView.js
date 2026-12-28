import { getSocket, onRoomUpdate, startGame, updateRoomSettings, onGameStarted, syncGame, onNewMaster, disconnect } from '../services/socketService.js';
import { escapeHtml } from '../utils/escapeHtml.js';
import { confirmDialog } from '../components/Confirm.js';
import { icon } from '../components/icons.js';
import { setState } from '../state/appState.js';
import { buildCatalog } from '../services/spotifyService.js';
import { genres, decades, presets, popularityLevels, mockSongs } from '../data/mockSongs.js';
import { dealCards } from '../utils/bingoGenerator.js';
import { BingoCard } from '../components/BingoCard.js';
import { Dropdown } from '../components/Dropdown.js';
import { showToast } from '../components/Toast.js';

export function RoomView({ onNavigate, params }) {
  const { role, code, room: initialRoom } = params;
  let room = initialRoom;

  const cardSizes = [
    { id: 'small', name: 'Chico · 3×3', rows: 3, cols: 3 },
    { id: 'classic', name: 'Clásico · 3×5', rows: 5, cols: 3 },
    { id: 'big', name: 'Grande · 5×5', rows: 5, cols: 5 },
  ];

  const settings = {
    preset: null,
    // 'playlist' = usa la playlist de YouTube; 'custom' = géneros/décadas
    source: 'playlist',
    youtubePlaylist: '',
    genres: [],
    decades: [],
    popularity: 'mix',
    cardRows: 5,
    cardCols: 3,
  };
  const savedSettings = (initialRoom && initialRoom.settings) || {};
  Object.keys(savedSettings).forEach((k) => {
    if (savedSettings[k] !== undefined) settings[k] = savedSettings[k];
  });

  const el = document.createElement('div');
  el.className = 'view setup-view';
  el.style.alignItems = 'center';

  const cleanups = [];
  const knownIds = new Set((initialRoom.players || []).map((p) => p.id));
  let starting = false;
  /* Cartón de vista previa para el que espera: se genera una sola vez
     (no en cada render, si no cambiaría cada vez que alguien se une). */
  let previewCard = null;
  let previewKey = '';

  function syncSettings() {
    updateRoomSettings({
      source: settings.source,
      youtubePlaylist: settings.youtubePlaylist,
      genres: settings.genres,
      decades: settings.decades,
      popularity: settings.popularity,
      cardRows: settings.cardRows,
      cardCols: settings.cardCols,
    }).catch(() => {});
  }

  function settingsSummary() {
    const s = room.settings || {};
    const parts = [];
    if (s.cardCols && s.cardRows) parts.push(`Cartón ${s.cardCols}×${s.cardRows}`);
    if (s.genres && s.genres.length > 0) parts.push(s.genres.join(' · '));
    if (s.decades && s.decades.length > 0) parts.push(s.decades.join(' · '));
    if (s.popularity) {
      const level = popularityLevels.find((l) => l.id === s.popularity);
      parts.push(level ? level.name : s.popularity);
    }
    return parts;
  }

  function render() {
    const scrollTop = el.scrollTop;
    const isMaster = role === 'master';
    const needed = settings.cardRows * settings.cardCols;
    const summary = settingsSummary();
    el.innerHTML = `
      <div class="setup-header room-header" style="text-align:center;width:100%;">
        <button class="btn btn-ghost btn-icon" id="btn-leave" aria-label="Salir de la sala">${icon('arrowLeft', { size: 20 })}</button>
        <h1>SALA</h1>
        <div style="font-family:var(--font-display);font-size:clamp(2rem,6vw,4rem);font-weight:900;letter-spacing:0.15em;color:var(--color-accent);margin:var(--sp-4) 0;">${code}</div>
        <p class="text-secondary">Compartí este código con los jugadores</p>
        ${isMaster ? `<button class="btn btn-secondary btn-sm" id="btn-share" style="margin-top:var(--sp-3);">COMPARTIR LINK</button>` : ''}
      </div>

      ${isMaster ? `
      <div class="steps" style="width:100%;max-width:400px;">
        <div class="step active"><span class="step-num">1</span> Configura</div>
        <div class="step${room.players.length > 1 ? ' active' : ''}"><span class="step-num">2</span> Invita</div>
        <div class="step"><span class="step-num">3</span> Juega</div>
      </div>
      ` : ''}

      <section class="setup-section" style="width:100%;max-width:400px;">
        <h2 class="section-label">Jugadores (${room.players.filter((p) => p.connected !== false).length})</h2>
        <div id="player-list" style="display:flex;flex-direction:column;gap:var(--sp-2);">
          ${room.players.map((p) => `
            <div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3) var(--sp-4);background:var(--color-surface-raised);border:var(--border-thin);box-shadow:var(--shadow-sm);border-radius:var(--radius-md);${p.connected === false ? 'opacity:.45;' : ''}">
              <span style="width:8px;height:8px;border-radius:50%;background:${p.connected === false ? 'var(--color-text-muted, #6b6b7b)' : p.role === 'master' ? 'var(--color-secondary)' : 'var(--color-success)'};flex-shrink:0;"></span>
              <span style="flex:1;font-weight:600;font-family:var(--font-heading);">${escapeHtml(p.name)}</span>
              ${p.role === 'master' ? '<span style="font-size:var(--text-caption);font-family:var(--font-mono);font-weight:700;color:#000;background:var(--color-secondary);padding:1px 6px;border:var(--border-thin);border-radius:var(--radius-full);">HOST</span>' : ''}
            </div>
          `).join('')}
        </div>
      </section>

      ${isMaster ? `
        <div class="tabs" role="tablist" aria-label="Cómo armar el bingo" style="width:100%;max-width:400px;">
          <button class="tab${settings.source === 'playlist' ? ' is-active' : ''}" type="button" role="tab" data-tab="playlist" aria-selected="${settings.source === 'playlist'}">Playlist</button>
          <button class="tab${settings.source !== 'playlist' ? ' is-active' : ''}" type="button" role="tab" data-tab="custom" aria-selected="${settings.source !== 'playlist'}">Personalizado</button>
        </div>

        <div class="tab-panel" data-panel="playlist" style="width:100%;max-width:400px;"${settings.source === 'playlist' ? '' : ' hidden'}>
          <section class="setup-section">
            <h2 class="section-label">Playlist de YouTube</h2>
            <input type="url" id="yt-playlist" class="nb-input" aria-label="URL de la playlist" placeholder="https://youtube.com/playlist?list=..."
                   inputmode="url" autocomplete="off" spellcheck="false" enterkeyhint="done"
                   value="${settings.youtubePlaylist || ''}" />
            <p class="field-help">El bingo usa esas canciones con audio real. Se van descargando mientras jugás.</p>
            <p class="field-error" id="yt-error" hidden></p>
          </section>
        </div>

        <div class="tab-panel" data-panel="custom" style="width:100%;max-width:400px;"${settings.source === 'playlist' ? ' hidden' : ''}>
          <section class="setup-section">
            <h2 class="section-label">Tipo de Bingo</h2>
            <div class="preset-grid" id="presets" style="grid-template-columns:repeat(2,1fr);">
              ${presets.map((p) => `
                <button class="preset-card${settings.preset === p.id ? ' active' : ''}" data-preset="${p.id}" type="button">
                  <div class="preset-card-icon">${p.icon}</div>
                  <div class="preset-card-name">${p.name}</div>
                </button>
              `).join('')}
            </div>
          </section>

          <section class="setup-section">
            <h2 class="section-label">Géneros</h2>
            <div id="genres"></div>
          </section>

          <section class="setup-section">
            <h2 class="section-label">Décadas</h2>
            <div id="decades"></div>
          </section>

          <section class="setup-section">
            <h2 class="section-label">Popularidad</h2>
            <div class="chip-group" id="popularity">
              ${popularityLevels.map((l) => `
                <button class="chip${settings.popularity === l.id ? ' active' : ''}" data-popularity="${l.id}" type="button">${l.name}</button>
              `).join('')}
            </div>
          </section>

          <section class="setup-section">
            <h2 class="section-label">Tamaño del Cartón</h2>
            <div class="chip-group" id="card-size">
              ${cardSizes.map((s) => `
                <button class="chip${settings.cardRows === s.rows && settings.cardCols === s.cols ? ' active' : ''}" data-rows="${s.rows}" data-cols="${s.cols}" type="button">${s.name}</button>
              `).join('')}
            </div>
          </section>
        </div>

        <section class="setup-section" style="width:100%;max-width:400px;margin-top:var(--sp-4);">
          <button class="btn btn-primary btn-lg" id="btn-start">INICIAR PARTIDA</button>
          <p style="text-align:center;font-family:var(--font-mono);font-size:var(--text-caption);margin-top:var(--sp-2);">Mínimo necesario: ${needed} canciones para un cartón de ${settings.cardCols}×${settings.cardRows}</p>
          <p id="loading-msg" style="text-align:center;color:var(--color-muted);font-size:var(--text-small);margin-top:var(--sp-2);display:none;">Cargando canciones...</p>
          <p id="start-error" class="nb-error" style="display:none;"></p>
        </section>
      ` : `
        ${summary.length > 0 ? `
        <section class="setup-section" style="width:100%;max-width:400px;">
          <h2 class="section-label">La Partida Será</h2>
          <div class="preview-tags" style="justify-content:flex-start;">
            ${summary.map((s) => `<span class="preview-tag">${s}</span>`).join('')}
          </div>
        </section>
        ` : `
        <section class="setup-section" style="width:100%;max-width:400px;text-align:center;">
          <p class="text-muted">El host está configurando la partida…</p>
        </section>
        `}
        <section class="setup-section" style="width:100%;max-width:400px;">
          <h2 class="section-label">Tu cartón</h2>
          <div id="preview-card" class="preview-card"></div>
          <p class="field-help" style="text-align:center;">Vista previa · el cartón real se reparte cuando el host arranca.</p>
        </section>

        <section class="setup-section" style="text-align:center;margin-top:var(--sp-6);">
          <p class="text-muted">Esperando que el host inicie la partida...</p>
          <div style="margin-top:var(--sp-4);width:40px;height:40px;border:3px solid var(--color-border);border-top-color:var(--color-primary);border-radius:50%;animation:spin 1s linear infinite;margin:var(--sp-4) auto 0;"></div>
        </section>
      `}

    `;

    const previewBox = el.querySelector('#preview-card');
    if (previewBox) {
      const cfg = room.settings || settings;
      const rows = Number(cfg.cardRows) || 5;
      const cols = Number(cfg.cardCols) || 3;
      const key = `${rows}x${cols}`;
      if (!previewCard || previewKey !== key) {
        previewCard = dealCards(mockSongs, 1, rows, cols)[0] || null;
        previewKey = key;
      }
      if (previewCard) previewBox.appendChild(BingoCard(previewCard, { label: 'VISTA PREVIA' }));
    }

    if (isMaster) {
      el.querySelectorAll('.tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          settings.source = btn.dataset.tab === 'playlist' ? 'playlist' : 'custom';
          syncSettings();
          render();
        });
      });

      el.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = presets.find((p) => p.id === btn.dataset.preset);
          if (settings.preset === preset.id) {
            settings.preset = null;
            settings.genres = [];
            settings.decades = [];
          } else {
            settings.preset = preset.id;
            settings.genres = [...preset.genres];
            settings.decades = [...preset.decades];
          }
          syncSettings();
          render();
        });
      });

      const genresDrop = Dropdown({
        options: genres.map((g) => ({ value: g, label: g })),
        selected: [...settings.genres],
        multi: true,
        placeholder: 'Todos los géneros',
        onChange: (vals) => {
          settings.genres = vals;
          settings.preset = null;
          syncSettings();
        },
      });
      el.querySelector('#genres').appendChild(genresDrop.el);

      const decadesDrop = Dropdown({
        options: decades.map((d) => ({ value: d, label: d })),
        selected: [...settings.decades],
        multi: true,
        placeholder: 'Todas las décadas',
        onChange: (vals) => {
          settings.decades = vals;
          settings.preset = null;
          syncSettings();
        },
      });
      el.querySelector('#decades').appendChild(decadesDrop.el);

      el.querySelectorAll('[data-popularity]').forEach((btn) => {
        btn.addEventListener('click', () => {
          settings.popularity = btn.dataset.popularity;
          syncSettings();
          render();
        });
      });

      const ytInput = el.querySelector('#yt-playlist');
      const ytError = el.querySelector('#yt-error');
      if (ytInput) {
        ytInput.addEventListener('input', () => {
          const url = ytInput.value.trim();
          settings.youtubePlaylist = url;
          if (url && !/youtube\.com|youtu\.be/.test(url)) {
            ytError.textContent = 'Esa no parece una URL de YouTube.';
            ytError.hidden = false;
          } else {
            ytError.hidden = true;
          }
        });
        ytInput.addEventListener('change', () => syncSettings());
      }

      el.querySelectorAll('#card-size [data-rows]').forEach((btn) => {
        btn.addEventListener('click', () => {
          settings.cardRows = parseInt(btn.dataset.rows, 10);
          settings.cardCols = parseInt(btn.dataset.cols, 10);
          syncSettings();
          render();
        });
      });

      el.querySelector('#btn-start').addEventListener('click', async () => {
        if (starting) return;
        starting = true;
        const msg = el.querySelector('#loading-msg');
        const errEl = el.querySelector('#start-error');
        errEl.style.display = 'none';
        msg.style.display = 'block';
        msg.textContent = 'Buscando canciones...';
        try {
          const songs = await buildCatalog({
            youtubePlaylist: settings.youtubePlaylist,
            source: settings.source,
            genres: settings.genres,
            decades: settings.decades,
            popularity: settings.popularity,
          });
          if (!songs || songs.length < needed) {
            msg.style.display = 'none';
            errEl.textContent = `Solo hay ${songs ? songs.length : 0} canciones para un cartón de ${needed}. Ampliá géneros o décadas, o achicá el cartón.`;
            errEl.style.display = 'block';
            starting = false;
            return;
          }
          msg.textContent = `¡Listo! ${songs.length} canciones. Iniciando partida...`;
          // Antes de emitir: `game-started` puede llegar antes que el ack
          // y la vista de juego montar enseguida. Si falla, se deshace.
          setState({ masterPendingStart: true });
          const rInicio = await startGame(songs, settings.cardRows, settings.cardCols);
          if (rInicio && rInicio.error) setState({ masterPendingStart: false });
          if (rInicio && rInicio.error) throw new Error(rInicio.error);
        } catch (err) {
          msg.style.display = 'none';
          errEl.textContent = 'Error: ' + err.message;
          errEl.style.display = 'block';
          starting = false;
        }
      });
    }

    el.querySelector('#btn-share')?.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}?room=${code}`;
      /* En el celular manda el share del sistema; si no hay (o se cancela),
         copia el link. Si el navegador no deja copiar (contexto no seguro),
         se muestra el link en el toast para que se pueda anotar. */
      if (navigator.share) {
        try {
          await navigator.share({ title: 'Tachados', text: `Entrá al bingo musical · sala ${code}`, url });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      let copiado = false;
      try {
        await navigator.clipboard.writeText(url);
        copiado = true;
      } catch {
        try {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          copiado = document.execCommand('copy');
          ta.remove();
        } catch { /* sin portapapeles */ }
      }
      showToast(copiado ? 'Link copiado · pegalo donde quieras' : url, copiado ? 'success' : 'error');
    });

    el.querySelector('#btn-leave').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Salir de la sala',
        message: '¿Salir de la sala?',
        confirmText: 'Salir',
        danger: true,
      });
      if (!ok) return;
      localStorage.removeItem('bingo-session');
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
    });

    el.scrollTop = scrollTop;
  }

  render();

  cleanups.push(onRoomUpdate((updatedRoom) => {
    const myId = getSocket().id;
    const prev = new Map(room.players.map((p) => [p.id, p.name]));
    const next = new Map(updatedRoom.players.map((p) => [p.id, p.name]));
    for (const [id, name] of next) {
      if (!prev.has(id) && !knownIds.has(id) && id !== myId) showToast(`${name} se unió`, 'success');
      knownIds.add(id);
    }
    for (const [id, name] of prev) {
      if (!next.has(id)) {
        showToast(`${name} salió`);
        knownIds.delete(id);
      }
    }
    room = updatedRoom;
    render();
  }));

  cleanups.push(onGameStarted(({ songs, currentSongIndex }) => {
    setState({
      onlineSongs: songs,
      onlineCurrentSongIndex: currentSongIndex,
      onlineRole: role,
      onlineRoomCode: code,
      onlineMarkedSongs: {},
    });
    onNavigate(role === 'master' ? 'master-game' : 'player-game');
  }));

  cleanups.push(onNewMaster(({ playerId, playerName }) => {
    if (getSocket().id === playerId) {
      showToast('Ahora sos el host', 'success');
      onNavigate('room', { role: 'master', code, room });
    } else {
      showToast(`${playerName || 'Otro jugador'} es el nuevo host`);
    }
  }));

  /* Si el host arrancó la partida mientras esta vista se montaba (navigate
     ya es asincónico con View Transitions), `game-started` se pierde:
     pedir el estado después de suscribirse lo repone. */
  syncGame();

  el._cleanup = () => cleanups.forEach((fn) => fn());

  return el;
}
