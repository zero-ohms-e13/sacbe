import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { esquemaInicio, iniciar } from '../../src/datos/iniciar'
import { idFijo } from '../../src/logica/ids'

const equipo = { numero: 90001, nombre: 'Equipo de prueba', primera_temporada: true }
const antes = new Date('2026-12-30T18:00:00Z')

test('dos dispositivos del mismo equipo comparten espacio, equipo y eventos', async () => {
  const [a, b] = [new BaseSacbe('a'), new BaseSacbe('b')]
  await iniciar(a, equipo, antes)
  await iniciar(b, equipo, antes)
  for (const tabla of ['espacios', 'equipos', 'eventos'] as const) {
    expect(await a.table(tabla).toCollection().primaryKeys())
      .toEqual(await b.table(tabla).toCollection().primaryKeys())
  }
  const [ja, jb] = [await a.ajustes.get('este'), await b.ajustes.get('este')]
  expect(ja!.dispositivo).not.toBe(jb!.dispositivo)
})

test('dos equipos distintos no comparten espacio ni eventos', async () => {
  expect(await idFijo('evento:90001:x')).not.toBe(await idFijo('evento:90002:x'))
  expect(await idFijo('x')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})

test('elige el ensayo primero y el regional cuando el ensayo ya pasó', async () => {
  const nombreActual = async (bd: BaseSacbe) => (await bd.eventos.get((await bd.ajustes.get('este'))!.evento_id))!.nombre
  const c = new BaseSacbe('c')
  await iniciar(c, equipo, antes)
  expect(await nombreActual(c)).toBe('Ensayo')
  const d = new BaseSacbe('d')
  await iniciar(d, equipo, new Date('2027-01-12T18:00:00Z'))
  expect(await nombreActual(d)).toBe('Regional Yucatán')
})

test('no se puede iniciar dos veces ni con datos inválidos', async () => {
  const e = new BaseSacbe('e')
  await iniciar(e, equipo, antes)
  await expect(iniciar(e, { ...equipo, numero: 90002 }, antes)).rejects.toThrow('ya tiene equipo')
  expect(await e.equipos.count()).toBe(1)
  expect(esquemaInicio.safeParse({ ...equipo, numero: 100000 }).success).toBe(false)
  expect(esquemaInicio.safeParse({ ...equipo, nombre: '  ' }).success).toBe(false)
})
