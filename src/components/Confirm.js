/**
 * Confirmación con el diseño de la app.
 * Reemplaza window.confirm (diálogo del navegador, sin estilo y fuera del shell).
 * Se monta en #app para quedar dentro de la columna móvil de 430px.
 */
export function confirmDialog({
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
}) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'confirm-title');
    overlay.innerHTML = `
      <div class="modal confirm">
        <h2 class="modal-title" id="confirm-title">${title}</h2>
        <p class="confirm-message">${message}</p>
        <div class="confirm-actions">
          <button class="btn btn-secondary btn-lg" data-act="cancel" type="button">${cancelText}</button>
          <button class="btn btn-lg ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok" type="button">${confirmText}</button>
        </div>
      </div>
    `;

    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      overlay.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => overlay.remove(), 250);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') finish(false);
      if (e.key === 'Enter') finish(true);
    };

    overlay.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(false));
    overlay.querySelector('[data-act="ok"]').addEventListener('click', () => finish(true));
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) finish(false);
    });
    document.addEventListener('keydown', onKey);

    document.getElementById('app').appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add('open');
      overlay.querySelector('[data-act="cancel"]').focus();
    });
  });
}
