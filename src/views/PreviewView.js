import { getState } from '../state/appState.js';
import { shuffle } from '../utils/random.js';
import { dealCards } from '../utils/bingoGenerator.js';
import { mockSongs } from '../data/mockSongs.js';
import { BingoCard } from '../components/BingoCard.js';
import { icon } from '../components/icons.js';

export function PreviewView({ onNavigate }) {
  const { settings, songs } = getState();
  /* Si todavía no se generó nada, la preview usa el catálogo de ejemplo:
     hay que marcarlo como muestra para no presentar datos falsos como
     si fueran las canciones del usuario. */
  const esMuestra = !songs || songs.length === 0;
  const pool = esMuestra ? mockSongs : songs;
  const rows = settings.cardRows || 5;
  const cols = settings.cardCols || 3;
  const el = document.createElement('div');
  el.className = 'view preview-view';

  const previewCard = {
    id: 'preview',
    number: '?',
    rows,
    cols,
    grid: sampleGrid(pool, rows, cols),
  };

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-icon" id="btn-back" aria-label="Volver">${icon('arrowLeft', { size: 20 })}</button>
      <h1>Vista Previa</h1>
    </div>

    <div class="preview-card">
      <div class="preview-title">YOUR MUSIC BINGO</div>
      <div class="preview-tags">
        ${esMuestra ? '<span class="preview-tag">EJEMPLO</span>' : ''}
        ${settings.genres.map((g) => `<span class="preview-tag">${g}</span>`).join('')}
        ${settings.decades.map((d) => `<span class="preview-tag">${d}</span>`).join('')}
        ${settings.region ? `<span class="preview-tag">${settings.region}</span>` : ''}
      </div>
      <div class="preview-meta">
        ${esMuestra ? `Muestra de ejemplo · ${pool.length} temas de ejemplo` : `${pool.length} canciones disponibles`} · ${settings.cardCount} cartones · ${cols}×${rows}
      </div>
      <div class="preview-actions">
        <button class="btn btn-secondary btn-lg" id="btn-edit">Editar</button>
        <button class="btn btn-primary btn-lg" id="btn-generate">GENERAR BINGOS</button>
      </div>
    </div>

    <div class="preview-mini-card">
      <h3>Preview de la card</h3>
      <div id="preview-card-container"></div>
    </div>
  `;

  const container = el.querySelector('#preview-card-container');
  container.appendChild(BingoCard(previewCard));

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('setup'));
  el.querySelector('#btn-edit').addEventListener('click', () => onNavigate('setup'));
  el.querySelector('#btn-generate').addEventListener('click', () => onNavigate('cards'));

  return el;
}

// Mismo reparto que los cartones reales (y sin repetir dentro del carton).
function sampleGrid(pool, rows, cols) {
  const card = dealCards(pool, 1, rows, cols)[0];
  if (card) return card.grid;
  return generatePreviewGrid(pool, rows, cols);
}

function generatePreviewGrid(pool, rows, cols) {
  const grid = [];
  const shuffled = shuffle(pool);
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(shuffled[(r * cols + c) % shuffled.length]);
    }
    grid.push(row);
  }
  return grid;
}
