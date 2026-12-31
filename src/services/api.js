// URL base del backend.
// - Con VITE_SOCKET_URL (Pages/Render): URL absoluta del server.
// - Sin ella (dev): raíz del origen, para que el proxy de Vite de /api alcance.
//   NUNCA anteponer BASE_URL: /BingoMusical/api/... lo responde el SPA, no el server.
const BACKEND_URL = (import.meta.env?.VITE_SOCKET_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  if (BACKEND_URL) return `${BACKEND_URL}${path}`;
  return path;
}
