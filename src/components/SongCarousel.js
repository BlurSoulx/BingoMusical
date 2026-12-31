import { icon } from './icons.js';
import { escapeHtml } from '../utils/escapeHtml.js';

function hueOf(id) {
  let h = 0;
  const s = String(id);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

export function SongCarousel({
  songs = [],
  marked = {},
  initialIndex = 0,
  onMarkToggle = null,
  onIndexChange = null,
  /* (song, yaMarcada) => bool. Si devuelve false, la card no se puede tachar
     y el botón queda bloqueado. Sirve para que sólo se tache la canción que
     está sonando. */
  canMark = null,
} = {}) {
  const n = songs.length;
  let index = n > 0 ? Math.min(Math.max(initialIndex, 0), n - 1) : 0;
  let step = 0;
  let cardW = 260;
  let normalizeTimer = null;
  let dragging = false;
  let startX = 0;
  let dx = 0;

  const el = document.createElement('div');
  el.className = 'carousel';

  if (n === 0) {
    el.innerHTML = '<p class="text-muted">No hay canciones en tu cartón.</p>';
    return el;
  }

  el.innerHTML = `
    <div class="carousel-viewport">
      <div class="carousel-track"></div>
    </div>
    <div class="carousel-counter"></div>
  `;

  const viewport = el.querySelector('.carousel-viewport');
  const track = el.querySelector('.carousel-track');

  // 3 copias de la lista para loop infinito real
  const markedSet = { ...marked };
  const cardEls = [];
  for (let copy = 0; copy < 3; copy++) {
    songs.forEach((song, i) => {
      const card = document.createElement('div');
      card.className = 'carousel-card';
      card.dataset.idx = String(i);
      // Textura Hero Patterns: 8 variantes rotando por índice de canción
      card.dataset.pat = String(i % 8);
      const hue = hueOf(song.id);
      // Hue en la card: lo hereda el cover (gradiente) y lo usan borde + glow
      card.style.setProperty('--h', String(hue));
      const isMarked = !!markedSet[song.id];
      if (isMarked) card.classList.add('is-marked');
      card.innerHTML = `
        <div class="carousel-card-cover">
          <div class="carousel-card-texture" aria-hidden="true"></div>
          <div class="carousel-card-wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
          <span class="carousel-card-badge">${icon('prohibited', { size: 13 })} Tachada</span>
        </div>
        <div class="carousel-card-body">
          <div class="carousel-card-title">${escapeHtml(song.title)}</div>
          <div class="carousel-card-artist">${escapeHtml(song.artist)}</div>
        </div>
      `;
      const badge = card.querySelector('.carousel-card-badge');
      badge.style.display = isMarked ? 'flex' : 'none';

      const markBtn = document.createElement('button');
      markBtn.type = 'button';
      markBtn.className = 'carousel-card-mark' + (isMarked ? ' is-marked' : '');
      markBtn.setAttribute('aria-label', 'Tachar canci\u00f3n');
      markBtn.innerHTML =
        '<svg class="carousel-card-ring" viewBox="0 0 52 52" aria-hidden="true">' +
        '<circle class="carousel-card-ring-fg" cx="26" cy="26" r="23.5"></circle>' +
        '</svg>' + icon('prohibited', { size: 24 });
      if (canMark && !canMark(song, isMarked)) {
        markBtn.disabled = true;
        markBtn.classList.add('is-locked');
      }
      card.querySelector('.carousel-card-cover').appendChild(markBtn);

      track.appendChild(card);
      cardEls.push(card);
    });
  }

  function measure() {
    const vw = viewport.clientWidth || 360;
    cardW = Math.min(Math.round(vw * 0.74), 300);
    const gap = 12;
    step = cardW + gap;
    el.style.setProperty('--carousel-card-w', cardW + 'px');
  }

  function baseX() {
    const vw = viewport.clientWidth || 360;
    const pos = n + index;
    return vw / 2 - cardW / 2 - pos * step;
  }

  function setX(x, animate) {
    track.classList.toggle('animate', !!animate);
    track.style.transform = 'translate3d(' + x + 'px, 0, 0)';
  }

  function syncUI() {
    const current = ((index % n) + n) % n;
    const centerPos = n + index;
    Array.from(track.children).forEach((card, p) => {
      card.classList.toggle('is-current', p === centerPos);
    });

    const song = songs[current];
    const isMarked = !!markedSet[song.id];

    const markedCount = Object.keys(markedSet).length;
    const counter = el.querySelector('.carousel-counter');
    if (counter) counter.textContent = markedCount + ' / ' + n + ' tachadas';

    // Anillo de progreso del bingo en el botón de la card activa
    const RING_C = 2 * Math.PI * 23.5;
    const centerCard = track.children[centerPos];
    const ringFg = centerCard && centerCard.querySelector('.carousel-card-ring-fg');
    if (ringFg) {
      const progress = markedCount / n;
      ringFg.style.strokeDashoffset = String(RING_C * (1 - progress));
      // Sin progreso el stroke oculto: si no, linecap:round pinta un punto verde
      ringFg.style.opacity = progress > 0 ? '1' : '0';
    }

    if (onIndexChange) onIndexChange(current);
  }

  function update(animate) {
    setX(baseX(), animate);
    syncUI();
  }

  function scheduleNormalize() {
    clearTimeout(normalizeTimer);
    normalizeTimer = setTimeout(() => {
      if (index >= n || index < 0) {
        index = ((index % n) + n) % n;
        update(false);
      }
    }, 420);
  }

  function go(dir) {
    if (n < 2) return;
    index += dir;
    update(true);
    scheduleNormalize();
  }

  // ── Drag (mouse + touch con Pointer Events) ──
  viewport.addEventListener('pointerdown', (e) => {
    if (n < 2) return;
    if (e.button !== undefined && e.button !== 0) return;
    // El botón de tachar no arrastra: sin capture el click llega al botón
    if (e.target instanceof Element && e.target.closest('.carousel-card-mark')) return;
    dragging = true;
    startX = e.clientX;
    dx = 0;
    clearTimeout(normalizeTimer);
    setX(baseX(), false);
    try { viewport.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - startX;
    setX(baseX() + dx, false);
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    const threshold = Math.max(40, step * 0.18);
    if (dx <= -threshold) go(1);
    else if (dx >= threshold) go(-1);
    else update(true);
  }

  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  // Tachar: el botón vive dentro de cada card
  track.addEventListener('click', (e) => {
    const btn = e.target.closest('.carousel-card-mark');
    if (!btn) return;
    const card = btn.closest('.carousel-card');
    if (!card || !card.classList.contains('is-current')) return;
    const idx = Number(card.dataset.idx);
    const song = songs[idx];
    if (btn.disabled) return;
    const isMarked = !markedSet[song.id];
    if (canMark && !canMark(song, isMarked)) return;
    if (isMarked) markedSet[song.id] = true;
    else delete markedSet[song.id];

    // Actualizar las 3 copias de esa canción
    cardEls.forEach((c) => {
      if (Number(c.dataset.idx) !== idx) return;
      c.classList.toggle('is-marked', isMarked);
      const badge = c.querySelector('.carousel-card-badge');
      if (badge) badge.style.display = isMarked ? 'flex' : 'none';
      const b = c.querySelector('.carousel-card-mark');
      if (b) b.classList.toggle('is-marked', isMarked);
    });
    syncUI();
    if (onMarkToggle) onMarkToggle(song, isMarked, idx);
  });

  // Resize
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      measure();
      update(false);
    });
    ro.observe(viewport);
  }

  measure();
  update(false);

  return el;
}
