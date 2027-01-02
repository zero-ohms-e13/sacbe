import { expect, test, type Page } from '@playwright/test'
import { empezar, HOY } from './comun'

const medios = (page: Page) => page.evaluate(() => new Promise<{ tipo: string; peso: number; clase: string }[]>((bien) => {
  indexedDB.open('sacbe').onsuccess = (e) => {
    const todo = (e.target as IDBOpenDBRequest).result.transaction('medios').objectStore('medios').getAll()
    todo.onsuccess = () => bien(todo.result.map((m) => ({ tipo: m.tipo, peso: m.blob?.size ?? 0, clase: m.blob?.type ?? '' })))
  }
}))

test('sin conexión: foto y video quedan guardados al cerrar y abrir', async ({ page, context }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00-06:00'))
  await empezar(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.goto('/camara')
  await page.getByLabel('¿De qué equipo es el robot?').selectOption('90001')
  await page.getByRole('button', { name: 'Abrir cámara' }).click()
  await page.getByRole('button', { name: 'Tomar foto' }).click()
  await expect(page.getByText('Foto guardada.')).toBeVisible()
  await page.getByRole('button', { name: 'Grabar video' }).click()
  await expect(page.getByRole('timer')).toContainText('28 s')
  await page.getByRole('button', { name: /Terminar video/ }).click()
  await expect(page.getByText('Video guardado.')).toBeVisible()
  const guardados = await medios(page)
  expect(guardados.map((m) => m.tipo).sort()).toEqual(['foto', 'video'])
  for (const m of guardados) expect(m.peso).toBeGreaterThan(1000)
  await page.close()

  const otra = await context.newPage()
  await otra.goto('/equipos/90001')
  await otra.getByRole('button', { name: /Ver video/ }).click()
  await expect.poll(() => otra.locator('dialog video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1)
  await otra.getByRole('button', { name: 'Borrar' }).click()
  await otra.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(otra.getByRole('button', { name: /^Ver / })).toHaveCount(1)
})

test('el video se detiene solo a los 30 segundos, y al salir se guarda', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-30T12:00:00-06:00') })
  await empezar(page)
  await page.goto('/camara?equipo=90001')
  await page.getByRole('button', { name: 'Abrir cámara' }).click()
  await page.getByRole('button', { name: 'Grabar video' }).click()
  await expect(page.getByRole('timer')).toContainText('29 s')
  await page.clock.runFor(29_000)
  await expect(page.getByText('Video guardado.')).toBeVisible()
  await page.getByRole('button', { name: 'Grabar video' }).click()
  await expect(page.getByRole('timer')).toContainText('29 s')
  await page.getByRole('link', { name: 'Más' }).click()
  await expect.poll(async () => (await medios(page)).length).toBe(2)
})

test('subo una foto grande y queda en menos de 300 KB; lo que no sirve lo explica', async ({ page }) => {
  await page.clock.setFixedTime(HOY)
  await empezar(page)
  await page.goto('/camara?equipo=90001')
  // Ruido puro: lo más difícil de comprimir.
  const grande = Buffer.from(await page.evaluate(async () => {
    const c = new OffscreenCanvas(3000, 2000)
    const x = c.getContext('2d')!
    const d = x.createImageData(3000, 2000)
    const r = new Uint32Array(d.data.buffer)
    for (let i = 0; i < r.length; i++) r[i] = (Math.random() * 0xffffff) | 0xff000000
    x.putImageData(d, 0, 0)
    const b = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 })
    return new Promise<string>((bien) => { const l = new FileReader(); l.onload = () => bien((l.result as string).split(',')[1]!); l.readAsDataURL(b) })
  }), 'base64')
  expect(grande.length).toBeGreaterThan(1_000_000)
  const subir = page.getByLabel('Fotos y videos', { exact: true })
  await subir.setInputFiles([
    { name: 'robot.jpg', mimeType: 'image/jpeg', buffer: grande }, { name: 'mala.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nada') },
  ])
  await expect(page.getByText('Se guardó 1 archivo. No se pudo abrir esa imagen.')).toBeVisible()
  const [foto] = await medios(page)
  expect(foto!.clase).toBe('image/jpeg')
  expect(foto!.peso).toBeLessThan(300_000)

  await page.getByRole('button', { name: 'Guardar un enlace' }).click()
  await page.getByLabel('Enlace del video').fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Guardar enlace' }).click()
  await expect(page.getByText('Pega el enlace completo.')).toBeVisible()
  await page.getByLabel('Enlace del video').fill('https://youtu.be/abc')
  await page.getByRole('button', { name: 'Guardar enlace' }).click()
  await expect(page.getByText('Enlace guardado.')).toBeVisible()
})

test('si no hay cámara, lo dice y deja subir de la galería', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })
  await page.clock.setFixedTime(HOY)
  await empezar(page)
  await page.goto('/camara?equipo=90001')
  await page.getByRole('button', { name: 'Abrir cámara' }).click()
  await expect(page.getByText('La app no tiene permiso para usar la cámara.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Subir de la galería' })).toBeVisible()
})
