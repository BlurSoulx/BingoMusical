export function Header(onNavigate) {
  const el = document.createElement('header');
  el.className = 'app-header';
  el.innerHTML = `
    <div class="header-inner">
      <button class="header-logo" aria-label="Ir al inicio">
        <span class="header-logo-icon">♪</span>
        <span class="header-logo-text">TACHADOS</span>
      </button>
    </div>
  `;

  el.querySelector('.header-logo').addEventListener('click', () => onNavigate('home'));

  return el;
}
