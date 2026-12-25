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
  el.className = type === 'success' ? 'toast success' : 'toast';
  el.textContent = message;
  container.appendChild(el);
  while (container.children.length > 3) container.firstChild.remove();
  setTimeout(() => {
    el.style.transition = 'opacity 0.3s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 320);
  }, 2600);
}
