import { getState, setState } from '../state/appState.js';
import { generateCards } from '../utils/bingoGenerator.js';
import { icon } from '../components/icons.js';
import { shuffle } from '../utils/random.js';
import { BingoCard } from '../components/BingoCard.js';
import { buildCatalog } from '../services/spotifyService.js';
import { savePlaylist } from '../utils/playlistHistory.js';

export function CardsView({ onNavigate }) {
  const { settings, bingoCards, songs } = getState();
  const el = document.createElement('div');
  el.className = 'view cards-view';

  if (bingoCards.length > 0) {
    renderCards(el, bingoCards, onNavigate);
    return el;
  }

  el.classList.add('is-loading');
  el.innerHTML = `
    <div class="cards-loading">
      <button class="btn btn-ghost btn-icon" id="btn-back" aria-label="Volver">${icon('arrowLeft', { size: 20 })}</button>

      <div class="loading-stage">
        <!-- Disco girando: el "vinilo" del bingo -->
        <div class="loading-disc" aria-hidden="true">
          <span class="loading-disc-grooves"></span>
          <span class="loading-disc-hole"></span>
          <span class="loading-disc-note">${icon('music', { size: 26 })}</span>
        </div>

        <!-- Ecualizador: 5 barras al ritmo de la carga -->
        <div class="loading-eq" aria-hidden="true">
          <i></i><i></i><i></i><i></i><i></i>
        </div>

        <div class="cards-header">
          <h1>Cargando canciones…</h1>
          <p id="loading-status">${settings.source === 'playlist' ? 'Leyendo tu playlist de YouTube…' : 'Buscando canciones…'}</p>
        </div>

        <!-- Barra indeterminada: nunca termina de llenarse, se desliza -->
        <div class="loading-track" aria-hidden="true"><span></span></div>
      </div>
    </div>
  `;

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('preview'));

  loadSongsAndGenerate(el, settings, onNavigate);

  return el;
}

/* Mensajes que van cambiando solos mientras la fase dura: una carga de
   playlist puede tardar un buen rato y un texto fijo se siente trabado. */
const PHASES = {
  playlist: [
    'Leyendo tu playlist de YouTube…',
    'Pidiéndole a YouTube los videos…',
    'Descargando el audio…',
    'Preparando las canciones…',
  ],
  custom: [
    'Buscando canciones…',
    'Mezclando géneros y décadas…',
    'Preparando las canciones…',
  ],
  cards: [
    'Generando cards…',
    'Revuelviendo los números…',
    'Últimos detalles…',
  ],
};

/** Estado de carga con mensajes en rotación. stop() corta el timer. */
function createStatus(el) {
  const statusEl = el.querySelector('#loading-status');
  let list = [];
  let i = 0;
  let timer = null;

  const paint = () => {
    if (!statusEl || !list.length) return;
    statusEl.textContent = list[i % list.length];
    i += 1;
  };

  return {
    phase(name) {
      list = PHASES[name] || [];
      i = 0;
      paint();
      if (!timer) timer = setInterval(paint, 1900);
    },
    stop(text) {
      if (timer) clearInterval(timer);
      timer = null;
      if (text && statusEl) statusEl.textContent = text;
    },
  };
}

async function loadSongsAndGenerate(el, settings, onNavigate) {
  const statusEl = el.querySelector('#loading-status');
  const status = createStatus(el);
  /* Si el usuario se va mientras carga, el intervalo del disco/eq dejaría
     de correr: sin esto queda pintando una vista ya destruida. */
  el._cleanup = () => status.stop();

  try {
    status.phase(settings.source === 'playlist' ? 'playlist' : 'custom');
    const catalog = await buildCatalog(settings);
    setState({ songs: catalog });

    // Playlist de YouTube leída OK → queda guardada para la próxima.
    if (settings.source === 'playlist' && settings.youtubePlaylist) {
      savePlaylist({
        url: settings.youtubePlaylist,
        title: getState().playlistTitle,
        count: catalog.length,
      });
    }

    status.phase('cards');
    await new Promise((r) => setTimeout(r, 300));

    const cards = generateCards(catalog, settings);
    if (cards.length === 0) {
      status.stop();
      const needed = (settings.cardRows || 5) * (settings.cardCols || 3);
      const h1 = el.querySelector('.cards-header h1');
      if (h1) h1.textContent = 'Faltan canciones';
      statusEl.textContent =
        'Solo hay ' + catalog.length + ' canciones y la card necesita ' + needed +
        '. Ampliá géneros, achicá la card o usá una playlist más larga.';
      statusEl.classList.add('field-error');
      return;
    }
    setState({ bingoCards: cards });

    status.stop();
    renderCards(el, cards, onNavigate);
  } catch (err) {
    console.error('Error loading songs:', err);

    // Playlist de YouTube: si falla lo decimos claro en vez de caer en datos locales.
    if (settings.source === 'playlist' && settings.youtubePlaylist) {
      const h1 = el.querySelector('.cards-header h1');
      if (h1) h1.textContent = 'No se pudo leer la playlist';
      status.stop((err && err.message) || 'Revisá la URL de la playlist.');
      statusEl.classList.add('field-error');
      return;
    }

    status.stop('Error al cargar. Usando datos locales...');
    const cards = generateCards([], settings);
    setState({ bingoCards: cards });
    renderCards(el, cards, onNavigate);
  }
}

function renderCards(el, cards, onNavigate) {
  // Ya no está cargando: si no se saca, la vista sigue centrada verticalmente.
  el.classList.remove('is-loading');

  const { settings } = getState();
  const n = cards.length;
  const pad = (i) => String(i + 1).padStart(2, '0');

  // Orden de reproducción: se fija UNA vez al entrar, para que no cambie
  // entre renders (si no, el índice apuntaría a otra canción).
  const orderFor = (card) =>
    settings.shuffle && card && card.grid ? shuffle(card.grid.flat()) : null;

  // selected = la card que vas a jugar; open = la que está desplegada.
  // Pueden no coincidir (la elegida se puede cerrar para comparar).
  let selected = -1;
  let open = -1;

  el.innerHTML = `
    <div class="cards-header">
      <button class="btn btn-ghost btn-icon" id="btn-back" aria-label="Volver">${icon('arrowLeft', { size: 20 })}</button>
      <h1>ELEGÍ TU CARD</h1>
      <p>${n} ${n === 1 ? 'card generada' : 'cards generadas'} · tocá una para desplegar</p>
      <div class="cards-counter" id="cards-counter" role="status">Elegí una card</div>
    </div>

    <div class="cards-list" id="cards-list"></div>

    <div class="cards-actions">
      <button class="btn btn-primary btn-lg" id="btn-play" disabled>JUGAR CON ESTA CARD</button>
      <button class="btn btn-secondary btn-lg" id="btn-new">Generar de nuevo</button>
    </div>
  `;

  const list = el.querySelector('#cards-list');
  const counter = el.querySelector('#cards-counter');
  const playBtn = el.querySelector('#btn-play');

  cards.forEach((card, i) => {
    const item = document.createElement('div');
    item.className = 'cards-item';
    item.dataset.idx = String(i);

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'cards-head';
    head.setAttribute('aria-expanded', 'false');
    head.innerHTML =
      '<span class="cards-head-label">CARD ' + pad(i) + '</span>' +
      '<span class="cards-head-meta">' + card.grid.length + '×' + card.grid[0].length + '</span>' +
      '<span class="cards-pick">' + icon('check', { size: 14 }) + ' Elegida</span>' +
      '<span class="cards-chevron" aria-hidden="true">' + icon('arrowRight', { size: 18 }) + '</span>';

    const body = document.createElement('div');
    body.className = 'cards-body';
    body.hidden = true;
    body.appendChild(BingoCard(card, { label: 'CARD ' + pad(i) }));

    item.appendChild(head);
    item.appendChild(body);
    list.appendChild(item);

    // Tocar el encabezado desplega y elige; tocar de nuevo solo cierra.
    head.addEventListener('click', () => {
      if (selected !== i) {
        selected = i;
        open = i;
      } else {
        open = open === i ? -1 : i;
      }
      refresh();
      if (open === i) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        item.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      }
    });

    // Tocar el grid también elige la card (ya está abierta a esa altura).
    body.addEventListener('click', () => {
      if (selected !== i) {
        selected = i;
        refresh();
      }
    });
  });

  function refresh() {
    Array.from(list.children).forEach((item, k) => {
      const isOpen = k === open;
      item.classList.toggle('is-open', isOpen);
      item.classList.toggle('is-selected', k === selected);
      item.querySelector('.cards-body').hidden = !isOpen;
      item.querySelector('.cards-head').setAttribute('aria-expanded', String(isOpen));
    });
    counter.textContent = selected >= 0 ? 'CARD ' + pad(selected) + ' / ' + n : 'Elegí una card';
    playBtn.disabled = selected < 0;
  }

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('preview'));
  el.querySelector('#btn-new').addEventListener('click', () => {
    setState({ bingoCards: [], currentCard: null, songs: [], playOrder: null });
    onNavigate('setup');
  });
  playBtn.addEventListener('click', () => {
    const card = cards[selected];
    if (!card) return;
    setState({ currentCard: card, currentSongIndex: 0, markedSongs: {}, playOrder: orderFor(card) });
    onNavigate('game');
  });

  refresh();
}
