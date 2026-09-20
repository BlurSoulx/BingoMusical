import { createRoom, joinRoom, getSocket } from '../services/socketService.js';

export function OnlineSetupView({ onNavigate }) {
  const el = document.createElement('div');
  el.className = 'view setup-view';

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-sm" id="btn-back">← Volver</button>
      <h1>Jugar Online</h1>
      <p class="text-secondary">Creá una sala o unite con un código</p>
    </div>

    <div class="conn-status" id="conn-status">Conectando al servidor...</div>

    <section class="setup-section">
      <h2 class="section-label">Tu Nombre</h2>
      <input type="text" id="player-name" class="nb-input" placeholder="Escribí tu nombre..." maxlength="20" />
    </section>

    <section class="setup-section">
      <button class="btn btn-primary btn-lg" id="btn-create" style="width:100%;">CREAR SALA</button>
    </section>

    <section class="setup-section" style="text-align:center;">
      <div style="color:var(--color-muted);margin-bottom:var(--sp-3);font-family:var(--font-mono);">— o —</div>
    </section>

    <section class="setup-section">
      <h2 class="section-label">Unirse con Código</h2>
      <input type="text" id="room-code" class="nb-input nb-input-code" placeholder="CÓDIGO" maxlength="4" />
      <button class="btn btn-accent" id="btn-join" style="width:100%;margin-top:var(--sp-3);">ENTRAR</button>
      <div id="error-msg" class="nb-error" style="display:none;"></div>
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
    connStatus.className = 'conn-status connected';
  } else {
    socket.once('connect', () => {
      connStatus.textContent = 'Conectado al servidor';
      connStatus.className = 'conn-status connected';
    });
    socket.once('connect_error', (err) => {
      connStatus.textContent = 'Error de conexion: ' + err.message;
      connStatus.className = 'conn-status error';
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
      showError('No se pudo conectar al servidor. Asegurate de que el server este corriendo.');
    }
  });

  el.querySelector('#btn-join').addEventListener('click', async () => {
    const name = el.querySelector('#player-name').value.trim() || 'Jugador';
    const code = el.querySelector('#room-code').value.trim().toUpperCase();
    if (!code || code.length < 4) return showError('Ingresa un codigo de 4 letras');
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
