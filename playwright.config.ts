import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'pruebas/recorridos',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173', locale: 'es-MX', viewport: { width: 390, height: 844 } },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
})
