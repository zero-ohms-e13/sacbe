import { expect, test, type Browser, type Page } from '@playwright/test'
import { empezar } from './comun'

/** Cada contexto es otro dispositivo. */
async function dispositivo(browser: Browser, listo = true) {
  const contexto = await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width: 390, height: 844 }, permissions: ['camera'] })
  const page = await contexto.newPage()
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00-06:00'))
  if (listo) await empezar(page)
  else await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await contexto.setOffline(true)
  return page
}
async function agregar(page: Page, numero: string) {
  await page.goto('/equipos/agregar')
  await page.getByLabel('Número, nombre o ciudad').fill(numero)
  await page.getByLabel('Nombre del equipo').fill(`Equipo ${numero}`)
  await page.getByRole('button', { name: `Agregar ${numero}` }).click()
  await expect(page.getByText('quedó en la lista')).toBeVisible()
}
async function chasis(page: Page, numero: string, tipo: string) {
  await page.goto(`/equipos/${numero}/ficha`)
  await page.getByRole('radio', { name: tipo }).click()
  await expect(page.getByRole('radio', { name: tipo })).toBeChecked()
}
async function aScout(page: Page) {
  await page.goto('/mas')
  await page.getByRole('button', { name: 'Cambiar a Scout' }).click()
  await page.getByLabel('Crea un PIN').fill('1234')
  await page.getByRole('button', { name: 'Crear PIN' }).click()
  await expect(page.getByText('Modo Scout 1.')).toBeVisible()
}
async function descargar(page: Page, boton: string, carpeta: (n: string) => string) {
  await page.goto('/datos')
  await page.getByRole('button', { name: boton }).click()
  const espera = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Guardar en Descargas' }).click()
  const d = await espera
  const ruta = carpeta(d.suggestedFilename())
  await d.saveAs(ruta)
  await expect(page.getByText('Revisa que esté en Descargas.')).toBeVisible()
  return ruta
}

test('sin conexión: el scout manda, el coach junta, ve la diferencia y repetir no cambia nada', async ({ browser }, info) => {
  const [scout, coach] = await Promise.all([dispositivo(browser), dispositivo(browser)])
  await agregar(coach, '90002')
  await chasis(coach, '90002', 'Tank')
  await scout.clock.setFixedTime(new Date('2026-12-30T12:05:00-06:00'))
  await agregar(scout, '90002')
  await agregar(scout, '90003')
  await chasis(scout, '90002', 'Mecanum')
  await scout.goto('/camara?equipo=90003')
  await scout.getByRole('button', { name: 'Abrir cámara' }).click()
  await scout.getByRole('button', { name: 'Tomar foto' }).click()
  await expect(scout.getByText('Foto guardada.')).toBeVisible()
  await aScout(scout)
  await scout.goto('/')
  await expect(scout.getByText('Falta enviarle al coach')).toBeVisible()
  const archivo = await descargar(scout, 'Preparar archivo', (n) => info.outputPath(n))
  expect(archivo).toMatch(/sacbe-90001-scout1-.*\.sacbe$/)
  await scout.goto('/')
  await expect(scout.getByText('Falta enviarle al coach')).toHaveCount(0)

  await coach.goto('/datos')
  await coach.getByLabel('Archivo de Sacbé').setInputFiles(archivo)
  await expect(coach.getByText('1 equipo nuevo, 1 ficha actualizada, 1 foto')).toBeVisible()
  await expect(coach.getByText('1 diferencia')).toBeVisible()
  await expect(coach.getByText('Quedó: Mecanum')).toBeVisible()
  await coach.screenshot({ path: info.outputPath('recibido.png'), fullPage: true })
  await coach.getByLabel('Archivo de Sacbé').setInputFiles(archivo)
  await expect(coach.getByText('Ya tenías todo. No cambió nada.')).toBeVisible()
  await coach.goto('/equipos/90002')
  await expect(coach.getByText(/Otra respuesta: Tank \(Coach\)/)).toBeVisible()
  await coach.goto('/equipos/90003')
  await expect(coach.getByRole('button', { name: 'Ver foto 1' })).toBeVisible()
})

test('un respaldo abre en un dispositivo nuevo; uno que no sirve lo explica', async ({ browser }, info) => {
  const coach = await dispositivo(browser)
  await agregar(coach, '90002')
  await chasis(coach, '90002', 'Swerve')
  const archivo = await descargar(coach, 'Preparar respaldo', (n) => info.outputPath(n))
  const nuevo = await dispositivo(browser, false)
  const entrada = nuevo.getByLabel('Archivo de Sacbé')
  await entrada.setInputFiles({ name: 'foto.sacbe', mimeType: '', buffer: Buffer.from('hola') })
  await expect(nuevo.getByText('Ese archivo no es de Sacbé')).toBeVisible()
  await entrada.setInputFiles(archivo)
  await expect(nuevo.getByText('1 con ficha')).toBeVisible()
  await expect(nuevo.getByText('Falta un respaldo')).toHaveCount(0)
  await nuevo.goto('/equipos/90002')
  await expect(nuevo.getByText('Swerve', { exact: true })).toBeVisible()
})

test('el scout no ve el respaldo ni la hoja; el coach baja la hoja', async ({ browser }, info) => {
  const page = await dispositivo(browser)
  await agregar(page, '90002')
  expect(await descargar(page, 'Preparar hoja', (n) => info.outputPath(n))).toMatch(/\.csv$/)
  await aScout(page)
  await page.goto('/datos')
  await expect(page.getByRole('heading', { name: 'Enviar al coach' })).toBeVisible()
  for (const t of ['Respaldo completo', 'Hoja para Excel', 'Lista para scouts']) await expect(page.getByRole('heading', { name: t })).toHaveCount(0)
})
