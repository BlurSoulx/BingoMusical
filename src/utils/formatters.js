export function formatYear(year) {
  return `(${year})`;
}

/* Tiempo transcurrido en m:ss (estadísticas de partida). */
/* Tiempo de reacción de la sala: segundos con coma (2,4 s) y, si se
   pasa de un minuto, cae en m:ss. */
export function formatReaction(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 60000) return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
  return formatElapsed(ms);
}

export function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}