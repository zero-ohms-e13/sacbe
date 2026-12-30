import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buscarEquipos, buscarEventos, esquemaCatalogo, esquemaPaises, mismaCiudad } from '../../src/datos/catalogo'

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

test('los eventos del mismo estado salen primero y se buscan por ciudad', () => {
  const e = (codigo: string, estado: string, ciudad: string) => ({ codigo, nombre: codigo, estado, ciudad, inicio: '2027-01-01', fin: '2027-01-01' })
  const eventos = [e('A', 'CA', 'Fresno'), e('B', 'TX', 'Austin'), e('C', 'TX', 'Dallas')]
  expect(buscarEventos(eventos, '', 'TX').map((x) => x.codigo)).toEqual(['B', 'C', 'A'])
  expect(buscarEventos(eventos, 'fresno', 'TX').map((x) => x.codigo)).toEqual(['A'])
})

const leer = (id: string) => JSON.parse(readFileSync(`public/catalogo/${id}.json`, 'utf8'))

test('todos los catálogos publicados son válidos y ningún número se repite', () => {
  const { paises, mundiales } = esquemaPaises.parse(leer('paises'))
  const numeros = paises.flatMap((p) => {
    const c = esquemaCatalogo.parse(leer(p.id))
    expect(c.equipos.length).toBe(p.equipos)
    return c.equipos.map((e) => e.numero)
  })
  expect(new Set(numeros).size).toBe(numeros.length)
  expect(new Set(paises.map((p) => p.nombre)).size).toBe(paises.length)
  expect(mundiales.length).toBeGreaterThan(0)
  expect(leer('mexico').eventos.map((e: { codigo: string }) => e.codigo)).toContain('MXMQ')
})
