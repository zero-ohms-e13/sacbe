import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-12-30T12:00:00-06:00')))

async function empezar(page: Page) {
  await page.goto('/')
  await page.getByLabel('Número de equipo').fill('90001')
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba')
  await page.getByRole('radio', { name: 'Sí', exact: true }).click()
  await page.getByRole('radio', { name: /Regional Yucatán/ }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('heading', { name: 'Faltan 16 días' })).toBeVisible()
}

test('sin conexión: busco un equipo, lo agrego, cierro, abro y todo sigue ahí', async ({ page, context }) => {
  await empezar(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.close()

  const otra = await context.newPage()
  await otra.goto('/equipos/agregar')
  await otra.getByLabel('Número, nombre o ciudad').fill('merida')
  const boton = otra.getByRole('button', { name: /^Agregar \d+/ }).first()
  const nombre = (await boton.getAttribute('aria-label'))!.replace(/^Agregar \d+ /, '')
  await boton.click()
  await expect(otra.getByText('quedó en la lista')).toBeVisible()
  await otra.close()

  const tercera = await context.newPage()
  await tercera.goto('/equipos')
  await expect(tercera.getByRole('heading', { name: '1 equipo' })).toBeVisible()
  await expect(tercera.getByText(nombre)).toBeVisible()
  await tercera.evaluate(() => document.fonts.ready)
  expect(await tercera.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length)).toBeGreaterThan(1)
})

test('agrego a mano, avisa si se repite y lo quito', async ({ page }) => {
  await empezar(page)
  await page.getByRole('link', { name: 'Agregar equipos' }).click()
  const buscar = page.getByLabel('Número, nombre o ciudad')
  await buscar.fill('90002')
  await page.getByLabel('Nombre del equipo').fill('Robots Inventados')
  await page.getByRole('button', { name: 'Agregar 90002' }).click()
  await expect(page.getByText('90002 Robots Inventados quedó en la lista.')).toBeVisible()
  await buscar.fill('90002')
  await expect(page.getByText('El 90002 ya está en la lista.')).toBeVisible()
  await buscar.fill('90001')
  await expect(page.getByText('Ese es tu equipo')).toBeVisible()

  await page.goto('/equipos/90002')
  await page.getByRole('button', { name: 'Quitar del evento' }).click()
  await page.getByRole('button', { name: 'Quitar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Equipos' })).toBeVisible()
})

test('busco en otro país, lo agrego y después funciona sin conexión', async ({ page, context }) => {
  await empezar(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.goto('/equipos/agregar')
  await page.getByRole('radio', { name: 'Rumania' }).click()
  await expect(page.getByText(/Rumania: \d+ equipos/)).toBeVisible()
  await expect.poll(() => page.evaluate(async () => !!(await caches.match('/catalogo/romania.json')))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('radio', { name: 'Rumania' }).click()
  await page.getByLabel('Número, nombre o ciudad').fill('bucharest')
  await page.getByRole('button', { name: /^Agregar \d+/ }).first().click()
  await expect(page.getByText('quedó en la lista')).toBeVisible()
  await page.getByRole('radio', { name: 'Otro país' }).click()
  await page.getByLabel('Otro país', { exact: true }).last().selectOption('canada')
  await expect(page.getByText('necesitas internet la primera vez')).toBeVisible()
})

test('agrego el logo de mi equipo y otro evento', async ({ page }) => {
  await empezar(page)
  await page.getByRole('link', { name: /\+ Logo/ }).click()
  await page.getByLabel('Archivo del logo').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no es imagen') })
  await expect(page.getByText('No se pudo abrir esa imagen')).toBeVisible()
  await page.getByLabel('Archivo del logo').setInputFiles({
    name: 'logo.svg', mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="green"/></svg>'),
  })
  await expect(page.getByText('Logo guardado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Quitar del evento' })).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Logo de Equipo de prueba' })).toBeVisible()

  await page.getByRole('link', { name: 'Agregar evento' }).click()
  await page.getByRole('radio', { name: 'Mundiales' }).click()
  await page.getByRole('radio', { name: /World Championship/ }).click()
  await page.getByRole('button', { name: 'Agregar evento' }).click()
  await expect(page.getByRole('radio', { name: /World Championship/ })).toBeChecked()
})

test('el ensayo y el regional tienen listas separadas', async ({ page }) => {
  await empezar(page)
  await page.goto('/equipos/agregar')
  await page.getByLabel('Número, nombre o ciudad').fill('merida')
  await page.getByRole('button', { name: /^Agregar \d+/ }).first().click()
  await page.getByRole('link', { name: 'Inicio' }).click()
  await expect(page.getByText('1 equipo', { exact: true })).toBeVisible()
  await page.getByRole('radio', { name: /Regional Yucatán/ }).click()
  await expect(page.getByText('Agrega a los equipos que van al evento')).toBeVisible()
})

test.describe('lista del evento con internet', () => {
  test.use({ serviceWorkers: 'block' })
  test('avisa si no está publicada, si falla, y agrega cuando ya está', async ({ page }) => {
    await empezar(page)
    await page.getByRole('radio', { name: /Regional Yucatán/ }).click()
    await page.getByRole('link', { name: 'Equipos', exact: true }).click()
    const url = '**/rest/v1/events/2026/MXMQ/teams'
    const traer = page.getByRole('button', { name: 'Traer lista del evento' })
    await page.route(url, (r) => r.fulfill({ json: [] }))
    await traer.click()
    await expect(page.getByText('Todavía no está publicada')).toBeVisible()
    await page.route(url, (r) => r.abort())
    await traer.click()
    await expect(page.getByText('No se pudo traer la lista')).toBeVisible()
    await page.route(url, (r) => r.fulfill({ json: [{ teamNumber: 90001 }, { teamNumber: 90005 }] }))
    await page.route('**/rest/v1/teams/*', (r) => r.fulfill({ json: { number: Number(r.request().url().split('/').pop()), name: 'Desde internet' } }))
    await traer.click()
    await expect(page.getByText('La lista tiene 2 equipos. Se agregaron 1.')).toBeVisible()
    await expect(page.getByRole('heading', { name: '1 equipo' })).toBeVisible()
  })
})

test('se puede instalar: el manifiesto y sus íconos existen', async ({ request }) => {
  const manifiesto = await (await request.get('/manifest.webmanifest')).json()
  expect(manifiesto).toMatchObject({ name: 'Sacbé', display: 'standalone' })
  for (const icono of manifiesto.icons) {
    expect((await request.get(icono.src)).headers()['content-type']).toBe('image/png')
  }
})

test('no deja empezar con datos incompletos', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByText('Escribe el número de tu equipo')).toBeVisible()
  await expect(page.getByText('Escribe el nombre de tu equipo')).toBeVisible()
  await expect(page.getByText('Elige Sí o No')).toBeVisible()
})

for (const [nombre, width, height, oscuro] of [
  ['celular', 390, 844, false], ['celular-oscuro', 390, 844, true],
  ['tableta', 800, 1280, false], ['tableta-horizontal', 1280, 800, false],
] as const) {
  test(`se ve bien en ${nombre}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ colorScheme: oscuro ? 'dark' : 'light', reducedMotion: 'reduce' })
    const foto = async (n: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      for (const b of await page.locator('main button, nav a').all()) {
        expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(56)
      }
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: info.outputPath(`${n}.png`) })
    }
    await page.goto('/')
    await page.getByLabel('Número de equipo').fill('39538')
    await expect(page.getByText('Zero-Ohms Robotics', { exact: true })).toBeVisible()
    await foto('1-bienvenida')
    await page.reload()
    await empezar(page)
    await page.goto('/equipos/agregar')
    await page.getByLabel('Número, nombre o ciudad').fill('merida')
    for (let i = 0; i < 6; i++) {
      await page.getByRole('button', { name: /^Agregar \d+/ }).first().click()
      await expect(page.getByText('✓ Listo')).toHaveCount(i + 1)
    }
    await foto('3-agregar')
    for (const [n, ruta] of [['2-inicio', '/'], ['4-equipos', '/equipos'], ['5-perfil', '/equipos/22571'], ['6-mas', '/mas']] as const) {
      await page.goto(ruta)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await foto(n)
    }
  })
}
