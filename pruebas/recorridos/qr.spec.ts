import { expect, test, type Browser, type Page } from '@playwright/test'
import { empezar } from './comun'

const base = 'http://localhost:4173'

/** La cámara de este dispositivo ve lo que se le "pinte": la pantalla del otro, inclinada, con fondo y ruido. */
async function dispositivo(browser: Browser, listo = true, ancho = 390, alto = 844) {
  const contexto = await browser.newContext({ baseURL: base, viewport: { width: ancho, height: alto } })
  const page = await contexto.newPage()
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00-06:00'))
  await page.addInitScript(() => {
    const lienzo = document.createElement('canvas')
    lienzo.width = 1280
    lienzo.height = 720
    const c = lienzo.getContext('2d')!
    c.fillRect(0, 0, 1280, 720)
    navigator.mediaDevices.getUserMedia = async () => lienzo.captureStream(30)
    Object.assign(window, { pintar: async (url: string) => {
      const img = await createImageBitmap(await (await fetch(url)).blob())
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.fillStyle = '#6b5a4a'
      c.fillRect(0, 0, 1280, 720)
      c.translate(640, 360)
      c.rotate(0.07)
      c.filter = 'blur(0.6px) contrast(0.8)'
      c.drawImage(img, -320, -320, 640, 640)
      c.filter = 'none'
      for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? '#fff6' : '#0006'; c.fillRect(Math.random() * 900 - 450, Math.random() * 700 - 350, 2, 2) }
    } })
  })
  if (listo) await empezar(page)
  else await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await contexto.setOffline(true)
  return page
}
async function agregar(page: Page, ...numeros: number[]) {
  await page.goto('/equipos/agregar')
  for (const n of numeros) {
    await page.getByLabel('Número, nombre o ciudad').fill(String(n))
    await page.getByLabel('Nombre del equipo').fill(`Equipo ${n}`)
    await page.getByRole('button', { name: `Agregar ${n}` }).click()
    await expect(page.getByText(`${n} quedó en la lista`)).toBeVisible()
  }
}
/** Pone la cámara de uno frente a la pantalla del otro hasta que termine. */
async function apuntar(desde: Page, hacia: Page) {
  await hacia.getByRole('button', { name: 'Leer códigos QR' }).click()
  const ventana = hacia.getByRole('dialog', { name: 'Leer códigos QR' })
  await expect(ventana).toBeVisible()
  const fin = Date.now() + 20_000
  while (await ventana.isVisible() && Date.now() < fin) {
    const foto = await desde.getByRole('dialog').getByRole('img').screenshot()
    await hacia.evaluate((u) => (window as unknown as { pintar(u: string): Promise<void> }).pintar(u), `data:image/png;base64,${foto.toString('base64')}`)
    await hacia.waitForTimeout(60)
  }
  await expect(ventana).toHaveCount(0)
}
async function aScout(page: Page) {
  await page.goto('/mas')
  await page.getByRole('button', { name: 'Cambiar a Scout' }).click()
  await page.getByLabel('Crea un PIN').fill('1234')
  await page.getByRole('button', { name: 'Crear PIN' }).click()
  await expect(page.getByText('Modo Scout 1.')).toBeVisible()
}

test('sin conexión: el coach lee los códigos del scout, y leerlos otra vez no cambia nada', async ({ browser }, info) => {
  const [scout, coach] = await Promise.all([dispositivo(browser), dispositivo(browser)])
  await agregar(scout, 90101, 90102, 90103, 90104)
  await scout.goto('/equipos/90101/ficha')
  await scout.getByRole('radio', { name: 'Swerve' }).click()
  await scout.locator('[data-pregunta=estrategia]').getByRole('textbox').fill('Primero la HIVE, después la FLOWER')
  await expect(scout.getByText('2 de 18')).toBeVisible()
  await aScout(scout)
  await scout.goto('/datos')
  await scout.getByRole('button', { name: 'Mostrar códigos QR' }).click()
  await expect(scout.getByRole('dialog').getByRole('img')).toBeVisible()
  await scout.screenshot({ path: info.outputPath('mostrar.png') })
  await coach.goto('/datos')
  await apuntar(scout, coach)
  await expect(coach.getByText('4 equipos nuevos, 1 ficha nueva')).toBeVisible()
  await apuntar(scout, coach)
  await expect(coach.getByText('Ya tenías todo. No cambió nada.')).toBeVisible()
  await scout.getByRole('button', { name: 'Ya lo recibió' }).click()
  await expect(scout.getByText('Listo.', { exact: true })).toBeVisible()
  await scout.goto('/')
  await expect(scout.getByRole('link', { name: 'Agregar equipos' })).toBeVisible()
  await expect(scout.getByText('Falta enviarle al coach')).toHaveCount(0)
  await coach.goto('/equipos/90101')
  for (const t of ['Swerve', 'Primero la HIVE, después la FLOWER']) await expect(coach.getByText(t, { exact: true })).toBeVisible()
})

test('una tableta nueva empieza leyendo la lista del coach, sin notas suyas', async ({ browser }) => {
  const [coach, nueva] = await Promise.all([dispositivo(browser), dispositivo(browser, false)])
  await agregar(coach, 90101, 90102)
  await coach.goto('/equipos/90101')
  await coach.getByLabel('Mis notas').fill('SECRETO')
  await coach.goto('/datos')
  await coach.getByRole('button', { name: 'Mostrar códigos QR' }).click()
  await apuntar(coach, nueva)
  await expect(nueva.getByText('2 equipos')).toBeVisible()
  await nueva.goto('/equipos/90101')
  await expect(nueva.getByRole('heading', { name: 'Puntajes' })).toBeVisible()
  await expect(nueva.getByText('SECRETO')).toHaveCount(0)
})

test('sin permiso de cámara lo explica y deja cerrar', async ({ browser }) => {
  const page = await dispositivo(browser)
  await page.goto('/datos')
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError') } })
  await page.getByRole('button', { name: 'Leer códigos QR' }).click()
  await expect(page.getByText('La app no tiene permiso para usar la cámara.')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

for (const [nombre, ancho, alto] of [['celular', 390, 844], ['chico', 320, 640], ['acostado', 844, 390], ['tableta', 800, 1280], ['tableta-horizontal', 1280, 800]] as const) {
  test(`los códigos se ven completos en ${nombre}`, async ({ browser }, info) => {
    const page = await dispositivo(browser, true, ancho, alto)
    await agregar(page, 90101, 90102)
    await page.goto('/datos')
    await page.screenshot({ path: info.outputPath('datos.png') })
    await page.getByRole('button', { name: 'Mostrar códigos QR' }).click()
    const img = page.getByRole('dialog').getByRole('img')
    await expect(img).toBeVisible()
    await expect(img).toBeInViewport({ ratio: 1 })
    const caja = (await img.boundingBox())!
    expect(Math.abs(caja.width - caja.height)).toBeLessThan(2)
    expect(caja.width).toBeGreaterThan(280)
    await page.screenshot({ path: info.outputPath('mostrar.png') })
    await page.getByRole('button', { name: 'Cerrar' }).click()
    await page.getByRole('button', { name: 'Leer códigos QR' }).click()
    await expect(page.getByText('Buscando…')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Cerrar' })).toBeInViewport()
    await page.screenshot({ path: info.outputPath('leer.png') })
  })
}
