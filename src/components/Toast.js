import { icon } from './icons.js';

const ICON_BY_TYPE = { success: 'checkCircle', error: 'prohibited' };

export function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    /* Dentro de #app: así el toast queda en la columna de la app y no en el
       borde de la ventana (en desktop se salía de la shell móvil). */
    (document.querySelector('#app') || document.body).appendChild(container);
  }

  const el = document.createElement('div');
  el.className = type === 'info' ? 'toast' : 'toast toast--' + type;
  el.setAttribute('role', 'status');

  const ic = document.createElement('span');
  ic.className = 'toast-icon';
  ic.setAttribute('aria-hidden', 'true');
  // El icono sale de nuestro mapa (HTML fijo); el mensaje jamás va por innerHTML.
  ic.innerHTML = icon(ICON_BY_TYPE[type] || 'music', { size: 18 });

  const txt = document.createElement('span');
  txt.className = 'toast-text';
  txt.textContent = message;

  // Barra que marca cuánto queda antes de desaparecer.
  const bar = document.createElement('span');
  bar.className = 'toast-bar';
  bar.setAttribute('aria-hidden', 'true');

  el.append(ic, txt, bar);
  container.appendChild(el);
  while (container.children.length > 3) container.firstChild.remove();

  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 320);
  }, 2600);
}
