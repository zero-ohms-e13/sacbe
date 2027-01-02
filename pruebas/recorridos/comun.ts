import { expect, type Page } from '@playwright/test'

/** Las pruebas no dependen del día en que se corren. */
export const HOY = new Date('2026-12-30T12:00:00-06:00')

/** En la muestra, un dispositivo nuevo pasa por el menú e inicia sesión. */
export async function entrarAScouting(page: Page, correo = 'coach@equipo.example') {
  await page.goto('/')
  await page.getByRole('link', { name: /^Scouting/ }).click()
  await page.getByLabel('Correo').fill(correo)
  await page.getByLabel('Contraseña', { exact: true }).fill('una-clave-inventada')
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export async function empezar(page: Page) {
  await page.goto('/')
  await page.getByLabel('Número de equipo').fill('90001')
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba')
  await page.getByRole('radio', { name: 'Sí', exact: true }).click()
  await page.getByRole('radio', { name: /Regional Yucatán/ }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('heading', { name: 'Faltan 16 días' })).toBeVisible()
}
