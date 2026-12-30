import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { agregarAlEvento, equiposDelEvento } from '../../src/datos/equipos'
import { agregarEvento, esquemaInicio, iniciar } from '../../src/datos/iniciar'
import { idFijo } from '../../src/logica/ids'

const evento = { codigo: 'PRUEBA', nombre: 'Regional de prueba', ciudad: 'Mérida', inicio: '2027-01-15', fin: '2027-01-16' }
const equipo = { numero: 90001, nombre: 'Equipo de prueba', primera_temporada: true, evento, pais: { id: 'mexico', nombre: 'México' } }

test('dos dispositivos del mismo equipo comparten espacio, equipo y eventos', async () => {
  const [a, b] = [new BaseSacbe('a'), new BaseSacbe('b')]
  await iniciar(a, equipo)
  await iniciar(b, equipo)
  for (const tabla of ['espacios', 'equipos', 'eventos'] as const) {
    expect(await a.table(tabla).toCollection().primaryKeys())
      .toEqual(await b.table(tabla).toCollection().primaryKeys())
  }
  expect((await a.ajustes.get('este'))!.dispositivo).not.toBe((await b.ajustes.get('este'))!.dispositivo)
})

test('dos equipos distintos no comparten ids', async () => {
  expect(await idFijo('evento:90001:x')).not.toBe(await idFijo('evento:90002:x'))
  expect(await idFijo('x')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})

test('empieza en Ensayo, y sin regional solo existe el Ensayo', async () => {
  const c = new BaseSacbe('c')
  await iniciar(c, equipo)
  expect(await c.eventos.count()).toBe(2)
  expect((await c.eventos.get((await c.ajustes.get('este'))!.evento_id))!.nombre).toBe('Ensayo')
  const d = new BaseSacbe('d')
  await iniciar(d, { ...equipo, evento: null })
  expect((await d.eventos.toArray()).map((e) => e.nombre)).toEqual(['Ensayo'])
})

test('no se puede iniciar dos veces ni con datos inválidos', async () => {
  const e = new BaseSacbe('e')
  await iniciar(e, equipo)
  await expect(iniciar(e, { ...equipo, numero: 90002 })).rejects.toThrow('ya tiene equipo')
  expect(await e.equipos.count()).toBe(1)
  expect(esquemaInicio.safeParse({ ...equipo, numero: 100000 }).success).toBe(false)
  expect(esquemaInicio.safeParse({ ...equipo, nombre: '  ' }).success).toBe(false)
})

test('un equipo no se duplica y el nuestro no sale en la lista', async () => {
  const f = new BaseSacbe('f')
  await iniciar(f, equipo)
  const ajustes = (await f.ajustes.get('este'))!
  expect(await agregarAlEvento(f, ajustes, { numero: 90003, nombre: 'Tres' })).toBe('nuevo')
  expect(await agregarAlEvento(f, ajustes, { numero: 90002, nombre: 'Dos' })).toBe('nuevo')
  expect(await agregarAlEvento(f, ajustes, { numero: 90003, nombre: 'Otro nombre' })).toBe('ya_estaba')
  expect((await equiposDelEvento(f, ajustes)).map((e) => [e.numero, e.nombre])).toEqual([[90002, 'Dos'], [90003, 'Tres']])

  // En el otro evento la lista está vacía, pero reutiliza el mismo registro del equipo.
  const regional = (await f.eventos.toArray()).find((e) => e.codigo_first)!
  const otro = { ...ajustes, evento_id: regional.id }
  expect(await equiposDelEvento(f, otro)).toEqual([])
  await agregarAlEvento(f, otro, { numero: 90003, nombre: 'Tres' })
  expect(await f.equipos.count()).toBe(3)
})

test('agregar otro evento cambia a él y no se duplica', async () => {
  const g = new BaseSacbe('g')
  await iniciar(g, { ...equipo, evento: null })
  const ajustes = (await g.ajustes.get('este'))!
  await agregarEvento(g, ajustes, evento)
  await agregarEvento(g, ajustes, evento)
  expect(await g.eventos.count()).toBe(2)
  expect((await g.eventos.get((await g.ajustes.get('este'))!.evento_id))!.codigo_first).toBe('PRUEBA')
})
