import { limpiarTitulo, limpiarArtista } from '../src/utils/limpiarTitulo.js';
const casos = [
  ['Tití Me Preguntó (Video Oficial)', 'Tití Me Preguntó'],
  ['Shape of You [Lyrics]', 'Shape of You'],
  ['Bad Bunny - Dakiti (Official Audio)', 'Bad Bunny - Dakiti'],  // el split lo hace bestEffortMeta
  ['Artist - Song ft. Somebody (Official Video) [Lyrics]', 'Artist - Song ft. Somebody'],
  ['Flowers (feat. Somebody)', 'Flowers (feat. Somebody)'],
  ['Careless Whisper (Remix) [Official Video]', 'Careless Whisper (Remix)'],
  ['Bohemian Rhapsody - Live Aid', 'Bohemian Rhapsody - Live Aid'],
  ['Blinding Lights (Official Music Video)', 'Blinding Lights'],
  ['Levitating - Topic', 'Levitating'],
  ['Un verano sin ti (Explicit)', 'Un verano sin ti'],
  ['As It Was (Official Audio) (Lyrics)', 'As It Was'],
];
let mal = 0;
for (const [entrada, esperado] of casos) {
  const got = limpiarTitulo(entrada);
  const ok = got === esperado;
  if (!ok) mal++;
  console.log((ok ? 'OK  ' : 'FALLA') + ' "' + entrada + '" → "' + got + '"' + (ok ? '' : '  (esperado "' + esperado + '")'));
}
const art = [['Bad Bunny - Topic', 'Bad Bunny'], ['Artist VEVO', 'Artist'], ['The Weeknd', 'The Weeknd']];
for (const [e, x] of art) {
  const got = limpiarArtista(e);
  const ok = got === x;
  if (!ok) mal++;
  console.log((ok ? 'OK  ' : 'FALLA') + ' artista "' + e + '" → "' + got + '"');
}
console.log(mal === 0 ? 'TODO OK' : mal + ' FALLAS');
process.exit(mal === 0 ? 0 : 1);