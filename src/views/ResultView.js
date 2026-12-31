import { getState, setState } from '../state/appState.js';
import { playVictory } from '../services/audioEffects.js';
import { escapeHtml } from '../utils/escapeHtml.js';

export function ResultView({ onNavigate }) {
  const { currentCard, bingoCards, markedSongs } = getState();
  const card = currentCard || bingoCards[0];

  const allSongs = card ? card.grid.flat() : [];
  const total = allSongs.length;
  const markedList = allSongs.filter((s) => markedSongs[s.id]);

  // Si no tachó todo, no hay victoria → volver al juego
  if (markedList.length < total || total === 0) {
    onNavigate('game');
    return document.createElement('div');
  }

  const el = document.createElement('div');
  el.className = 'view result-view';

  el.innerHTML = `
    <div class="result-hero">
      <div class="result-bingo">BINGO</div>
      <h1 class="result-headline">¡GANASTE!</h1>
      <p class="result-msg">Tachaste las ${total} canciones de tu cartón.</p>
      <p class="result-sub">${total} / ${total} tachadas</p>
    </div>

    <div class="result-list">
      <h2 class="section-label">Tus canciones tachadas</h2>
      <div class="result-strip">
        ${markedList.map((s) => `
          <div class="result-chip-card">
            <span class="result-chip-check">✓</span>
            <div class="result-chip-body">
              <div class="result-chip-title">${escapeHtml(s.title)}</div>
              <div class="result-chip-artist">${escapeHtml(s.artist)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="result-actions">
      <button class="btn btn-primary btn-lg" id="btn-again">JUGAR OTRA VEZ</button>
      <button class="btn btn-secondary btn-lg" id="btn-home">Volver al inicio</button>
    </div>
  `;

  try { playVictory(); } catch { /* sin audio */ }

  el.querySelector('#btn-again').addEventListener('click', () => {
    setState({ currentSongIndex: 0, carouselIndex: 0, markedSongs: {} });
    onNavigate('setup');
  });
  el.querySelector('#btn-home').addEventListener('click', () => {
    onNavigate('home');
  });

  return el;
}
