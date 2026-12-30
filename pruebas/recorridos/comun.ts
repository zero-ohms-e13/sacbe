import { expect, type Page } from '@playwright/test'

export async function empezar(page: Page) {
  await page.goto('/')
  await page.getByLabel('Número de equipo').fill('90001')
  await page.getByLabel('Nombre del equipo').fill('Equipo de prueba')
  await page.getByRole('radio', { name: 'Sí', exact: true }).click()
  await page.getByRole('radio', { name: /Regional Yucatán/ }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('heading', { name: 'Faltan 16 días' })).toBeVisible()
}
