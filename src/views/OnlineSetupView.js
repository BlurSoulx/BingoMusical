import { createRoom, joinRoom, getSocket, disconnect } from '../services/socketService.js';
import { icon } from '../components/icons.js';

export function OnlineSetupView({ onNavigate, params }) {
  const el = document.createElement('div');
  el.className = 'view setup-view online-view';

  el.innerHTML = `
    <div class="setup-header">
      <button class="btn btn-ghost btn-icon" id="btn-back" aria-label="Volver">${icon('arrowLeft', { size: 20 })}</button>
      <div class="online-title-row">
        <h1>Jugar Online</h1>
        <span class="live-badge" id="conn-status" data-state="offline">Offline</span>
      </div>
      <p class="text-secondary">Creá una sala o unite con la de tus amigos</p>
    </div>

    <div class="conn-retry" id="conn-retry" hidden>
      <button class="btn btn-secondary btn-sm" id="btn-retry">REINTENTAR</button>
      <span class="conn-retry-msg" id="conn-error-msg"></span>
    </div>

    <section class="online-field">
      <label class="field-label" for="player-name">Tu nombre</label>
      <input type="text" id="player-name" class="nb-input" placeholder="Ej: Facu" maxlength="20"
             autocomplete="nickname" enterkeyhint="next" />
      <p class="field-help">Así te van a ver el resto en la sala.</p>
      <p class="field-error" id="name-error" hidden></p>
    </section>

    <div class="online-paths">
      <section class="path-card">
        <div class="path-head">
          <span class="path-icon path-icon--host" aria-hidden="true">${icon('people', { size: 20 })}</span>
          <div class="path-text">
            <h2 class="path-title">Crear sala</h2>
            <p class="path-desc">Abrís la sala y le pasás el código a tus amigos.</p>
          </div>
        </div>
        <button class="btn btn-primary btn-lg" id="btn-create">CREAR SALA</button>
        <p class="field-error" id="create-error" hidden></p>
      </section>

      <section class="path-card">
        <div class="path-head">
          <span class="path-icon path-icon--join" aria-hidden="true">${icon('arrowEnter', { size: 20 })}</span>
          <div class="path-text">
            <h2 class="path-title">Unirse con código</h2>
            <p class="path-desc">Poné el código de 4 letras que te mandó el anfitrión.</p>
          </div>
        </div>
        <label class="field-label" for="room-code">Código de la sala</label>
        <input type="text" id="room-code" class="nb-input nb-input-code" placeholder="9RYJ"
               maxlength="4" inputmode="text" autocapitalize="characters" spellcheck="false"
               autocomplete="off" enterkeyhint="go" />
        <button class="btn btn-accent btn-lg" id="btn-join">ENTRAR</button>
        <p class="field-error" id="join-error" hidden></p>
      </section>
    </div>

    <div class="online-solo">
      <button class="btn btn-ghost btn-sm" id="btn-local">Jugar sin conexión</button>
    </div>
  `;

  const connStatus = el.querySelector('#conn-status');
  const retryBtn = el.querySelector('#btn-retry');
  const retryWrap = el.querySelector('#conn-retry');
  const connMsg = el.querySelector('#conn-error-msg');
  const nameInput = el.querySelector('#player-name');
  const codeInput = el.querySelector('#room-code');

  // Nombre guardado: no hay que volver a escribirlo en cada partida.
  try {
    const guardado = localStorage.getItem('bingo-player-name');
    if (guardado && !nameInput.value) nameInput.value = guardado;
  } catch { /* sin storage */ }

  // Vino por link de invitación (?room=XXXX): precargar el código.
  if (params && params.invite) {
    codeInput.value = params.invite;
    params.invite = null;
  }

  const errOf = (id) => el.querySelector('#' + id);
  function showError(id, msg) {
    const node = errOf(id);
    node.textContent = msg;
    node.hidden = false;
  }
  function clearErrors() {
    ['name-error', 'create-error', 'join-error'].forEach((id) => {
      const n = errOf(id);
      n.hidden = true;
      n.textContent = '';
    });
  }

  // ── Nombre: solo letras/números/espacios, sin começar vacío ──
  function readName() {
    const name = nameInput.value.trim();
    if (!name) {
      showError('name-error', 'Poné tu nombre para que los demás te reconozcan.');
      nameInput.focus();
      return null;
    }
    errOf('name-error').hidden = true;
    try { localStorage.setItem('bingo-player-name', name); } catch { /* sin storage */ }
    return name;
  }

  /* Guardar apenas se termina de escribir: así, si cierran la pestaña
     sin crear la sala, el nombre ya quedó. */
  nameInput.addEventListener('change', () => {
    const v = nameInput.value.trim();
    if (v) { try { localStorage.setItem('bingo-player-name', v); } catch { /* sin storage */ } }
  });

  nameInput.addEventListener('input', () => {
    if (nameInput.value.trim()) errOf('name-error').hidden = true;
  });

  // ── Código: mayúsculas siempre, limpiar al escribir ──
  codeInput.addEventListener('input', () => {
    const clean = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (clean !== codeInput.value) codeInput.value = clean;
    if (clean.length === 4) errOf('join-error').hidden = true;
  });

  codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.querySelector('#btn-join').click();
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.querySelector('#btn-create').focus();
  });

  // ── Estado de conexión ──
  // socket.io solo trae mensajes genericos de red; se traducen a lo que le
  // paso al usuario y lo no reconocido se muestra tal cual.
  function describeConnError(err) {
    const msg = (err && err.message) || 'Error desconocido';
    if (/timeout/i.test(msg)) return 'Se agotó el tiempo de espera del servidor';
    if (/xhr poll/i.test(msg)) return 'El servidor no respondió a la petición';
    if (/websocket/i.test(msg)) return 'No se pudo abrir la conexión';
    if (/cors|blocked/i.test(msg)) return 'El navegador bloqueó la conexión (CORS)';
    return msg;
  }
  function setConn(state) {
    connStatus.dataset.state = state;
    connStatus.textContent = state === 'live' ? 'Live' : 'Offline';
  }

  let onConnError = null;
  function watchConnection() {
    const socket = getSocket();
    if (onConnError) socket.off('connect_error', onConnError);
    if (socket.connected) {
      setConn('live');
      retryWrap.hidden = true;
      return;
    }
    setConn('offline');
    retryWrap.hidden = true;
    socket.once('connect', () => {
      setConn('live');
      retryWrap.hidden = true;
    });
    onConnError = (err) => {
      setConn('offline');
      connMsg.textContent = describeConnError(err);
      retryWrap.hidden = false;
    };
    socket.on('connect_error', onConnError);
  }

  watchConnection();

  /* Al salir de la vista: sin esto el listener `connect_error` quedaba
     vivo y tocaba el DOM de una pantalla ya destruida. */
  el._cleanup = () => {
    if (onConnError) getSocket()?.off('connect_error', onConnError);
  };

  retryBtn.addEventListener('click', () => {
    disconnect();
    watchConnection();
  });

  // ── Navegación ──
  el.querySelector('#btn-back').addEventListener('click', () => onNavigate('home'));
  el.querySelector('#btn-local').addEventListener('click', () => onNavigate('setup'));

  // ── Crear sala ──
  el.querySelector('#btn-create').addEventListener('click', async () => {
    clearErrors();
    const name = readName();
    if (!name) return;
    try {
      const res = await createRoom(name, {});
      if (res.error) return showError('create-error', res.error);
      localStorage.setItem('bingo-session', JSON.stringify({ code: res.code, playerName: name, role: 'master', token: res.token }));
      onNavigate('room', { role: 'master', code: res.code, room: res.room });
    } catch {
      showError('create-error', 'No se pudo conectar al servidor. Asegurate de que el server esté corriendo.');
    }
  });

  // ── Unirse ──
  el.querySelector('#btn-join').addEventListener('click', async () => {
    clearErrors();
    const name = readName();
    if (!name) return;
    const code = codeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      showError('join-error', 'El código tiene 4 letras. Ej: 9RYJ');
      codeInput.focus();
      return;
    }
    try {
      const res = await joinRoom(code, name);
      if (res.error) return showError('join-error', res.error);
      localStorage.setItem('bingo-session', JSON.stringify({ code: res.code, playerName: name, role: 'player', token: res.token }));
      onNavigate('room', { role: 'player', code: res.code, room: res.room });
    } catch {
      showError('join-error', 'No se pudo conectar al servidor.');
    }
  });

  return el;
}
