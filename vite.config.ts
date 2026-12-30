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
        // México va siempre incluido; los demás países se guardan la primera vez que se eligen.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'catalogo/{mexico,paises}.json'],
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/catalogo/'),
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'catalogos', cacheableResponse: { statuses: [200] } },
        }],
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
  test: { include: ['pruebas/{unidad,base}/**/*.test.ts'], setupFiles: ['fake-indexeddb/auto'], testTimeout: 30_000, hookTimeout: 60_000 },
})
