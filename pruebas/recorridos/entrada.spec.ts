import { expect, test } from '@playwright/test'
import { entrarAScouting } from './comun'

test('el menú lleva a la base de datos sin pedir cuenta', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '¿Qué quieres hacer?' })).toBeVisible()
  await page.getByRole('link', { name: /Base de datos.*Busca y conoce a los equipos/ }).click()
  await expect(page.getByText('11 equipos')).toBeVisible()
  await page.getByRole('link', { name: 'Ir a la app de scouting' }).click()
  await expect(page.getByRole('link', { name: /Scouting.*Para competencia/ })).toBeVisible()
  // Sin cuenta no se llega a ninguna pantalla del scouting.
  for (const r of ['/equipos', '/datos', '/mas']) {
    await page.goto(r)
    await expect(page.getByRole('heading', { name: '¿Qué quieres hacer?' })).toBeVisible()
  }
})

test('inicia sesión, prepara el dispositivo y después ya no necesita internet', async ({ page, context }) => {
  await entrarAScouting(page, 'nadie@equipo.example')
  await expect(page.getByText('El correo o la contraseña no coinciden.')).toBeVisible()
  await entrarAScouting(page)
  await expect(page.getByLabel('Número de equipo')).toHaveValue('90001')
  await expect(page.getByLabel('Número de equipo')).not.toBeEditable()
  await page.getByRole('radio', { name: 'Sí', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible()
  await page.goto('/entrar')
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible()
})

test('registrarse queda en revisión hasta que un administrador la aprueba', async ({ page }) => {
  await page.goto('/entrar')
  await page.getByRole('link', { name: 'Regístrate' }).click()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Falta revisar 5 respuestas.')).toBeVisible()
  await page.getByLabel('Número de equipo').fill('90700')
  await page.getByLabel('Nombre del equipo').fill('Equipo nuevo')
  await page.getByLabel('Correo del equipo').fill('coach90700@equipo.example')
  await page.getByLabel('Crea una contraseña').fill('corta')
  await page.getByLabel(/adulto responsable/).check()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('Usa 8 letras o números, o más')).toBeVisible()
  await page.getByLabel('Crea una contraseña').fill('clave-inventada')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Tu cuenta está en revisión' })).toBeVisible()
  await page.getByRole('button', { name: 'Revisar otra vez' }).click()
  await expect(page.getByText('Todavía no se aprueba.')).toBeVisible()

  await page.getByRole('link', { name: 'Ver la base de datos' }).click()
  await page.getByRole('link', { name: 'Administrar' }).click()
  await page.getByRole('main').getByRole('link', { name: /90700/ }).click()
  await expect(page.getByRole('heading', { name: 'Cuenta de Scouting' })).toBeVisible()
  await expect(page.getByText('clave-inventada')).toHaveCount(0)
  await page.getByRole('button', { name: 'Aprobar cuenta' }).click()
  await page.getByLabel('El equipo confirmó que mandó esta solicitud.').check()
  await page.getByRole('button', { name: 'Aprobar cuenta' }).click()
  await expect(page.getByText('El 90700 ya puede entrar a Scouting.')).toBeVisible()
  await page.getByRole('link', { name: 'Ir a la app de scouting' }).click()
  await page.getByRole('link', { name: /^Scouting/ }).click()
  await expect(page.getByLabel('Número de equipo')).toHaveValue('90700')
  await expect(page.getByText('Equipo nuevo')).toBeVisible()
})

for (const [nombre, width, height, oscuro] of [['celular', 390, 844, false], ['chico', 320, 640, true], ['acostado', 844, 390, false], ['tableta', 800, 1280, false], ['computadora', 1440, 900, true]] as const) {
  test(`la entrada cabe en ${nombre}`, async ({ browser }, info) => {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme: oscuro ? 'dark' : 'light', baseURL: 'http://localhost:4174', reducedMotion: 'reduce' })).newPage()
    const revisar = async (n: string) => {
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => [...document.querySelectorAll('a,button,input:not([type=checkbox],[type=file]),select')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent)), n).toEqual([])
      await page.screenshot({ path: info.outputPath(`${n}.png`), fullPage: true })
    }
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '¿Qué quieres hacer?' })).toBeVisible()
    await revisar('menu')
    await page.goto('/registrarse')
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await revisar('registrarse')
    await page.goto('/entrar')
    await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
    await revisar('entrar')
    await entrarAScouting(page)
    await expect(page.getByRole('heading', { name: 'Prepara este dispositivo' })).toBeVisible()
    await revisar('preparar')
  })
}
