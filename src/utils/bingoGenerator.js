import { mockSongs } from '../data/mockSongs.js';
import { shuffle } from '../utils/random.js';

export function filterSongs(songs) {
  return songs;
}

export function generateCards(songs, settings) {
  const pool = songs.length > 0 ? songs : [...mockSongs];
  const rows = settings.cardRows || settings.cardSize || 5;
  const cols = settings.cardCols || settings.cardSize || 3;
  const count = settings.cardCount;
  const cellsNeeded = rows * cols;
  const cards = [];

  for (let i = 0; i < count; i++) {
    const available = shuffle(pool);
    const selected = available.slice(0, Math.min(cellsNeeded, available.length));

    while (selected.length < cellsNeeded) {
      selected.push(pool[selected.length % pool.length]);
    }

    const grid = [];
    const shuffled = shuffle(selected);
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(shuffled[r * cols + c]);
      }
      grid.push(row);
    }

    cards.push({
      id: `card-${i + 1}`,
      number: i + 1,
      rows,
      cols,
      grid,
    });
  }

  return cards;
}
