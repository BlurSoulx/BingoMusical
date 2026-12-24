import { getState, setState } from '../state/appState.js';
import { generateCards } from '../utils/bingoGenerator.js';
import { shuffle } from '../utils/random.js';
import { BingoCard } from '../components/BingoCard.js';
import { buildCatalog } from '../services/spotifyService.js';

export function CardsView({ onNavigate }) {
  const { settings, bingoCards, songs } = getState();
  const el = document.createElement('div');
  el.className = 'view cards-view';

  if (bingoCards.length > 0) {
    renderCards(el, bingoCards, onNavigate);
    return el;
  }

  el.innerHTML = `
    <div class="cards-header">
      <button class="btn btn-ghost btn-sm" id="btn-back">← Volver</button>
      <h1>Cargando canciones...</h1>
      <p id="loading-status">Buscando canciones en Spotify</p>
    </div>
  `;

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('preview'));

  loadSongsAndGenerate(el, settings, onNavigate);

  return el;
}

async function loadSongsAndGenerate(el, settings, onNavigate) {
  const statusEl = el.querySelector('#loading-status');

  try {
    statusEl.textContent = 'Buscando canciones...';
    const catalog = await buildCatalog(settings);
    setState({ songs: catalog });

    statusEl.textContent = 'Generando cartones...';
    await new Promise((r) => setTimeout(r, 300));

    const cards = generateCards(catalog, settings);
    if (cards.length === 0) {
      const needed = (settings.cardRows || 5) * (settings.cardCols || 3);
      const h1 = el.querySelector('.cards-header h1');
      if (h1) h1.textContent = 'Faltan canciones';
      statusEl.textContent =
        'Solo hay ' + catalog.length + ' canciones y el cartón necesita ' + needed +
        '. Ampliá géneros, achicá el cartón o usá una playlist más larga.';
      statusEl.classList.add('field-error');
      return;
    }
    setState({ bingoCards: cards });

    renderCards(el, cards, onNavigate);
  } catch (err) {
    console.error('Error loading songs:', err);

    // Playlist de YouTube: si falla lo decimos claro en vez de caer en datos locales.
    if (settings.source === 'playlist' && settings.youtubePlaylist) {
      const h1 = el.querySelector('.cards-header h1');
      if (h1) h1.textContent = 'No se pudo leer la playlist';
      statusEl.textContent = (err && err.message) || 'Revisá la URL de la playlist.';
      statusEl.classList.add('field-error');
      return;
    }

    statusEl.textContent = 'Error al cargar. Usando datos locales...';
    const cards = generateCards([], settings);
    setState({ bingoCards: cards });
    renderCards(el, cards, onNavigate);
  }
}

function renderCards(el, cards, onNavigate) {
  const { settings } = getState();

  // Orden de reproducción: se fija UNA vez al entrar, para que no cambie
  // entre renders (si no, el índice apuntaría a otra canción).
  const orderFor = (card) =>
    settings.shuffle && card && card.grid ? shuffle(card.grid.flat()) : null;

  el.innerHTML = `
    <div class="cards-header">
      <button class="btn btn-ghost btn-sm" id="btn-back">← Volver</button>
      <h1>BINGO PARTY</h1>
      <p>${cards.length} CARTONES GENERADOS</p>
    </div>
    <div class="cards-grid" id="cards-grid"></div>
    <div style="text-align:center; margin-top:var(--sp-8);">
      <button class="btn btn-primary" id="btn-play">Iniciar Partida</button>
      <button class="btn btn-secondary" id="btn-new">Crear Nuevo Bingo</button>
    </div>
  `;

  const grid = el.querySelector('#cards-grid');
  cards.forEach((card) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'bingo-card-wrapper';
    wrapper.appendChild(BingoCard(card));
    wrapper.addEventListener('click', () => {
      setState({ currentCard: card, currentSongIndex: 0, markedSongs: {}, playOrder: orderFor(card) });
      onNavigate('game');
    });
    grid.appendChild(wrapper);
  });

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('preview'));
  el.querySelector('#btn-new').addEventListener('click', () => {
    setState({ bingoCards: [], currentCard: null, songs: [], playOrder: null });
    onNavigate('setup');
  });
  el.querySelector('#btn-play').addEventListener('click', () => {
    if (cards.length > 0) {
      setState({ currentCard: cards[0], currentSongIndex: 0, markedSongs: {}, playOrder: orderFor(cards[0]) });
      onNavigate('game');
    }
  });
}
