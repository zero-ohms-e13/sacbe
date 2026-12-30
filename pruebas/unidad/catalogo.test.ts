import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buscarEquipos, esquemaCatalogo, mismaCiudad } from '../../src/datos/catalogo'

const base = { escuela: null, estado: null, anio_rookie: null, logo: null }
const lista = [
  { ...base, numero: 90001, nombre: 'Jaguares Azules', ciudad: 'Mérida' },
  { ...base, numero: 90012, nombre: 'Robo Ceiba', ciudad: 'Cancún' },
  { ...base, numero: 80900, nombre: 'Equipo 900', ciudad: 'Toluca' },
]
const numeros = (t: string) => buscarEquipos(lista, t).map((e) => e.numero)

test('busca por inicio del número y por texto sin acentos', () => {
  expect(numeros('900')).toEqual([90001, 90012])
  expect(numeros('merida')).toEqual([90001])
  expect(numeros('CEIBA cancun')).toEqual([90012])
  expect(numeros('  ')).toEqual([])
  expect(mismaCiudad('Merida', 'Mérida')).toBe(true)
  expect(mismaCiudad(null, null)).toBe(false)
})

test('el catálogo publicado es válido y no repite números', () => {
  const c = esquemaCatalogo.parse(JSON.parse(readFileSync('public/catalogo-mx.json', 'utf8')))
  expect(c.equipos.length).toBeGreaterThan(200)
  expect(new Set(c.equipos.map((e) => e.numero)).size).toBe(c.equipos.length)
  expect(c.eventos.map((e) => e.codigo)).toContain('MXMQ')
})
