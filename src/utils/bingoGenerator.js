import { mockSongs } from '../data/mockSongs.js';
import { shuffle } from '../utils/random.js';

/**
 * Reparto de cartones.
 *
 * Antes cada cartón era un subconjunto aleatorio INDEPENDIENTE: con pocas
 * canciones y varios jugadores habia temas en 7 cartones y otros en ninguno.
 *
 * Ahora se reparte equilibrado: en cada eleccion se toman las canciones MENOS
 * usadas hasta el momento, con desempate aleatorio. Asi:
 *   - ningun tema queda sin usar mientras haya plazas (N <= cartones x k)
 *   - ningun tema se usa mas de una vez mientras haya canciones (N >= plazas)
 *   - dentro de un carton nunca se repite una cancion
 */

const keyOf = (song) => {
  if (song && song.id != null) return 'id:' + song.id;
  if (song && song.title) return 't:' + song.title + '|' + (song.artist || '');
  return song; // sin identidad estable: se cuenta por referencia
};

/** Las k menos usadas, con desempate aleatorio para que no sea siempre el mismo orden. */
function pickLeastUsed(pool, useCount, k) {
  const tagged = pool.map((song) => ({
    song,
    times: useCount.get(keyOf(song)) || 0,
    roll: Math.random(),
  }));
  tagged.sort((a, b) => a.times - b.times || a.roll - b.roll);
  return tagged.slice(0, k).map((t) => t.song);
}

/**
 * Devuelve count cartones de rows x cols.
 * Si el pool tiene menos canciones que celdas devuelve [] (sin relleno:
 * repetir la misma cancion dentro de un carton rompe el juego).
 */
export function dealCards(pool, count, rows, cols) {
  const cells = rows * cols;
  const cards = [];
  if (!Array.isArray(pool) || pool.length === 0 || cells <= 0) return cards;
  if (pool.length < cells) return cards;

  const useCount = new Map();
  pool.forEach((song) => useCount.set(keyOf(song), 0));

  for (let i = 0; i < count; i++) {
    const picked = pickLeastUsed(pool, useCount, cells);
    picked.forEach((song) => useCount.set(keyOf(song), (useCount.get(keyOf(song)) || 0) + 1));

    const layout = shuffle(picked);
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) row.push(layout[r * cols + c]);
      grid.push(row);
    }

    cards.push({ id: `card-${i + 1}`, number: i + 1, rows, cols, grid });
  }

  return cards;
}

/** Union de todos los cartones: lo unico que vale la pena reproducir. */
export function unionOfCards(cards) {
  const seen = new Set();
  const out = [];
  for (const card of cards || []) {
    if (!card || !card.grid) continue;
    for (const song of card.grid.flat()) {
      const key = song && song.id != null ? String(song.id) : null;
      if (key !== null) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      out.push(song);
    }
  }
  return out;
}

export function generateCards(songs, settings) {
  const pool = songs && songs.length > 0 ? songs : [...mockSongs];
  const rows = settings.cardRows || settings.cardSize || 5;
  const cols = settings.cardCols || settings.cardSize || 3;
  const count = settings.cardCount || 1;
  return dealCards(pool, count, rows, cols);
}
