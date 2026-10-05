import { getSocket, onRoomUpdate, startGame, onGameStarted, onNewMaster } from '../services/socketService.js';
import { setState } from '../state/appState.js';
import { buildCatalog } from '../services/spotifyService.js';
import { genres, decades, presets, popularityLevels } from '../data/mockSongs.js';

export function RoomView({ onNavigate, params }) {
  const { role, code, room: initialRoom } = params;
  let room = initialRoom;

  const settings = {
    preset: null,
    genres: [],
    decades: [],
    popularity: 'mix',
  };

  const el = document.createElement('div');
  el.className = 'view setup-view';
  el.style.alignItems = 'center';

  const cleanups = [];

  function render() {
    const isMaster = role === 'master';
    el.innerHTML = `
      <div class="setup-header" style="text-align:center;width:100%;">
        <h1>SALA</h1>
        <div style="font-family:var(--font-display);font-size:clamp(2rem,6vw,4rem);font-weight:900;letter-spacing:0.15em;color:var(--color-accent);margin:var(--sp-4) 0;">${code}</div>
        <p class="text-secondary">Compartí este código con los jugadores</p>
      </div>

      <section class="setup-section" style="width:100%;max-width:400px;">
        <h2 class="section-label">Jugadores (${room.players.length})</h2>
        <div id="player-list" style="display:flex;flex-direction:column;gap:var(--sp-2);">
          ${room.players.map((p) => `
            <div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3) var(--sp-4);background:var(--color-surface-raised);border:var(--border-thin);box-shadow:var(--shadow-sm);">
              <span style="width:8px;height:8px;border-radius:50%;background:${p.role === 'master' ? 'var(--color-secondary)' : 'var(--color-success)'};flex-shrink:0;"></span>
              <span style="flex:1;font-weight:600;font-family:var(--font-heading);">${p.name}</span>
              ${p.role === 'master' ? '<span style="font-size:var(--text-caption);font-family:var(--font-mono);font-weight:700;color:#000;background:var(--color-secondary);padding:1px 6px;border:var(--border-thin);">HOST</span>' : ''}
            </div>
          `).join('')}
        </div>
      </section>

      ${isMaster ? `
        <section class="setup-section" style="width:100%;max-width:400px;">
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

        <section class="setup-section" style="width:100%;max-width:400px;">
          <h2 class="section-label">Géneros</h2>
          <div class="chip-group" id="genres">
            ${genres.map((g) => `
              <button class="chip${settings.genres.includes(g) ? ' active' : ''}" data-genre="${g}" type="button">${g}</button>
            `).join('')}
          </div>
        </section>

        <section class="setup-section" style="width:100%;max-width:400px;">
          <h2 class="section-label">Décadas</h2>
          <div class="chip-group" id="decades">
            ${decades.map((d) => `
              <button class="chip${settings.decades.includes(d) ? ' active' : ''}" data-decade="${d}" type="button">${d}</button>
            `).join('')}
          </div>
        </section>

        <section class="setup-section" style="width:100%;max-width:400px;">
          <h2 class="section-label">Popularidad</h2>
          <div class="chip-group" id="popularity">
            ${popularityLevels.map((l) => `
              <button class="chip${settings.popularity === l.id ? ' active' : ''}" data-popularity="${l.id}" type="button">${l.name}</button>
            `).join('')}
          </div>
        </section>

        <section class="setup-section" style="width:100%;max-width:400px;margin-top:var(--sp-4);">
          <button class="btn btn-primary btn-lg" id="btn-start" style="width:100%;">INICIAR PARTIDA</button>
          <p id="loading-msg" style="text-align:center;color:var(--color-muted);font-size:var(--text-small);margin-top:var(--sp-2);display:none;">Cargando canciones...</p>
        </section>
      ` : `
        <section class="setup-section" style="text-align:center;margin-top:var(--sp-6);">
          <p class="text-muted">Esperando que el host inicie la partida...</p>
          <div style="margin-top:var(--sp-4);width:40px;height:40px;border:3px solid var(--color-border);border-top-color:var(--color-primary);border-radius:50%;animation:spin 1s linear infinite;margin:var(--sp-4) auto 0;"></div>
        </section>
      `}
    `;

    if (isMaster) {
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
          render();
        });
      });

      el.querySelectorAll('[data-genre]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const g = btn.dataset.genre;
          const idx = settings.genres.indexOf(g);
          if (idx >= 0) settings.genres.splice(idx, 1);
          else settings.genres.push(g);
          settings.preset = null;
          render();
        });
      });

      el.querySelectorAll('[data-decade]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const d = btn.dataset.decade;
          const idx = settings.decades.indexOf(d);
          if (idx >= 0) settings.decades.splice(idx, 1);
          else settings.decades.push(d);
          settings.preset = null;
          render();
        });
      });

      el.querySelectorAll('[data-popularity]').forEach((btn) => {
        btn.addEventListener('click', () => {
          settings.popularity = btn.dataset.popularity;
          render();
        });
      });

      el.querySelector('#btn-start').addEventListener('click', async () => {
        const msg = el.querySelector('#loading-msg');
        msg.style.display = 'block';
        msg.textContent = 'Buscando canciones...';
        try {
          const songs = await buildCatalog({
            genres: settings.genres,
            decades: settings.decades,
            popularity: settings.popularity,
          });
          msg.textContent = 'Iniciando partida...';
          await startGame(songs);
        } catch (err) {
          msg.textContent = 'Error: ' + err.message;
        }
      });
    }
  }

  render();

  cleanups.push(onRoomUpdate((updatedRoom) => {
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

  cleanups.push(onNewMaster(({ playerId }) => {
    if (getSocket().id === playerId) {
      window.location.reload();
    }
  }));

  el._cleanup = () => cleanups.forEach((fn) => fn());

  return el;
}
