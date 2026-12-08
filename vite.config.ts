import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Прототип намеренно собирается в статику с относительными путями:
// результат сборки (dist/) можно положить на любой хостинг, включая
// простой файловый сервер. Роутинг — HashRouter, поэтому rewrite-правила не нужны.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  // Встроенные движки живут в Web Worker (см. src/engine/builtin.worker.ts).
  // ES-формат воркера нужен, чтобы работал import chess.js внутри него.
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    chunkSizeWarningLimit: 1500,
  },
})
