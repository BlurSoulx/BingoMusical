/* Limpieza de títulos que vienen de YouTube (playlist / búsqueda).
   YouTube llega con ruido de presentación: "(Video Oficial)",
   "[Lyrics]", "- Topic", "VEVO"... Nada de eso sirve en una card.

   Regla: se quita SOLO el ruido. Los créditos se conservan:
   feat. / ft. / ft y las versiones (live, remix, cover) quedan intactos,
   porque cambian la canción de verdad.

   Un segmento entre ( ) o [ ] se borra únicamente si COMPLETO es ruido
   conocido: así "(feat. Alguien)" jamás se toca." */

const FRASES_RUIDO = [
  'official video', 'official music video', 'official audio',
  'official lyric video', 'official lyrics', 'lyric video', 'lyrics',
  'lyric', 'music video', 'video oficial', 'audio oficial',
  'video musical oficial', 'letra', 'letras',
  'video', 'audio', 'hd', '4k', 'hq', 'mv',
  'visualizer', 'topic', 'vevo', 'explicit', 'explicit album',
  'clean', 'full album', 'album completo', 'out now', 'streaming now',
];

const escapaRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALT = FRASES_RUIDO.map(escapaRe).join('|');
/* Segmento completo entre paréntesis o corchetes que es puro ruido. */
const SEGMENTO_RUIDO = new RegExp(
  `\\((?:${ALT})\\)|\\[(?:${ALT})\\]`,
  'gi',
);
/* Ruido pegado al principio o al final sin paréntesis:
   "Canción - Official Video", "Lyrics | Canción". */
const RUIDO_SUELTO = new RegExp(
  `^(?:${ALT})\\s*(?:[-–—|:•.]\\s*)|\\s*(?:[-–—|:•.]\\s*)(?:${ALT})$`,
  'gi',
);

/** Quita el ruido de presentación de un título. Si no queda nada
    legible devuelve el original (mejor un título sucio que vacío). */
export function limpiarTitulo(texto) {
  const original = String(texto ?? '').trim();
  if (!original) return original;
  let s = original;
  /* Varias pasadas: "Canción (Official Video) [Lyrics]". */
  for (let i = 0; i < 3; i++) {
    const limpio = s
      .replace(SEGMENTO_RUIDO, ' ')
      .replace(RUIDO_SUELTO, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[\s\-–—|:•]+$/, '')
      .replace(/^[\s\-–—|:•]+/, '')
      .trim();
    if (limpio === s) break;
    s = limpio;
  }
  return s || original;
}

/** Igual, para el nombre del canal/artista: saca "- Topic", "VEVO"
    y compañía sin tocar el nombre real. */
export function limpiarArtista(texto) {
  let s = limpiarTitulo(texto);
  s = s.replace(/\s*-\s*topic\s*$/i, '');
  s = s.replace(/\s*\bvevo\b\s*$/i, '');
  return s.trim() || limpiarTitulo(texto);
}
