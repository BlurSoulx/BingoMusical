/**
 * Pull-to-refresh propio.
 *
 * El gesto nativo del navegador no aplica aca: el scroll vive dentro del
 * shell (.view) y body tiene overflow hidden + overscroll-behavior none, asi
 * que el documento nunca scrollea y Chrome no dispara el refresh. Este modulo
 * replica el comportamiento esperado: arrastrar hacia abajo desde el tope de
 * una vista muestra un indicador girando y, al soltar pasando el umbral,
 * recarga la pagina.
 */
const THRESHOLD = 72;
const CIRC = 2 * Math.PI * 17; // r=17 del svg del arco
const MAX_PULL = 96;

export function initPullToRefresh(root) {
  if (!root || typeof window === 'undefined') return; // sin touch no hay gesto, pero el indicador es inofensivo

  const indicator = document.createElement('div');
  indicator.className = 'ptr-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  // Arco estilo Material: viewBox 40, r=17, stroke=5 (3px reales a 24px de svg)
  indicator.innerHTML = '<svg class="ptr-arc" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" /></svg>';
  // En body: render() hace app.innerHTML='' en cada vista y lo borraria.
  // El shell siempre esta centrado, asi que left:50% sigue siendo su centro.
  document.body.appendChild(indicator);

  let startY = 0;
  let startX = 0;
  let pulling = false;
  let axis = null; // se decide en el primer movimiento con desplazamiento claro
  let raw = 0;

  function setPull(value) {
    raw = value;
    // goma elastica: mas alla de 48px el indicador avanza mas lento que el dedo
    const d = value <= 0 ? 0 : value > 48 ? 48 + (value - 48) * 0.35 : value;
    const shown = Math.min(d, MAX_PULL);
    indicator.style.setProperty('--ptr-d', shown + 'px');
    const frac = Math.min(Math.max(value, 0) / THRESHOLD, 1);
    indicator.style.setProperty('--ptr-arc', (frac * 0.8 * CIRC).toFixed(1) + 'px');
    indicator.style.setProperty('--ptr-rot', Math.round(frac * 540) + 'deg');
    indicator.style.opacity = String(Math.max(0, Math.min(1, (shown - 16) / 28)));
    indicator.classList.toggle('is-ready', value >= THRESHOLD);
  }

  function reset(animated) {
    pulling = false;
    axis = null;
    if (animated) {
      indicator.classList.add('is-settling');
      window.setTimeout(() => indicator.classList.remove('is-settling'), 320);
    }
    indicator.classList.remove('is-ready');
    indicator.style.setProperty('--ptr-d', '0px');
    indicator.style.setProperty('--ptr-arc', '0px');
    indicator.style.setProperty('--ptr-rot', '0deg');
    indicator.style.opacity = '0';
  }

  root.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    if (document.querySelector('.modal-overlay')) return;
    const view = e.target && e.target.closest ? e.target.closest('.view') : null;
    if (view && view.scrollTop > 0) return; // scrolleando: no molestar
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    pulling = true;
    axis = null;
    setPull(0);
  }, { passive: true });

  root.addEventListener('touchmove', (e) => {
    if (!pulling || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startY;
    const dx = e.touches[0].clientX - startX;
    if (axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (axis === 'x') { pulling = false; return; } // swipe horizontal (carousel)
    }
    if (dy <= 0) { reset(true); return; }
    const view = e.target && e.target.closest ? e.target.closest('.view') : null;
    if (view && view.scrollTop > 0) { reset(true); return; }
    setPull(dy);
  }, { passive: true });

  function finish(fire) {
    if (!pulling) return;
    if (fire && raw >= THRESHOLD) {
      indicator.classList.remove('is-ready');
      indicator.classList.add('is-loading');
      window.setTimeout(() => window.location.reload(), 260);
    } else {
      reset(true);
    }
  }

  root.addEventListener('touchend', () => finish(true), { passive: true });
  root.addEventListener('touchcancel', () => finish(false), { passive: true });
}
