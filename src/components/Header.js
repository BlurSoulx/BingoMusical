export function Header(onNavigate) {
  const el = document.createElement('header');
  el.className = 'app-header';
  el.innerHTML = `
    <div class="header-inner">
      <button class="header-logo" aria-label="Ir al inicio">
        <span class="header-logo-icon">♪</span>
        <span class="header-logo-text">MUSIC BINGO</span>
      </button>
      <nav class="header-nav">
        <button class="btn btn-ghost btn-sm" data-nav="home">Inicio</button>
        <button class="btn btn-primary btn-sm" data-nav="setup">Crear Bingo</button>
      </nav>
    </div>
  `;

  el.querySelector('.header-logo').addEventListener('click', () => onNavigate('home'));
  el.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => onNavigate(btn.dataset.nav));
  });

  return el;
}
