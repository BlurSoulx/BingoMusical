# Tachados / BingoMusical

App de bingo musical (Vite + JS vanilla, sin framework). Comandos:

- `pnpm dev` → servidor (3001) + vite (5173), forma móvil centrada.
- `pnpm build` → compila en `docs/` (GitHub Pages). Antes de commitear
  correrlo con `$env:VITE_SOCKET_URL='https://tachados-track-and-mark.onrender.com'`.
- `pnpm test:e2e` → Playwright (levanta servidor y vite si no están).
- `node scripts/simulate-game.mjs` → simulación de partida con muchos jugadores.

## Versión

Está en `src/version.js` (`APP_VERSION`) y se muestra en la home.
**Cada cambio que se commitee tiene que mover el número**: patch para
arreglos, minor para mejoras, major para cambios grandes. Si el número
no cambió, no debería haber código cambiado.

## Reglas que no se negocian

- Mobile-first, dark, sin PWA, sin pull-to-refresh, sin login ni base
  de datos (todo en memoria / `localStorage`).
- Estilos en `src/styles/`; `src/styles-legacy/` se conserva intacto.
- Iconos Fluent 24 Filled; sin SVGs inline para texturas.
- Sin flechas ni dots en el carrousel; sin preview de audio para jugadores.
- `pnpm build` tiene que pasar siempre y los commits van por lotes.
