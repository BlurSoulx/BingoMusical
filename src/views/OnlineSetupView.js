import { createRoom, joinRoom, getSocket } from '../services/socketService.js';

export function OnlineSetupView({ onNavigate }) {
  const el = document.createElement('div');
  el.className = 'view setup-view';

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-sm" id="btn-back">← Volver</button>
      <h1>Jugar Online</h1>
      <p class="text-secondary">Creá una sala o unite con un código</p>
      <p id="conn-status" style="font-size:var(--text-caption);color:var(--color-muted);margin-top:var(--sp-2);">Conectando al servidor...</p>
    </div>

    <section class="setup-section">
      <h2 class="section-label">Tu Nombre</h2>
      <input type="text" id="player-name" placeholder="Escribí tu nombre..." maxlength="20"
        style="width:100%;padding:var(--sp-3) var(--sp-4);background:var(--color-surface-raised);border:1px solid var(--color-border);border-radius:var(--radius-md);color:var(--color-text);font-size:var(--text-body);outline:none;" />
    </section>

    <section class="setup-section">
      <button class="btn btn-primary btn-lg" id="btn-create" style="width:100%;">CREAR SALA</button>
    </section>

    <section class="setup-section" style="text-align:center;">
      <div style="color:var(--color-muted);margin-bottom:var(--sp-3);">— o —</div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Unirse con Código</h2>
      <input type="text" id="room-code" placeholder="CÓDIGO" maxlength="4"
        style="width:100%;padding:var(--sp-3) var(--sp-4);background:var(--color-surface-raised);border:1px solid var(--color-border);border-radius:var(--radius-md);color:var(--color-text);font-size:1.5rem;font-family:var(--font-display);font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:0.1em;outline:none;margin-bottom:var(--sp-3);" />
      <button class="btn btn-accent" id="btn-join" style="width:100%;">ENTRAR</button>
      <p id="error-msg" style="color:var(--color-danger);font-size:var(--text-small);margin-top:var(--sp-2);display:none;"></p>
    </section>

    <section class="setup-section" style="margin-top:var(--sp-8);">
      <h2 class="section-label">O Jugar Solo</h2>
      <button class="btn btn-secondary" id="btn-local" style="width:100%;">Jugar Local (sin conexión)</button>
    </section>
  `;

  const connStatus = el.querySelector('#conn-status');
  const socket = getSocket();
  if (socket.connected) {
    connStatus.textContent = 'Conectado al servidor';
    connStatus.style.color = 'var(--color-success)';
  } else {
    socket.once('connect', () => {
      connStatus.textContent = 'Conectado al servidor';
      connStatus.style.color = 'var(--color-success)';
    });
    socket.once('connect_error', (err) => {
      connStatus.textContent = 'Error de conexión: ' + err.message;
      connStatus.style.color = 'var(--color-danger)';
    });
  }

  const showError = (msg) => {
    const errEl = el.querySelector('#error-msg');
    errEl.textContent = msg;
    errEl.style.display = 'block';
  };

  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('home'));

  el.querySelector('#btn-create').addEventListener('click', async () => {
    const name = el.querySelector('#player-name').value.trim() || 'Master';
    try {
      const res = await createRoom(name, {});
      if (res.error) return showError(res.error);
      localStorage.setItem('bingo-session', JSON.stringify({ code: res.code, playerName: name, role: 'master' }));
      onNavigate('room', { role: 'master', code: res.code, room: res.room });
    } catch (err) {
      showError('No se pudo conectar al servidor. Asegurate de que el server esté corriendo.');
    }
  });

  el.querySelector('#btn-join').addEventListener('click', async () => {
    const name = el.querySelector('#player-name').value.trim() || 'Jugador';
    const code = el.querySelector('#room-code').value.trim().toUpperCase();
    if (!code || code.length < 4) return showError('Ingresá un código de 4 letras');
    try {
      const res = await joinRoom(code, name);
      if (res.error) return showError(res.error);
      localStorage.setItem('bingo-session', JSON.stringify({ code: res.code, playerName: name, role: 'player' }));
      onNavigate('room', { role: 'player', code: res.code, room: res.room });
    } catch (err) {
      showError('No se pudo conectar al servidor.');
    }
  });

  el.querySelector('#room-code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.querySelector('#btn-join').click();
  });

  el.querySelector('#btn-local').addEventListener('click', () => onNavigate('setup'));

  return el;
}
