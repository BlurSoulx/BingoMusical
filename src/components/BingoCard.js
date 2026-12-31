import { formatYear } from '../utils/formatters.js';
import { escapeHtml } from '../utils/escapeHtml.js';

export function BingoCard(card, { onCellClick, markedSongs = {}, label = null } = {}) {
  const el = document.createElement('div');
  el.className = 'bingo-card';

  const numberEl = document.createElement('div');
  numberEl.className = 'bingo-card-number';
  numberEl.textContent = label || `CARD ${String(card.number).padStart(2, '0')}`;
  el.appendChild(numberEl);

  const grid = document.createElement('div');
  grid.className = `bingo-card-grid cols-${card.cols}`;

  card.grid.forEach((row, r) => {
    row.forEach((song, c) => {
      const cell = document.createElement('button');
      cell.className = 'bingo-cell';
      cell.setAttribute('type', 'button');

      const isMarked = markedSongs[`${card.id}-${r}-${c}`];
      if (isMarked) cell.classList.add('marked');

      cell.innerHTML = `
        <span class="bingo-cell-title">${escapeHtml(song.title)}</span>
        <span class="bingo-cell-artist">${escapeHtml(song.artist)}</span>
      `;

      cell.addEventListener('click', () => {
        if (onCellClick) onCellClick(card.id, r, c, song);
      });

      grid.appendChild(cell);
    });
  });

  el.appendChild(grid);
  return el;
}
