import { liveQuery } from 'dexie'
import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { leerRobots } from '../../src/datos/comparar'
import { agregarAlEvento } from '../../src/datos/equipos'
import { responder } from '../../src/datos/fichas'
import { iniciar } from '../../src/datos/iniciar'
import type { Datos, Observacion } from '../../src/datos/tipos'
import { leerValoraciones, ordenarLista, valorar } from '../../src/datos/valoraciones'
import { campos } from '../../src/juego/biobuzz'
import { columnas, columnasEstrellas, ordenar } from '../../src/logica/columnas'
import { avisos, dichoVisto } from '../../src/logica/comparar'
import { promedios } from '../../src/logica/partidos'
import type { NuevoPuntaje } from '../../src/logica/puntajes'
import { gruposEtiquetas, marcarEtiqueta, significado, temas } from '../../src/logica/valoracion'

const visto = (...partidos: Datos[]) => promedios(partidos.map((d) => ({ datos: { terminada: true, ...d } }) as unknown as Observacion))
const tema = (nombre: string, f: Datos, partidos: Datos[], puntajes: NuevoPuntaje[] = []) =>
  dichoVisto(f, visto(...partidos), puntajes).find((t) => t.tema.startsWith(nombre))!
const veces = (campo: string, ...v: unknown[]) => v.map((x) => ({ [campo]: x }))

test('ciclos: diferente desde 2 de distancia, hacia arriba o hacia abajo; con un partido falta ver', () => {
  const c = (n: number) => ({ auto_ciclos: 1, teleop_ciclos: n - 1 })
  const t = tema('Ciclos', { ciclos_partido: 8 }, [c(3), c(4), c(5)])
  expect([t.estado, t.dicho]).toEqual(['Diferente', '8 ciclos'])
  expect(t.visto).toBe('4 en promedio, 3 partidos (AUTO 1, TeleOp 3)')
  expect(tema('Ciclos', { ciclos_partido: 5 }, [c(4), c(3)]).estado).toBe('Coincide')
  expect(tema('Ciclos', { ciclos_partido: 5 }, [c(7), c(7)]).estado).toBe('Diferente')
  expect(tema('Ciclos', { ciclos_partido: 8 }, [c(2)]).estado).toBe('Falta ver')
  expect(tema('Ciclos', {}, [c(2), c(2)]).estado).toBe('Sin preguntar')
  expect(tema('Ciclos', { ciclos_partido: 0 }, [c(3), c(3)]).estado).toBe('Diferente')
})

test('cada tema compara lo suyo, y no verlo nunca dice que no pueden', () => {
  const auto = (dicho: string, ...r: string[]) => tema('Autónomo', { tiene_auto: dicho }, veces('auto_funciono', ...r)).estado
  expect([auto('Sí, confiable', 'Completo', 'Completo', 'A medias'), auto('Sí, confiable', 'Completo', 'A medias'), auto('No', 'Completo', 'Completo')])
    .toEqual(['Coincide', 'Diferente', 'Diferente'])
  const flor = tema('FLOWER', { flower: 'Sí, funciona' }, [0, 0, 0].map((n) => ({ flower_nectar: n, flower_pollen: n })))
  expect([flor.estado, flor.visto]).toEqual(['Diferente', 'No la usó en 3 partidos'])
  const park = (dicho: string, ...v: boolean[]) => tema('PARK al final', { teleop_park: dicho }, veces('teleop_park', ...v)).estado
  expect([park('Siempre', true, false), park('A veces', true, false), park('No', false, false)]).toEqual(['Diferente', 'Coincide', 'Coincide'])
  const fallas = (dicho: string[]) => tema('Fallas', { mecanismo_problema: dicho }, veces('fallas', ['Se atoró'], ['Ninguna'])).estado
  expect([fallas(['Ninguno']), fallas(['Intake'])]).toEqual(['Diferente', 'Coincide'])
  expect(tema('LEAVE', { tiene_auto: 'No' }, veces('auto_leave', true, true)).estado).toBe('Diferente')
  expect(tema('LEAVE', { auto_acciones: ['LEAVE'] }, veces('auto_leave', true, false)).estado).toBe('Coincide')
})

test('puntaje: solo compara con aliado y sin fouls', () => {
  const p = (fuente: NuevoPuntaje['fuente'], sin: number | null, contexto: NuevoPuntaje['contexto'] = 'partido_oficial'): NuevoPuntaje =>
    ({ fuente, contexto, puntos_sin_fouls: sin, puntos_con_fouls: 400, puntos_auto: null, puntos_teleop: null })
  const estado = (...x: NuevoPuntaje[]) => tema('Puntaje', {}, [], x).estado
  expect(estado(p('lo_dijo_el_equipo', 200), p('oficial', 185), p('lo_vimos', 150))).toBe('Coincide')
  expect(estado(p('lo_dijo_el_equipo', 200), p('oficial', 180), p('lo_vimos', 150))).toBe('Diferente')
  expect(estado(p('lo_dijo_el_equipo', 200, 'practica_solo'), p('oficial', 100), p('oficial', 90))).toBe('Sin preguntar')
  expect(estado(p('lo_dijo_el_equipo', 200), p('oficial', null), p('oficial', 100))).toBe('Falta ver')
})

test('los avisos dicen la razón y no inventan nada si falta información', () => {
  expect(avisos({}, {})).toEqual([])
  const base = { tiene_auto: 'Sí, confiable' }
  const textos = (n: Datos, s: Datos) => avisos({ ...base, ...n }, { ...base, ...s }).map((a) => `${a.bueno ? '+' : '-'} ${a.texto}`)
  expect(textos({ auto_posiciones: ['A3', 'F4'] }, { auto_posiciones: ['A3', 'F5'] })).toEqual(['- En la alianza roja, los dos autónomos arrancan solo de A3.'])
  expect(textos({ auto_posiciones: ['A3', 'F4'] }, { auto_posiciones: ['A3', 'A2', 'F5'] })).toEqual(['+ Los dos autónomos pueden arrancar de lugares distintos en las dos alianzas.'])
  expect(textos({ flower: 'No' }, { flower: 'Sí, funciona' })).toEqual(['+ Hacen FLOWER y nosotros no.'])
  expect(textos({}, { auto_adaptar_detalle: ['Retraso al inicio'], auto_lados: ['Alianza azul'] })).toEqual([
    '- Su autónomo solo funciona en la alianza azul.', '+ Pueden retrasar su autónomo para no estorbarnos.'])
  expect(textos({ elementos: 'Solo POLLEN' }, { elementos: 'Solo POLLEN' })).toEqual(['- Los dos robots agarran solo POLLEN.'])
  expect(textos({}, { tiene_auto: 'No', auto_adaptar: 'No pueden' })).toEqual([])
})

test('las opciones que usan las reglas existen en la ficha', () => {
  const usadas: Record<string, string[]> = {
    tiene_auto: ['Sí, confiable', 'Sí, a veces falla', 'No'], flower: ['Sí, funciona', 'Sí, pero falla', 'No'], teleop_park: ['Siempre', 'A veces'],
    mecanismo_problema: ['Ninguno'], auto_acciones: ['LEAVE', 'PARK'], auto_lados: ['Alianza roja', 'Alianza azul'], auto_adaptar: ['No pueden'],
    auto_adaptar_detalle: ['Retraso al inicio'], elementos: ['Los dos'], zonas_tiro: ['Pegado a la HIVE'], teleop_enfoque: ['Defensa', 'Pasarle elementos al aliado'],
  }
  for (const [id, opciones] of Object.entries(usadas)) expect(campos.find((c) => c.id === id)!.opciones).toEqual(expect.arrayContaining(opciones))
})

test('5 temas, 12 etiquetas; lo hecho quita su pendiente', () => {
  expect([temas.length, gruposEtiquetas.flatMap((g) => g.opciones).length]).toEqual([5, 12])
  expect(marcarEtiqueta(['Hablar con ellos', 'Va mejorando'], 'Ya hablamos')).toEqual(['Va mejorando', 'Ya hablamos'])
  expect(marcarEtiqueta(['Ya hablamos'], 'Ya hablamos')).toEqual([])
  expect(significado(temas[0]!, undefined)).toBe('Sin calificar')
})

test('la lista de alianzas guarda el orden; quitar conserva estrellas; un scout no puede', async () => {
  const bd = new BaseSacbe('comparar')
  await iniciar(bd, { numero: 90001, nombre: 'Nosotros', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } })
  const ajustes = (await bd.ajustes.get('este'))!
  for (const n of [90101, 90102, 90103]) await agregarAlEvento(bd, ajustes, { numero: n, nombre: `E${n}` })
  const id = async (n: number) => (await bd.equipos.where('numero').equals(n).first())!.id
  const [a, b, c] = [await id(90101), await id(90102), await id(90103)]
  await valorar(bd, ajustes, b, () => ({ estrellas: { manejo: 4 } }))
  await ordenarLista(bd, ajustes, [c, b, a])
  await ordenarLista(bd, ajustes, [a, c])
  const v = new Map((await leerValoraciones(bd, ajustes)).map((x) => [x.equipo_id, x]))
  expect([a, b, c].map((x) => v.get(x)!.orden)).toEqual([1, null, 2])
  expect(v.get(b)!.estrellas).toEqual({ manejo: 4 })

  await responder(bd, ajustes, { id: a, numero: 90101 }, 'ciclos_partido', () => 7)
  const { propio, lista } = await leerRobots(bd, ajustes)
  expect([propio.numero, lista.map((r) => r.numero)]).toEqual([90001, [90101, 90102, 90103]])
  expect(columnas[0]!.texto(lista[0]!)).toBe('7, solo dicho')
  // Sin dato va al final, no cuenta como 0.
  expect(ordenar(lista, columnasEstrellas.find((x) => x.id === 'manejo')).map((r) => r.numero)).toEqual([90102, 90101, 90103])

  const scout = { ...ajustes, modo: 'scout' as const }
  expect(await leerValoraciones(bd, scout)).toEqual([])
  await expect(valorar(bd, scout, a, () => ({ notas: 'x' }))).rejects.toThrow('Solo el coach')
})

test('la comparación se entera de cada cambio: estrellas, ficha y partidos', async () => {
  const bd = new BaseSacbe('comparar-vivo')
  await iniciar(bd, { numero: 90001, nombre: 'Nosotros', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } })
  const ajustes = (await bd.ajustes.get('este'))!
  for (const n of [90101, 90102]) await agregarAlEvento(bd, ajustes, { numero: n, nombre: `E${n}` })
  const equipo = (await bd.equipos.where('numero').equals(90101).first())!
  let ultimo: Awaited<ReturnType<typeof leerRobots>> | undefined
  const vivo = liveQuery(() => leerRobots(bd, ajustes)).subscribe((x) => { ultimo = x })
  const robot = () => ultimo?.lista.find((r) => r.id === equipo.id)
  await expect.poll(robot).toBeDefined()
  await valorar(bd, ajustes, equipo.id, () => ({ estrellas: { manejo: 5 } }))
  await expect.poll(() => robot()?.valoracion?.estrellas.manejo).toBe(5)
  await responder(bd, ajustes, equipo, 'ciclos_partido', () => 7)
  await expect.poll(() => robot()?.datos.ciclos_partido).toBe(7)
  await responder(bd, ajustes, { id: ultimo!.propio.id, numero: 90001 }, 'flower', () => 'No')
  await expect.poll(() => ultimo?.propio.datos.flower).toBe('No')
  await valorar(bd, ajustes, equipo.id, () => ({ estrellas: {} }))
  await expect.poll(() => robot()?.valoracion?.estrellas).toEqual({})
  vivo.unsubscribe()
})
