import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'pruebas/recorridos',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173', locale: 'es-MX', viewport: { width: 390, height: 844 },
    // Cámara simulada
    permissions: ['camera'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } },
  webServer: { command: 'npx vite build --mode muestra && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
})
