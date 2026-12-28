import { APP_VERSION } from '../version.js';

export function HomeView({ onNavigate }) {
  const el = document.createElement('div');
  el.className = 'view home-view';

  el.innerHTML = `
    <div class="home-decoration home-decoration--primary"></div>
    <div class="home-decoration home-decoration--accent"></div>
    <div class="home-decoration home-decoration--secondary"></div>
    <div class="home-hero-badge">EST. 2026</div>
    <div class="home-logo">TACHADOS</div>
    <div class="home-subtitle">TRACK & MARK</div>
    <p class="home-tagline">Escuchá. Tachá. ¡Bingo!</p>
    <p class="home-version">v${APP_VERSION}</p>
    <div class="home-actions">
      <button class="btn btn-primary btn-lg" id="btn-online">JUGAR ONLINE</button>
      <button class="btn btn-secondary btn-lg" id="btn-local">Jugar Local</button>
    </div>
    <div class="home-footer-tag">♫ ♪ ♬</div>
  `;

  el.querySelector('#btn-online').addEventListener('click', () => onNavigate('online'));
  el.querySelector('#btn-local').addEventListener('click', () => onNavigate('setup'));

  return el;
}
