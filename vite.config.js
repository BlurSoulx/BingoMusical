import { defineConfig } from 'vite';

export default defineConfig({
  base: '/BingoMusical/',
  root: '.',
  publicDir: 'public',
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'docs',
    emptyOutDir: true,
  },
});
