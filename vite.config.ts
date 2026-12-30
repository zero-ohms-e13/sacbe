import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import paquete from './package.json' with { type: 'json' }

export default defineConfig({
  define: { __VERSION__: JSON.stringify(paquete.version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La app nunca se actualiza sola: el coach decide cuándo.
      registerType: 'prompt',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: 'index.html',
      },
      manifest: {
        name: 'Sacbé',
        short_name: 'Sacbé',
        description: 'Scouting y directorio de equipos de FTC',
        lang: 'es-MX',
        start_url: '/',
        display: 'standalone',
        background_color: '#FBF4E6',
        theme_color: '#590202',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['pruebas/unidad/**/*.test.ts'], setupFiles: ['fake-indexeddb/auto'] },
})
