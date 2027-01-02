import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'pruebas/recorridos',
  fullyParallel: true,
  // El scouting se prueba tal como se publica; lo que todavía no se publica, en la muestra.
  projects: [
    { name: 'publicada', testIgnore: /(admin|directorio|entrada)\.spec/, use: { baseURL: 'http://localhost:4173' } },
    { name: 'muestra', testMatch: /(admin|directorio|entrada)\.spec/, use: { baseURL: 'http://localhost:4174' } },
  ],
  use: { locale: 'es-MX', viewport: { width: 390, height: 844 },
    // Cámara simulada
    permissions: ['camera'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } },
  webServer: [
    { command: 'npx vite build && npm run preview -- --bypass-lock', url: 'http://localhost:4173', reuseExistingServer: false },
    { command: 'npx vite build --mode muestra --outDir dist-muestra && npx vite preview --outDir dist-muestra --port 4174 --strictPort --bypass-lock', url: 'http://localhost:4174', reuseExistingServer: false },
  ],
})
