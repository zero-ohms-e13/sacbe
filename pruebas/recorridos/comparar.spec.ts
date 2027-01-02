import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { empezar, HOY } from './comun'

const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length

test.beforeEach(({ page }) => page.clock.setFixedTime(HOY))

async function agregar(page: Page, ...numeros: number[]) {
  await page.goto('/equipos/agregar')
  for (const n of numeros) {
    await page.getByLabel('Número, nombre o ciudad').fill(String(n))
    await page.getByLabel('Nombre del equipo').fill(`Robot inventado ${n}`)
    await page.getByRole('button', { name: `Agregar ${n}` }).click()
    await expect(page.getByText(`${n} quedó en la lista`)).toBeVisible()
  }
}
const lista = (page: Page) => page.getByRole('button', { name: /^Arrastrar/ }).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')!.slice(10)))

test('el coach opina, arma su lista sin conexión y la imprime en una hoja', async ({ page, context }, info) => {
  await empezar(page)
  await agregar(page, 90002, 90003, 90004)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.goto('/equipos/90003')
  await expect(page.getByText('Con poca información: ningún partido visto.')).toBeVisible()
  const manejo = page.getByRole('radiogroup', { name: 'Manejo' })
  await manejo.getByRole('radio', { name: '5 estrellas' }).click()
  await expect(page.getByText('Fluido, aun con tráfico o defensa.')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Hablar con ellos' }).click()
  await page.getByLabel('Mis notas').fill('Buen intake')
  await page.getByRole('button', { name: 'Agregar a la lista de alianzas' }).click()
  await expect(page.getByRole('button', { name: /lugar 1/ })).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('Hablar con ellos:')).toBeVisible()
  await page.getByRole('link', { name: 'Lista de alianzas' }).click()
  await page.getByRole('button', { name: 'Agregar 90002' }).click()
  await page.getByRole('button', { name: 'Agregar 90004' }).click()
  await expect.poll(() => lista(page)).toEqual(['90003', '90002', '90004'])
  await page.getByRole('button', { name: 'Subir 90004' }).click()
  await expect.poll(() => lista(page)).toEqual(['90003', '90004', '90002'])

  // Arrastra el primero hasta el final.
  await page.getByRole('button', { name: 'Arrastrar 90003' }).scrollIntoViewIfNeeded()
  await page.setViewportSize({ width: 1000, height: 1600 })
  const de = (await page.getByRole('button', { name: 'Arrastrar 90003' }).boundingBox())!
  const a = (await page.getByRole('button', { name: 'Quitar 90002' }).boundingBox())!
  await page.mouse.move(de.x + 20, de.y + 20)
  await page.mouse.down()
  await page.mouse.move(de.x + 20, a.y + 40, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => lista(page)).toEqual(['90004', '90002', '90003'])
  // Y con el dedo, de regreso al primer lugar.
  const dedo = await context.newCDPSession(page)
  const x = de.x + 20
  const toque = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    dedo.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] })
  const desde = (await page.getByRole('button', { name: 'Arrastrar 90003' }).boundingBox())!.y + 20
  await toque('touchStart', desde)
  for (let i = 1; i <= 8; i++) await toque('touchMove', desde + ((de.y - desde) * i) / 8)
  await toque('touchEnd')
  await expect.poll(() => lista(page)).toEqual(['90003', '90004', '90002'])
  await page.getByRole('button', { name: 'Quitar 90003' }).click()
  await expect.poll(() => lista(page)).toEqual(['90004', '90002'])
  await page.getByRole('button', { name: 'Agregar 90003' }).click()
  await page.getByRole('radiogroup', { name: 'Estado de 90004' }).getByRole('radio', { name: 'Rechazó' }).click()
  await expect(page.getByText('Siguiente disponible: 90002')).toBeVisible()
  await page.reload()
  await expect.poll(() => lista(page)).toEqual(['90004', '90002', '90003'])

  await page.getByRole('link', { name: 'Imprimir la lista' }).click()
  await expect(page.getByRole('heading', { name: 'Lista para imprimir' })).toBeVisible()
  await expect(page.getByText('Buen intake')).toBeVisible()
  // Con 24 equipos también debe caber.
  await page.locator('tbody').evaluate((t) => { const filas = [...t.children]; for (let i = 3; i < 24; i++) t.append(filas[i % 3]!.cloneNode(true)) })
  const pdf = await page.pdf({ preferCSSPageSize: true })
  writeFileSync(info.outputPath('alianzas.pdf'), pdf)
  expect(paginas(pdf)).toBe(1)
})

test('comparar: filtra, ordena y pone equipos lado a lado con avisos', async ({ page }) => {
  await empezar(page)
  await agregar(page, 90002, 90003)
  for (const [n, chasis, flower] of [[90001, 'Mecanum', 'No'], [90002, 'Tank', 'Sí, funciona'], [90003, 'Mecanum', 'No']] as const) {
    await page.goto(`/equipos/${n}/ficha`)
    await page.getByRole('radio', { name: chasis }).click()
    await page.locator('[data-pregunta=flower]').getByRole('radio', { name: flower }).click()
    await expect(page.locator('[data-pregunta=flower]').getByRole('radio', { name: flower })).toBeChecked()
  }
  await page.goto('/equipos/90003')
  await page.getByRole('radiogroup', { name: 'Manejo' }).getByRole('radio', { name: '4 estrellas' }).click()
  await expect(page.getByText('Entre 3 y 5.')).toBeVisible()
  await page.goto('/comparar')
  const filas = page.getByRole('region', { name: 'Equipos del evento' }).getByRole('rowheader')
  await page.getByLabel('Ordenar por').selectOption('manejo')
  await expect(filas.first()).toContainText('90003')
  await page.getByText('Filtros').click()
  await page.getByLabel('Chasis').selectOption('Tank')
  await expect(filas).toHaveCount(1)
  await expect(page.getByText('1 de 2 equipos.')).toBeVisible()
  await page.getByRole('link', { name: 'Ver lado a lado' }).click()
  await page.getByLabel('Equipo 1').selectOption('90002')
  await expect(page.getByText('Hacen FLOWER y nosotros no.')).toBeVisible()
  await expect(page.getByRole('row', { name: /Chasis Mecanum Tank/ })).toBeVisible()
})

test('un scout no ve comparación, opiniones ni la lista', async ({ page }) => {
  await empezar(page)
  await agregar(page, 90002)
  await page.goto('/mas')
  await page.getByRole('button', { name: 'Cambiar a Scout' }).click()
  await page.getByLabel('Crea un PIN').fill('1234')
  await page.getByRole('button', { name: 'Crear PIN' }).click()
  await expect(page.getByText('Modo Scout 1.')).toBeVisible()
  for (const ruta of ['/comparar', '/comparar/lado', '/alianzas', '/imprimir/alianzas']) {
    await page.goto(ruta)
    await expect(page.getByRole('heading', { name: '¿Dónde guardas los datos?' })).toBeVisible()
  }
  await expect(page.getByText('Elegir aliado')).toHaveCount(0)
  await page.goto('/equipos/90002')
  await expect(page.getByRole('heading', { name: 'Puntajes' })).toBeVisible()
  await expect(page.getByText('Mi opinión')).toHaveCount(0)
})

test('la ficha en blanco cabe en una hoja por los dos lados', async ({ page }, info) => {
  await empezar(page)
  await page.goto('/imprimir/ficha')
  await expect(page.getByText('Ficha rápida · Sacbé')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const pdf = await page.pdf({ preferCSSPageSize: true })
  writeFileSync(info.outputPath('ficha.pdf'), pdf)
  expect(paginas(pdf)).toBe(2)
})
