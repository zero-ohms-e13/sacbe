import { expect, test } from 'vitest'
import { cuantoFalta, diasPara, rango } from '../../src/logica/fechas'

test('cuenta días de calendario', () => {
  const f = (d: Date) => cuantoFalta(diasPara('2027-01-15', '2027-01-16', d))
  expect(f(new Date(2026, 11, 30, 23, 59))).toBe('Faltan 16 días')
  expect(f(new Date(2027, 0, 14, 8))).toBe('Es mañana')
  expect(f(new Date(2027, 0, 16, 20))).toBe('Es hoy')
  expect(f(new Date(2027, 0, 17))).toBe('Ya pasó')
})

test('escribe el rango en español', () => {
  expect(rango('2027-01-15', '2027-01-16')).toBe('15 y 16 de enero')
})
