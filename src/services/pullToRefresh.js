/**
 * Indicador de pull-to-refresh (solo visual, no recarga nada).
 *
 * El gesto nativo del navegador no aplica aca: el scroll vive dentro del
 * shell (.view) y body tiene overflow hidden + overscroll-behavior none, asi
 * que el documento nunca scrollea. Este modulo replica la animacion: mientras
 * tiras desde el tope de una vista el arco se va generando y rota con el
 * dedo; al completar el primer giro aparece la flecha de su punta, que sigue
 * girando hasta el limite donde queda quieta; al soltar se descarta.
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
  // Arco (r=17) + flecha radial dibujada en la punta inicial (3 en punto),
  // que el JS rota hasta el extremo real del arco en cada movimiento.
  indicator.innerHTML = '<svg class="ptr-arc" viewBox="0 0 40 40">' +
    '<circle cx="20" cy="20" r="17" />' +
    '<path class="ptr-arrow" d="M 38 20 L 45 20 M 41.5 16.5 L 45 20 L 41.5 23.5" />' +
    '</svg>';
  // En body: render() hace app.innerHTML='' en cada vista y lo borraria.
  // El shell siempre esta centrado, asi que left:50% sigue siendo su centro.
  document.body.appendChild(indicator);

  const arrow = indicator.querySelector('.ptr-arrow');

  let startY = 0;
  let startX = 0;
  let pulling = false;
  let axis = null; // se decide en el primer movimiento con desplazamiento claro

  function setPull(value) {
    // goma elastica: mas alla de 48px el indicador avanza mas lento que el dedo
    const d = value <= 0 ? 0 : value > 48 ? 48 + (value - 48) * 0.35 : value;
    const shown = Math.min(d, MAX_PULL);
    indicator.style.setProperty('--ptr-d', shown + 'px');
    // frac se topa en 1: al llegar al limite el giro y el arco dejan de
    // moverse y la flecha queda quieta, tal como el swipe refresh nativo.
    const frac = Math.min(Math.max(value, 0) / THRESHOLD, 1);
    indicator.style.setProperty('--ptr-arc', (frac * 0.8 * CIRC).toFixed(1) + 'px');
    indicator.style.setProperty('--ptr-rot', Math.round(frac * 720) + 'deg');
    // La flecha vive en la punta del arco (MaxProgressArc 0.8 = 288deg) y a la
    // vez gira con el spinner (--ptr-rot, 720deg): rotaciones concenricas al
    // centro del viewBox, asi que se componen sumandose.
    const sweep = frac * 288;
    const spin = Math.round(frac * 720);
    arrow.setAttribute('transform', 'rotate(' + (sweep + spin).toFixed(1) + ' 20 20)');
    indicator.style.opacity = String(Math.max(0, Math.min(1, (shown - 16) / 28)));
    // la flecha aparece al completar el primer giro del spinner (360deg = frac 0.5)
    indicator.classList.toggle('is-armed', frac >= 0.5);
    indicator.classList.toggle('is-ready', value >= THRESHOLD);
  }

  function reset(animated) {
    pulling = false;
    axis = null;
    if (animated) {
      indicator.classList.add('is-settling');
      window.setTimeout(() => indicator.classList.remove('is-settling'), 320);
    }
    indicator.classList.remove('is-armed', 'is-ready');
    indicator.style.setProperty('--ptr-d', '0px');
    indicator.style.setProperty('--ptr-arc', '0px');
    indicator.style.setProperty('--ptr-rot', '0deg');
    arrow.setAttribute('transform', 'rotate(0 20 20)');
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

  // Soltar o cancelar el gesto: el indicador se descarta. No se recarga.
  function finish() {
    if (pulling) reset(true);
  }

  root.addEventListener('touchend', finish, { passive: true });
  root.addEventListener('touchcancel', finish, { passive: true });
}
