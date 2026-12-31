/* Versión de la app. Es LA fuente de verdad: la ve la pantalla de
   inicio y sirve para confirmar que estamos todos con lo último.

   Regla al trabajar: cada cosa que se agregue o modifique (y se
   commitee) sube el número —
     · arreglo  → patch   (1.5.0 → 1.5.1)
     · mejora   → minor   (1.5.0 → 1.6.0)
     · cambio grande / algo que rompe lo anterior → major

   Historial: 1.0.0 juego usable · 1.1.0 rediseño · 1.2.0 backend
   YouTube + seguridad · 1.3.0 UX completa · 1.4.0 pulido (banner,
   cuenta regresiva, favicon) · 1.5.0 link de invitación, feedback
   al tachar, cartón en la espera y tests E2E · 1.5.1 versión visible
   en la home y toast de copiado más corto · 1.6.0 reacciones en
   vivo, estadísticas de la partida y avisos de sala · 1.6.1 títulos
   de YouTube/iTunes limpios, escape de títulos y dedupe del catálogo.
   1.7.0 audio compartido entre las dos vistas del juego, reanudar · 1.8.0 rediseño de la consola del host, toast sin duplicar
   sin reiniciar la canción y audio en el modo online. */
export const APP_VERSION = '1.8.0';
