// Dibuja el ícono provisional de la app. Uso: node herramientas/iconos.mjs
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const letra = readFileSync('node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2', 'base64')
const navegador = await chromium.launch()
for (const lado of [192, 512]) {
  const pagina = await navegador.newPage({ viewport: { width: lado, height: lado } })
  await pagina.setContent(`<style>
    @font-face { font-family: C; src: url(data:font/woff2;base64,${letra}) }
    body { margin: 0; height: 100vh; display: grid; place-items: center; background: #590202; color: #F3E2C1; font: 58vh/1 C }
  </style>S`)
  await pagina.evaluate(() => document.fonts.ready)
  await pagina.screenshot({ path: `public/icono-${lado}.png` })
}
await navegador.close()
