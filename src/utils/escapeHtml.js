/* Escapa texto para interpolarlo en innerHTML sin riesgo de XSS.
   Los nombres de jugador llegan del cliente: jamás confiar en ellos. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
