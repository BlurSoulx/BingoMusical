import { defineConfig } from '@playwright/test';

/* E2E de punta a punta: levanta el servidor y vite si no están corriendo
   (reuseExistingServer: si ya los tenés abiertos, los usa tal cual). */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  /* Las salas viven en memoria en un único backend: en paralelo se
     pisarían entre tests. */
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 390, height: 844 }, /* Moto One Fusion */
    locale: 'es-AR',
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'node server.js', port: 3001, reuseExistingServer: true, timeout: 30_000 },
    { command: 'pnpm exec vite', port: 5173, reuseExistingServer: true, timeout: 30_000 },
  ],
});
