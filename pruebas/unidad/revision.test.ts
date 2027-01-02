import { beforeEach, expect, test, vi } from 'vitest'
import { demo } from '../../src/directorio/demo'
import { correoParaConfirmar, revisar } from '../../src/directorio/revision'

// Cada prueba empieza con la muestra completa.
let d: typeof import('../../src/directorio/muestra')
beforeEach(async () => { vi.resetModules(); d = await import('../../src/directorio/muestra') })
const de = (id: string) => demo.solicitudes.find((s) => s.id === id)!
const avisos = (id: string, catalogo?: { nombre: string } | null) => revisar(de(id), demo.equipos, demo.solicitudes, catalogo).map((a) => a.tipo)

test('avisa lo que no cuadra antes de aprobar', () => {
  expect(avisos('s1', { nombre: 'CENZONTLES mecanicos ' })).toEqual(['bien'])
  expect(avisos('s1', { nombre: 'Otro' })).toEqual(['cuidado'])
  expect(avisos('s1', null)).toEqual(['cuidado'])
  expect(avisos('s1')).toEqual(['cuidado'])
  expect(avisos('s2')).toEqual(['bien'])
  expect(avisos('s3', null)).toContain('alto')
  expect(avisos('s4')).toEqual(['cuidado'])
  const doble = [...demo.solicitudes, { ...de('s2'), id: 'x' }]
  expect(revisar(de('s2'), demo.equipos, doble, null).at(-1)?.texto).toContain('otra solicitud pendiente')
})

test('se confirma con el correo registrado, no con el que escribieron', () => {
  expect(correoParaConfirmar(de('s4'), demo.equipos)).toBe('equipo90008@equipo.example')
  expect(correoParaConfirmar(de('s1'), demo.equipos)).toBe('equipo90301@equipo.example')
})

test('al aprobar se publica, sin los contactos privados', async () => {
  await d.aprobar('s1')
  const { equipos } = await d.leerDirectorio()
  expect(equipos.find((e) => e.numero === 90301)?.contactos.map((c) => c.tipo)).toEqual(['correo', 'web'])
  expect(JSON.stringify(equipos)).not.toMatch(/whatsapp|publico/)
  await expect(d.aprobar('s1')).rejects.toThrow()
  await expect(d.rechazar('s1', 'tarde')).rejects.toThrow()
})

test('no se duplica un equipo ni se corrige otro', async () => {
  await expect(d.aprobar('s3')).rejects.toThrow()
  await expect(d.aprobar('s2')).rejects.toThrow()
  await expect(d.aprobar('s2', demo.equipos.find((e) => e.numero === 90001))).rejects.toThrow()
  expect((await d.leerDirectorio()).equipos).toHaveLength(11)
})

test('la baja quita al equipo con sus consejos', async () => {
  await d.aprobar('s5')
  expect((await d.leerDirectorio()).consejos.some((c) => c.numero === 90002)).toBe(true)
  await d.enviar('cambio', { numero: 90002, tipo: 'baja', mensaje: '', correo: 'equipo90002@equipo.example', adulto: true })
  await d.aprobar((await d.leerPanel()).solicitudes.at(-1)!.id)
  const { equipos, consejos } = await d.leerDirectorio()
  expect([...equipos, ...consejos].some((x) => x.numero === 90002)).toBe(false)
})

test('rechazar no publica y se puede volver a revisar', async () => {
  await d.rechazar('s1', 'Falta confirmar')
  await expect(d.aprobar('s1')).rejects.toThrow()
  await expect(d.rechazar('s5', ' ')).rejects.toThrow()
  await d.reabrir('s1')
  await d.aprobar('s1')
  await expect(d.reabrir('s1')).rejects.toThrow()
})

test('una cuenta de scouting se confirma con el correo que ya conocemos', async () => {
  const pedir = { tipo: 'scouting' as const, id: 'c', creado_at: '2027-01-02T00:00:00Z', estado: 'pendiente' as const, motivo: null }
  const datos = { numero: 90700, nombre: 'Nuevo', pais: 'México', correo: 'coach90700@equipo.example', adulto: true }
  expect(correoParaConfirmar({ ...pedir, datos }, demo.equipos)).toBe('coach90700@equipo.example')
  const ajeno = { ...pedir, datos: { ...datos, numero: 90008 } }
  expect(correoParaConfirmar(ajeno, demo.equipos)).toBe('equipo90008@equipo.example')
  expect(revisar(ajeno, demo.equipos, [], { nombre: 'Nuevo' }).map((a) => a.tipo)).toEqual(['bien', 'cuidado'])
})
