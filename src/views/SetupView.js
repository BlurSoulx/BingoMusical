import { genres, decades, regions, presets, popularityLevels } from '../data/mockSongs.js';
import { Dropdown } from '../components/Dropdown.js';
import { Switch } from '../components/Switch.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/Toast.js';
import { getState, updateSettings } from '../state/appState.js';
import * as audio from '../services/audioService.js';
import { loadPlaylists, removePlaylist } from '../utils/playlistHistory.js';

export function SetupView({ onNavigate }) {
  const { settings } = getState();
  const el = document.createElement('div');
  el.className = 'view setup-view';

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-icon" id="btn-back" aria-label="Volver">${icon('arrowLeft', { size: 20 })}</button>
      <h1>Configurar Bingo</h1>
      <p class="text-secondary">Personaliza tu partida de Music Bingo</p>
    </div>

    <div class="tabs" role="tablist" aria-label="Cómo armar el bingo">
      <button class="tab" type="button" role="tab" data-tab="playlist" aria-selected="false">Playlist</button>
      <button class="tab" type="button" role="tab" data-tab="custom" aria-selected="false">Personalizado</button>
    </div>

    <div class="tab-panel" data-panel="playlist" hidden>
      <section class="setup-section">
        <h2 class="section-label">Playlist de YouTube</h2>
        <input type="url" id="yt-playlist" class="nb-input" aria-label="URL de la playlist" placeholder="https://youtube.com/playlist?list=..."
               inputmode="url" autocomplete="off" spellcheck="false" enterkeyhint="go"
               value="${settings.youtubePlaylist || ''}" />
        <p class="field-help">El bingo usa esas canciones con audio real. Se van descargando mientras jugás.</p>
        <p class="field-error" id="yt-error" hidden></p>

        <div class="playlist-history" id="playlist-history" hidden>
          <span class="section-label">Usadas antes</span>
          <div class="chip-group" id="playlist-history-list"></div>
        </div>
      </section>
      <div class="setup-footer">
        <button class="btn btn-primary btn-lg" id="btn-create-playlist">CREAR BINGO</button>
      </div>
    </div>

    <div class="tab-panel" data-panel="custom">

    <section class="setup-section">
      <h2 class="section-label">Tipo de Bingo</h2>
      <div class="preset-grid" id="presets"></div>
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
      <h2 class="section-label">Región</h2>
      <div id="regions"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Tamaño del Cartón</h2>
      <div class="chip-group" id="sizes"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Cantidad de Cartones</h2>
      <div class="quantity-control">
        <button class="quantity-btn" id="qty-minus">−</button>
        <span class="quantity-value" id="qty-value">${settings.cardCount}</span>
        <button class="quantity-btn" id="qty-plus">+</button>
      </div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Popularidad</h2>
      <div class="chip-group" id="popularity"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Ajustes</h2>
      <div class="switch-list" id="settings-switches"></div>
    </section>

    <div class="setup-footer">
      <button class="btn btn-secondary btn-lg" id="btn-cancel">Cancelar</button>
      <button class="btn btn-primary btn-lg" id="btn-preview">Ver Preview →</button>
    </div>
    </div>
  `;

  // Presets
  const presetsContainer = el.querySelector('#presets');
  presets.forEach((preset) => {
    const card = document.createElement('button');
    card.className = `preset-card${settings.preset === preset.id ? ' active' : ''}`;
    card.type = 'button';
    card.innerHTML = `
      <div class="preset-card-icon">${preset.icon}</div>
      <div class="preset-card-name">${preset.name}</div>
    `;
    card.addEventListener('click', () => {
      updateSettings({
        preset: preset.id,
        genres: [...preset.genres],
        decades: [...preset.decades],
      });
      genresDrop.setValues([...preset.genres]);
      decadesDrop.setValues([...preset.decades]);
      presetsContainer.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
    });
    presetsContainer.appendChild(card);
  });

  // Genres / Decades (dropdowns multi-selección)
  const genresDrop = Dropdown({
    options: genres.map((g) => ({ value: g, label: g })),
    selected: [...settings.genres],
    multi: true,
    placeholder: 'Todos los géneros',
    onChange: (vals) => { settings.genres = vals; },
  });
  el.querySelector('#genres').appendChild(genresDrop.el);

  const decadesDrop = Dropdown({
    options: decades.map((d) => ({ value: d, label: d })),
    selected: [...settings.decades],
    multi: true,
    placeholder: 'Todas las décadas',
    onChange: (vals) => { settings.decades = vals; },
  });
  el.querySelector('#decades').appendChild(decadesDrop.el);

  // Region (dropdown single-select)
  const regionDrop = Dropdown({
    options: regions.map((r) => ({ value: r, label: r })),
    selected: settings.region ? [settings.region] : [],
    multi: false,
    placeholder: 'Todas las regiones',
    onChange: (vals) => { updateSettings({ region: vals[0] || null }); },
  });
  el.querySelector('#regions').appendChild(regionDrop.el);

  // Sizes
  const sizesContainer = el.querySelector('#sizes');
  const sizeOptions = [
    { label: '3×3', rows: 3, cols: 3 },
    { label: '5×3', rows: 5, cols: 3 },
    { label: '5×5', rows: 5, cols: 5 },
  ];
  sizeOptions.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${settings.cardRows === opt.rows && settings.cardCols === opt.cols ? ' active' : ''}`;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      updateSettings({ cardRows: opt.rows, cardCols: opt.cols });
      sizesContainer.querySelectorAll('.chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
    sizesContainer.appendChild(btn);
  });

  // Quantity
  const qtyValue = el.querySelector('#qty-value');
  el.querySelector('#qty-minus').addEventListener('click', () => {
    if (settings.cardCount > 1) {
      updateSettings({ cardCount: settings.cardCount - 1 });
      qtyValue.textContent = settings.cardCount;
    }
  });
  el.querySelector('#qty-plus').addEventListener('click', () => {
    if (settings.cardCount < 100) {
      updateSettings({ cardCount: settings.cardCount + 1 });
      qtyValue.textContent = settings.cardCount;
    }
  });

  // Popularity
  const popContainer = el.querySelector('#popularity');
  popularityLevels.forEach((level) => {
    const chip = document.createElement('button');
    chip.className = `chip${settings.popularity === level.id ? ' active' : ''}`;
    chip.type = 'button';
    chip.textContent = level.name;
    chip.addEventListener('click', () => {
      updateSettings({ popularity: level.id });
      popContainer.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
    });
    popContainer.appendChild(chip);
  });

  // Playlist de YouTube
  const ytInput = el.querySelector('#yt-playlist');
  const ytError = el.querySelector('#yt-error');
  const syncPlaylist = () => {
    const url = ytInput.value.trim();
    updateSettings({ youtubePlaylist: url });
    if (url && !/youtube\.com|youtu\.be/.test(url)) {
      ytError.textContent = 'Esa no parece una URL de YouTube.';
      ytError.hidden = false;
    } else {
      ytError.hidden = true;
    }
  };
  ytInput.addEventListener('input', syncPlaylist);
  ytInput.addEventListener('change', syncPlaylist);

  // Historial: clic en una chip = la carga en el input (y en los settings).
  const historyWrap = el.querySelector('#playlist-history');
  const historyList = el.querySelector('#playlist-history-list');

  function renderHistory() {
    const list = loadPlaylists();
    historyWrap.hidden = list.length === 0;
    historyList.textContent = '';
    list.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'history-row';

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip history-chip';
      chip.title = p.url;
      const label = p.title || shortUrl(p.url);
      chip.innerHTML =
        icon('music', { size: 16 }) +
        '<span class="history-chip-text"></span>' +
        (p.count ? '<span class="history-chip-count">' + p.count + '</span>' : '');
      // El texto va por textContent: la URL/ título no pasa por innerHTML.
      chip.querySelector('.history-chip-text').textContent = label;
      chip.addEventListener('click', () => {
        ytInput.value = p.url;
        syncPlaylist();
        ytInput.focus();
        showToast('Playlist cargada', 'success');
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-ghost btn-icon history-del';
      del.setAttribute('aria-label', 'Quitar del historial');
      del.innerHTML = icon('prohibited', { size: 16 });
      del.addEventListener('click', () => {
        removePlaylist(p.url);
        renderHistory();
      });

      row.append(chip, del);
      historyList.appendChild(row);
    });
  }

  renderHistory();

  // Tabs: Playlist vs Personalizado
  const tabButtons = Array.from(el.querySelectorAll('.tab'));
  const tabPanels = Array.from(el.querySelectorAll('.tab-panel'));

  function setTab(name) {
    updateSettings({ source: name === 'playlist' ? 'playlist' : 'custom' });
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === name;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    tabPanels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== name;
    });
  }

  tabButtons.forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));
  setTab(settings.source === 'playlist' ? 'playlist' : 'custom');

  // CREAR BINGO: directo a los cartones (la preview mostraria canciones de mentira)
  el.querySelector('#btn-create-playlist').addEventListener('click', () => {
    const url = ytInput.value.trim();
    if (!url) {
      ytError.textContent = 'Pegá la URL de tu playlist para crear el bingo.';
      ytError.hidden = false;
      ytInput.focus();
      return;
    }
    if (!/youtube\.com|youtu\.be/.test(url)) {
      ytError.textContent = 'Esa no parece una URL de YouTube.';
      ytError.hidden = false;
    return;
    }
    updateSettings({ youtubePlaylist: url, source: 'playlist' });
    onNavigate('cards');
  });

  // Ajustes: sonido y orden aleatorio
  const switchList = el.querySelector('#settings-switches');

  switchList.appendChild(Switch({
    label: 'Sonido',
    description: 'Reproduce el audio de cada canción',
    checked: settings.sound,
    onChange: (on) => {
      updateSettings({ sound: on });
      audio.setVolume(on ? 1 : 0);
    },
  }).el);

  switchList.appendChild(Switch({
    label: 'Orden aleatorio',
    description: 'Mezcla el orden en que se van reproduciendo',
    checked: settings.shuffle,
    onChange: (on) => updateSettings({ shuffle: on }),
  }).el);

  // Navigation
  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('home'));
  el.querySelector('#btn-cancel').addEventListener('click', () => onNavigate('home'));
  el.querySelector('#btn-preview').addEventListener('click', () => onNavigate('preview'));

  return el;
}
/** "PLabc…xyz" legible cuando no hay título de la playlist. */
function shortUrl(url) {
  try {
    const u = new URL(url);
    const id = u.searchParams.get('list');
    if (id) return id.length > 18 ? id.slice(0, 14) + '…' : id;
    return u.hostname.replace('www.', '');
  } catch {
    return url;
  }
}
