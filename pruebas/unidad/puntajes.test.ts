import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { iniciar } from '../../src/datos/iniciar'
import { agregarPuntaje, leerPuntajes, quitarPuntaje } from '../../src/datos/puntajes'
import { maximos, revisarPuntaje, type NuevoPuntaje } from '../../src/logica/puntajes'

const p = (cambios: Partial<NuevoPuntaje>): NuevoPuntaje => ({
  contexto: 'practica_solo', fuente: 'lo_dijo_el_equipo', puntos_sin_fouls: null, puntos_con_fouls: null, puntos_auto: null, puntos_teleop: null, ...cambios,
})

test('los máximos no mezclan orígenes, ni solo con aliado, ni con y sin fouls', () => {
  const r = Object.fromEntries(maximos([
    p({ puntos_sin_fouls: 100 }), p({ puntos_sin_fouls: 80, puntos_con_fouls: 150 }),
    p({ fuente: 'lo_vimos', puntos_sin_fouls: 60 }),
    p({ contexto: 'practica_con_aliado', puntos_sin_fouls: 200 }),
    p({ contexto: 'partido_oficial', fuente: 'oficial', puntos_sin_fouls: 170, puntos_con_fouls: 210 }),
  ]).map((x) => [x.texto, x.por]))
  expect(r['Solo, sin fouls']).toEqual({
    lo_dijo_el_equipo: { puntos: 100, contexto: 'practica_solo' }, lo_vimos: { puntos: 60, contexto: 'practica_solo' }, oficial: null,
  })
  expect(r['Solo, con fouls']!.lo_dijo_el_equipo!.puntos).toBe(150)
  expect(r['Con aliado, sin fouls']!.lo_dijo_el_equipo).toEqual({ puntos: 200, contexto: 'practica_con_aliado' })
  expect(r['Con aliado, sin fouls']!.oficial!.puntos).toBe(170)
  expect(r['Con aliado, con fouls']!.lo_dijo_el_equipo).toBeNull()
})

test('0 cuenta como puntaje, y en empate se prefiere el que lograron solos', () => {
  const auto = maximos([p({ contexto: 'partido_oficial', puntos_auto: 0 }), p({ puntos_auto: 0 })])[4]!
  expect(auto.por.lo_dijo_el_equipo).toEqual({ puntos: 0, contexto: 'practica_solo' })
})

test('revisa los puntajes antes de guardar', () => {
  expect(revisarPuntaje(p({}))).toMatch('por lo menos uno'.slice(0, 12))
  expect(revisarPuntaje(p({ puntos_sin_fouls: 100, puntos_con_fouls: 90 }))).toBeTruthy()
  expect(revisarPuntaje(p({ puntos_sin_fouls: 100, puntos_auto: 120 }))).toBeTruthy()
  expect(revisarPuntaje(p({ fuente: 'oficial', puntos_auto: 20 }))).toBeTruthy()
  expect(revisarPuntaje(p({ puntos_auto: 0 }))).toBeNull()
})

test('un puntaje borrado queda anotado para que no regrese', async () => {
  const bd = new BaseSacbe('puntajes')
  await iniciar(bd, { numero: 90001, nombre: 'P', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } })
  const [ajustes, equipo] = [(await bd.ajustes.get('este'))!, (await bd.equipos.toArray())[0]!]
  await agregarPuntaje(bd, ajustes, equipo, p({ puntos_auto: 20 }))
  const [uno] = await leerPuntajes(bd, ajustes, equipo)
  await quitarPuntaje(bd, uno!.id)
  expect(await leerPuntajes(bd, ajustes, equipo)).toEqual([])
  expect(await bd.borrados.get(['puntajes', uno!.id])).toBeTruthy()
})
