import { genres, decades, regions, presets, popularityLevels } from '../data/mockSongs.js';
import { getState, updateSettings } from '../state/appState.js';

export function SetupView({ onNavigate }) {
  const { settings } = getState();
  const el = document.createElement('div');
  el.className = 'view setup-view';

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-sm" id="btn-back">← Volver</button>
      <h1>Configurar Bingo</h1>
      <p class="text-secondary">Personaliza tu partida de Music Bingo</p>
    </div>

    <section class="setup-section">
      <h2 class="section-label">Tipo de Bingo</h2>
      <div class="preset-grid" id="presets"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Géneros</h2>
      <div class="chip-group" id="genres"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Décadas</h2>
      <div class="chip-group" id="decades"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Región</h2>
      <div class="chip-group" id="regions"></div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Tamaño del Cartón</h2>
      <div class="size-selector" id="sizes"></div>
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

    <div class="setup-footer">
      <button class="btn btn-secondary" id="btn-cancel">Cancelar</button>
      <button class="btn btn-primary" id="btn-preview">Ver Preview →</button>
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
      renderGenres();
      renderDecades();
      presetsContainer.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
    });
    presetsContainer.appendChild(card);
  });

  // Genres
  function renderGenres() {
    const container = el.querySelector('#genres');
    container.innerHTML = '';
    genres.forEach((genre) => {
      const chip = document.createElement('button');
      chip.className = `chip${settings.genres.includes(genre) ? ' active' : ''}`;
      chip.type = 'button';
      chip.textContent = genre;
      chip.addEventListener('click', () => {
        const idx = settings.genres.indexOf(genre);
        if (idx >= 0) {
          settings.genres.splice(idx, 1);
        } else {
          settings.genres.push(genre);
        }
        chip.classList.toggle('active');
      });
      container.appendChild(chip);
    });
  }
  renderGenres();

  // Decades
  function renderDecades() {
    const container = el.querySelector('#decades');
    container.innerHTML = '';
    decades.forEach((decade) => {
      const chip = document.createElement('button');
      chip.className = `chip${settings.decades.includes(decade) ? ' active' : ''}`;
      chip.type = 'button';
      chip.textContent = decade;
      chip.addEventListener('click', () => {
        const idx = settings.decades.indexOf(decade);
        if (idx >= 0) {
          settings.decades.splice(idx, 1);
        } else {
          settings.decades.push(decade);
        }
        chip.classList.toggle('active');
      });
      container.appendChild(chip);
    });
  }
  renderDecades();

  // Regions
  const regionsContainer = el.querySelector('#regions');
  regions.forEach((region) => {
    const chip = document.createElement('button');
    chip.className = `chip${settings.region === region ? ' active' : ''}`;
    chip.type = 'button';
    chip.textContent = region;
    chip.addEventListener('click', () => {
      updateSettings({ region: settings.region === region ? null : region });
      regionsContainer.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      if (settings.region === region) {
        chip.classList.add('active');
      }
    });
    regionsContainer.appendChild(chip);
  });

  // Sizes
  const sizesContainer = el.querySelector('#sizes');
  const sizeBtn = document.createElement('div');
  sizeBtn.className = 'size-option active';
  sizeBtn.textContent = '5×3';
  sizesContainer.appendChild(sizeBtn);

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

  // Navigation
  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('home'));
  el.querySelector('#btn-cancel').addEventListener('click', () => onNavigate('home'));
  el.querySelector('#btn-preview').addEventListener('click', () => onNavigate('preview'));

  return el;
}
