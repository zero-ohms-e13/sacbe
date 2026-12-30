import { expect, test, type Page } from '@playwright/test'

async function empezar(page: Page) {
  await page.goto('/')
  await page.getByLabel('Número de equipo').fill('90001')
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba')
  await page.getByRole('radio', { name: 'Sí' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('heading', { name: 'Equipo de prueba' })).toBeVisible()
}

test('sin conexión: cierro, abro y todo sigue ahí', async ({ page, context }) => {
  await empezar(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.close()

  const otra = await context.newPage()
  await otra.goto('/')
  await expect(otra.getByRole('heading', { name: 'Equipo de prueba' })).toBeVisible()
  await expect(otra.getByText('Regional Yucatán')).toBeVisible()
  // Una dirección interna también abre sin conexión, y las tipografías están guardadas.
  await otra.goto('/mas')
  await expect(otra.getByRole('heading', { name: 'Datos en este dispositivo' })).toBeVisible()
  await otra.evaluate(() => document.fonts.ready)
  expect(await otra.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length)).toBeGreaterThan(1)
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

test('el modo oscuro se recuerda', async ({ page }, info) => {
  await empezar(page)
  await page.getByRole('link', { name: 'Más' }).click()
  await page.getByRole('radio', { name: 'Oscuro' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.screenshot({ path: info.outputPath('oscuro.png') })
})

for (const [nombre, width, height] of [['celular', 390, 844], ['tableta', 800, 1280], ['tableta-horizontal', 1280, 800]] as const) {
  test(`se ve bien en ${nombre}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.screenshot({ path: info.outputPath('bienvenida.png') })
    await empezar(page)
    for (const ruta of ['/', '/mas']) {
      await page.goto(ruta)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      for (const b of await page.locator('main button, nav a').all()) {
        expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(56)
      }
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: info.outputPath(`${nombre}${ruta.replace('/', '-')}.png`) })
    }
  })
}
