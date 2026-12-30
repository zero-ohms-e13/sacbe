// Los criterios para dar por terminada la Fase 1, de principio a fin.
import { readFileSync } from 'node:fs'
import { chromium, expect, test, type Browser, type Page } from '@playwright/test'
import { empezar } from './comun'

const base = 'http://localhost:4173'
const HOY = new Date('2026-12-30T12:00:00-06:00')

async function dispositivo(browser: Browser, ancho = 390, alto = 844) {
  const contexto = await browser.newContext({ baseURL: base, viewport: { width: ancho, height: alto }, permissions: ['camera'] })
  const page = await contexto.newPage()
  await page.clock.setFixedTime(HOY)
  await empezar(page)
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
async function contestar(page: Page, n: number, campo: string, opcion: string) {
  await page.goto(`/equipos/${n}/ficha`)
  const pregunta = page.locator(`[data-pregunta=${campo}]`)
  await pregunta.getByRole('radio', { name: opcion, exact: true }).click()
  // Al marcarse se le agrega una palomita al texto.
  await expect(pregunta.locator('[aria-checked=true]')).toContainText(opcion)
}
async function aScout(page: Page) {
  await page.goto('/mas')
  await page.getByRole('button', { name: 'Cambiar a Scout' }).click()
  await page.getByLabel('Crea un PIN').fill('1234')
  await page.getByRole('button', { name: 'Crear PIN' }).click()
  await expect(page.getByText('Modo Scout 1.')).toBeVisible()
}
async function archivoDeScout(page: Page, ruta: string) {
  await page.goto('/datos')
  await page.getByRole('button', { name: 'Preparar archivo' }).click()
  const espera = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Guardar en Descargas' }).click()
  await (await espera).saveAs(ruta)
  return ruta
}
/** Todo lo guardado, para comparar antes y después. */
const guardado = (page: Page) => page.evaluate(async () => {
  const bd = await new Promise<IDBDatabase>((r) => { const p = indexedDB.open('sacbe'); p.onsuccess = () => r(p.result) })
  const tablas = [...bd.objectStoreNames].filter((t) => t !== 'ajustes')
  const todo = await Promise.all(tablas.map((t) => new Promise((r) => {
    const p = bd.transaction(t).objectStore(t).getAll()
    p.onsuccess = () => r([t, p.result])
  })))
  bd.close()
  return JSON.stringify(todo, (_, v) => (v instanceof Blob ? `blob ${v.size}` : v))
})

test('criterio 1: en modo avión registro, lleno la ficha rápida, foto, video, cierro todo el navegador y sigue ahí', async ({}, info) => {
  const abrir = () => chromium.launchPersistentContext(info.outputPath('perfil'), {
    baseURL: base, locale: 'es-MX', viewport: { width: 390, height: 844 }, permissions: ['camera'],
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })
  let contexto = await abrir()
  let page = await contexto.newPage()
  await page.goto('/')
  await page.getByLabel('Número de equipo').fill('90001')
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba')
  await page.getByRole('radio', { name: 'Sí', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('link', { name: 'Agregar equipos' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await contexto.setOffline(true)

  await agregar(page, 90002)
  await page.goto('/equipos/90002/ficha')
  // Contesta todas las rápidas, también las que van apareciendo.
  const hechas = new Set<string>()
  let toques = 0
  for (;;) {
    const ids = await page.locator('[data-pregunta]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.pregunta!))
    const id = ids.find((x) => !hechas.has(x))
    if (!id) break
    hechas.add(id)
    toques++
    const q = page.locator(`[data-pregunta=${id}]`)
    const boton = q.getByRole('radio').or(q.getByRole('checkbox')).or(q.getByRole('button', { name: 'Uno más' }))
    if (await boton.count()) await boton.first().click()
    else await q.getByRole('textbox').fill(`Nota ${id}`)
  }
  await expect(page.getByText('23 de 23')).toBeVisible()
  info.annotations.push({ type: 'toques mínimos', description: String(toques) })

  await page.goto('/camara?equipo=90002')
  await page.getByRole('button', { name: 'Abrir cámara' }).click()
  await page.getByRole('button', { name: 'Tomar foto' }).click()
  await expect(page.getByText('Foto guardada.')).toBeVisible()
  await page.getByRole('button', { name: 'Grabar video' }).click()
  await expect(page.getByRole('timer')).toContainText('28 s')
  await page.getByRole('button', { name: /Terminar video/ }).click()
  await expect(page.getByText('Video guardado.')).toBeVisible()
  const antes = await guardado(page)
  await contexto.close()

  contexto = await abrir()
  await contexto.setOffline(true)
  page = await contexto.newPage()
  await page.goto('/equipos/90002')
  expect(await guardado(page)).toBe(antes)
  await expect(page.getByText('Nota estrategia')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Ver / })).toHaveCount(2)
  await page.getByRole('button', { name: /Ver video/ }).click()
  await expect.poll(() => page.locator('dialog video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1)
  await contexto.close()
})

test('criterio 3: dos scouts, 15 equipos con 5 repetidos, y recibir otra vez no cambia nada', async ({ browser }, info) => {
  const [a, b, coach] = await Promise.all([dispositivo(browser), dispositivo(browser), dispositivo(browser)])
  await Promise.all([
    (async () => {
      await agregar(a, 90101, 90102, 90103, 90104, 90105, 90106, 90107, 90108, 90109, 90110)
      await contestar(a, 90101, 'chasis_tipo', 'Tank')
      await contestar(a, 90106, 'chasis_tipo', 'Swerve')
      await aScout(a)
    })(),
    (async () => {
      await agregar(b, 90106, 90107, 90108, 90109, 90110, 90111, 90112, 90113, 90114, 90115)
      await contestar(b, 90106, 'num_drivers', '2')
      await contestar(b, 90115, 'num_drivers', '1')
      await aScout(b)
    })(),
  ])
  const archivos = await Promise.all([archivoDeScout(a, info.outputPath('a.sacbe')), archivoDeScout(b, info.outputPath('b.sacbe'))])
  await coach.goto('/datos')
  await coach.getByLabel('Archivo de Sacbé').setInputFiles(archivos)
  await expect(coach.getByText('10 equipos nuevos, 2 fichas nuevas')).toBeVisible()
  await expect(coach.getByText('5 equipos nuevos, 1 ficha nueva, 1 ficha actualizada')).toBeVisible()
  const antes = await guardado(coach)
  await coach.getByLabel('Archivo de Sacbé').setInputFiles(archivos)
  await expect(coach.getByText('Ya tenías todo. No cambió nada.')).toHaveCount(2)
  expect(await guardado(coach)).toBe(antes)
  await coach.goto('/equipos')
  await expect(coach.getByRole('heading', { name: '15 equipos' })).toBeVisible()
  await coach.goto('/equipos/90106')
  for (const t of ['Swerve', '2']) await expect(coach.getByText(t, { exact: true }).first()).toBeVisible()
})

test('criterio 5: el scout no llega a lo del coach ni lo exporta, aunque compartan el dispositivo', async ({ browser }, info) => {
  const page = await dispositivo(browser)
  await agregar(page, 90002)
  await page.goto('/equipos/90002')
  await page.getByRole('radiogroup', { name: 'Manejo' }).getByRole('radio', { name: '5 estrellas' }).click()
  await page.getByRole('checkbox', { name: 'Hablar con ellos' }).click()
  await page.getByLabel('Mis notas').fill('SECRETO-DEL-COACH')
  await page.getByRole('button', { name: 'Agregar a la lista de alianzas' }).click()
  await expect(page.getByRole('button', { name: /lugar 1/ })).toBeVisible()
  await contestar(page, 90002, 'chasis_tipo', 'Tank')
  await aScout(page)
  for (const ruta of ['/', '/equipos', '/equipos/90002', '/equipos/90002/ficha', '/datos', '/mas', '/partidos', '/camara', '/imprimir/ficha',
    '/comparar', '/comparar/lado?con=90002', '/alianzas', '/imprimir/alianzas', '/alianzas/', '/ALIANZAS']) {
    await page.goto(ruta)
    await expect(page.getByRole('heading', { level: 1 }).or(page.getByRole('heading', { name: '¿Dónde guardas los datos?' })).first()).toBeVisible()
    const texto = await page.locator('body').innerText()
    expect(texto, ruta).not.toMatch(/SECRETO|Hablar con ellos|Mi opinión|Lista de alianzas|Lista para imprimir|★/)
  }
  // El archivo no va comprimido: se puede buscar adentro.
  const contenido = readFileSync(await archivoDeScout(page, info.outputPath('scout.sacbe'))).toString('utf8')
  expect(contenido).toContain('Tank')
  expect(contenido).not.toMatch(/SECRETO|Hablar con ellos|estrellas":\{"/)
})

test('si falta espacio o una pantalla falla, la app lo dice', async ({ page }) => {
  await page.clock.setFixedTime(HOY)
  await empezar(page)
  await agregar(page, 90002)
  const llenar = () => page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('lleno', 'QuotaExceededError') } })
  await page.goto('/equipos/90002/ficha')
  await llenar()
  await page.getByRole('radio', { name: 'Tank' }).click()
  await expect(page.getByText('Lo último no se guardó.')).toBeInViewport()
  await expect(page.getByRole('radio', { name: 'Tank' })).not.toBeChecked()
  await page.goto('/equipos/90002')
  await llenar()
  await page.getByRole('radiogroup', { name: 'Manejo' }).getByRole('radio', { name: '5 estrellas' }).click()
  await expect(page.getByText('Lo último no se guardó.')).toBeInViewport()
  await page.getByRole('button', { name: 'Entendido' }).click()
  await page.evaluate(() => { Array.prototype.sort = () => { throw new Error('falla de prueba') } })
  await page.getByRole('link', { name: 'Partidos' }).click()
  await page.getByRole('link', { name: 'Equipos' }).click({ timeout: 2000 }).catch(() => {})
  await expect(page.getByRole('heading', { name: 'Esta pantalla falló' })).toBeVisible()
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await expect(page.getByRole('heading', { name: 'Faltan 16 días' })).toBeVisible()
})

for (const [nombre, ancho, alto] of [['celular', 390, 844], ['tableta', 800, 1280], ['tableta-horizontal', 1280, 800]] as const) {
  test(`criterio 4: ninguna pantalla se sale en ${nombre}, en los dos modos`, async ({ browser }, info) => {
    const page = await dispositivo(browser, ancho, alto)
    await agregar(page, 90002)
    const comunes = ['/', '/equipos', '/equipos/agregar', '/equipos/90002', '/equipos/90001', '/equipos/90002/ficha', '/eventos/agregar', '/camara', '/partidos', '/datos', '/mas', '/imprimir/ficha']
    const revisar = async (rutas: string[], modo: string) => {
      for (const ruta of rutas) {
        await page.goto(ruta)
        await expect(page.locator('h1, h2').first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${modo} ${ruta}`).toBeLessThanOrEqual(0)
        if (['/', '/datos', '/mas', '/eventos/agregar', '/equipos/90002'].includes(ruta)) await page.screenshot({ path: info.outputPath(`${modo}${ruta.replaceAll('/', '-')}.png`), fullPage: true })
      }
    }
    await revisar([...comunes, '/comparar', '/comparar/lado?con=90002', '/alianzas', '/imprimir/alianzas'], 'coach')
    await aScout(page)
    await revisar(comunes, 'scout')
  })
}
