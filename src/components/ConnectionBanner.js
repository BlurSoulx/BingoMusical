import { onConnect, onDisconnect, getSocket } from '../services/socketService.js';
import { showToast } from './Toast.js';

/* Barra de estado de conexión para las partidas online.
   Se inserta en #app EN EL FLUJO (main.js la monta antes que la vista),
   así ocupa su propio espacio: no tapa la flecha de salir ni el cartón,
   y sobrevive a los re-renders de la vista. Devuelve su limpieza. */
export function ConnectionBanner() {
  const el = document.createElement('div');
  el.className = 'conn-banner';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.hidden = true;

  const mostrar = (texto) => {
    el.textContent = texto;
    el.hidden = false;
  };
  const ocultar = () => { el.hidden = true; };

  // Si la vista se monta con el enlace ya caído, que se note desde el inicio.
  const socket = getSocket();
  if (socket && socket.connected === false) {
    mostrar('Sin conexión · reconectando…');
  }

  const offDisconnect = onDisconnect((reason) => {
    // 'io client disconnect' = el usuario salió a propósito: nada que avisar.
    if (reason === 'io client disconnect') return;
    mostrar('Sin conexión · reconectando…');
  });

  const offConnect = onConnect(() => {
    const estabaCaido = !el.hidden;
    ocultar();
    if (estabaCaido) showToast('Conectado de nuevo', 'success');
  });

  (document.querySelector('#app') || document.body).appendChild(el);

  return () => {
    offDisconnect();
    offConnect();
    el.remove();
  };
}