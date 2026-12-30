import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { agregarAlEvento, equiposDelEvento } from '../../src/datos/equipos'
import { iniciar } from '../../src/datos/iniciar'
import { anotar, asegurarEquipo, elegirPrincipal, guardarPartido, leerObservacion, vistosDe, type DatosPartido } from '../../src/datos/partidos'
import type { Datos, Observacion } from '../../src/datos/tipos'
import { crearArchivo } from '../../src/intercambio/exportar'
import { crearHoja } from '../../src/intercambio/hoja'
import { juntar, leerArchivo } from '../../src/intercambio/importar'
import { camposPartido } from '../../src/juego/biobuzz'
import { leerCsv } from '../../src/logica/csv'
import { ninguno, ordenarObservaciones, pendientes, promedios, reloj, sumarTanda } from '../../src/logica/partidos'

const obs = (datos: Datos, mas: Partial<Observacion> = {}): Observacion => ({
  id: crypto.randomUUID(), espacio_id: 'e', partido_id: 'p', equipo_id: 'q', datos: { terminada: true, ...datos }, horas: {}, historial: [],
  autor: 'Scout 1', dispositivo: 'd', actualizado_at: '2027-01-15T10:00:00.000Z', ...mas,
})
const partido = (numero: number, cambios: Partial<DatosPartido> = {}): DatosPartido =>
  ({ tipo: 'clasificacion', numero, rojo1: 90101, rojo2: 90102, azul1: null, azul2: null, ...cambios })

test('el cronómetro sigue las fases del partido y avisa cuando se abre la FLOWER', () => {
  expect(reloj(0)).toEqual({ fase: 'auto', resta: 30, faltaFlower: 98 })
  expect(reloj(29.9).fase).toBe('auto')
  expect(reloj(30)).toEqual({ fase: 'transicion', resta: 8, faltaFlower: 68 })
  expect(reloj(38)).toEqual({ fase: 'teleop', resta: 120, faltaFlower: 60 })
  expect(reloj(97).faltaFlower).toBe(1)
  expect(reloj(98)).toEqual({ fase: 'teleop', resta: 60, faltaFlower: 0 })
  expect(reloj(158).fase).toBe('fin')
})

test('una tanda es 1 ciclo aunque no entre ninguna', () => {
  let d: Datos = {}
  for (const [dentro, lanzadas] of [[0, 4], [3, 4], [2, 2]] as const) d = { ...d, ...sumarTanda(d, 'teleop', dentro, lanzadas) }
  expect(d).toEqual({ teleop_ciclos: 3, pelotas_lanzadas: 10, pelotas_dentro: 5 })
})

test('al terminar se pregunta lo que nadie tocó; lo que no se vio deja de preguntarse y queda vacío', () => {
  const todos = pendientes({}).map((c) => c.id)
  expect(todos).toContain('teleop_ciclos')
  // De esto no se supone un cero.
  for (const c of ['tips_alianza_auto', 'manejo', 'notas', 'pelotas_dentro', 'auto_funciono']) expect(todos).not.toContain(c)
  expect(pendientes({ auto_leave: false, teleop_ciclos: 0, no_vi: ['garden'] })).toHaveLength(todos.length - 3)
  expect(['auto_leave', 'garden', 'fallas'].map((id) => ninguno(camposPartido.find((c) => c.id === id)!))).toEqual([false, 0, ['Ninguna']])
})

test('promedios: 0 cuenta, vacío no, y se sabe en cuántos partidos se basan', () => {
  const p = promedios([
    obs({ teleop_ciclos: 6, auto_ciclos: 1, pelotas_lanzadas: 24, pelotas_dentro: 18, auto_funciono: 'Completo', fallas: ['Ninguna'], flower_nectar: 0, flower_pollen: 0 }),
    obs({ teleop_ciclos: 0, auto_ciclos: 0, pelotas_lanzadas: 4, pelotas_dentro: 0, auto_funciono: 'A medias', fallas: ['Se atoró'], flower_nectar: 1 }),
    obs({ auto_ciclos: 2, flower_nectar: 0 }),
    obs({ se_presento: false }),
    obs({ terminada: undefined, teleop_ciclos: 50 }),
  ])
  expect([p.vistos, p.noSePresento, p.sinTerminar]).toEqual([3, 1, 1])
  expect(p.ciclosTeleop).toEqual({ promedio: 3, maximo: 6, partidos: 2 })
  expect(p.ciclosAuto).toEqual({ promedio: 1, maximo: 2, partidos: 3 })
  expect(p.ciclos).toEqual({ promedio: 3.5, maximo: 7, partidos: 2 })
  expect(p.punteria).toEqual({ dentro: 18, lanzadas: 28, partidos: 2 })
  expect(p.autoCompleto).toEqual({ si: 1, partidos: 2 })
  expect(p.fallas).toEqual({ si: 1, partidos: 2 })
  expect(p.flower).toEqual({ si: 1, partidos: 2 })
  expect(p.manejo).toBeNull()
  expect(promedios([]).ciclos).toBeNull()
})

test('la principal es la que elige el coach; si no, la terminada, la más completa y la más reciente', () => {
  const corta = obs({ teleop_ciclos: 9 }, { actualizado_at: '2027-01-15T12:00:00.000Z' })
  const larga = obs({ teleop_ciclos: 4, manejo: 3 })
  const abierta = obs({ terminada: undefined, teleop_ciclos: 1, manejo: 1, garden: 1 })
  const primera = (...o: Observacion[]) => ordenarObservaciones(o)[0]
  expect(primera(corta, abierta, larga)).toBe(larga)
  const igual = obs({ teleop_ciclos: 5, manejo: 3 }, { actualizado_at: '2027-01-15T11:00:00.000Z' })
  expect(primera(larga, igual)).toBe(igual)
  const elegida = { ...corta, datos: { ...corta.datos, principal: '2027-01-15T13:00:00.000Z' } }
  expect(primera(larga, elegida, igual)).toBe(elegida)
})

let n = 0
async function dispositivo(modo: 'coach' | 'scout') {
  const bd = new BaseSacbe(`partidos-${n++}`)
  await iniciar(bd, { numero: 90001, nombre: 'Nosotros', primera_temporada: true, evento: null, modo, pais: { id: 'mexico', nombre: 'México' } })
  const ajustes = async () => (await bd.ajustes.get('este'))!
  const ids = async (num: number, robot: number) => [
    (await bd.partidos.filter((p) => p.numero === num).first())!.id, (await bd.equipos.where('numero').equals(robot).first())!.id,
  ] as const
  return {
    bd, ajustes, ids,
    nuevo: async (d: DatosPartido, id?: string) => guardarPartido(bd, await ajustes(), d, id),
    anota: async (num: number, robot: number, datos: Datos) => anotar(bd, await ajustes(), ...(await ids(num, robot)), () => datos),
    archivo: async () => leerArchivo((await crearArchivo(bd, await ajustes(), 'para_coach', true)).archivo),
  }
}

test('no acepta partidos repetidos, vacíos ni con el mismo robot dos veces; se pueden corregir', async () => {
  const d = await dispositivo('coach')
  expect(await d.nuevo(partido(1))).toBeNull()
  expect(await d.nuevo(partido(1))).toMatch('ya está')
  expect(await d.nuevo(partido(1, { tipo: 'practica' }))).toBeNull()
  expect(await d.nuevo(partido(2, { rojo1: null, rojo2: null }))).toMatch('por lo menos un equipo')
  expect(await d.nuevo(partido(2, { azul1: 90101 }))).toMatch('repetido')
  expect(await d.nuevo(partido(NaN))).toMatch('número del partido')
  const id = (await d.bd.partidos.filter((p) => p.tipo === 'clasificacion').first())!.id
  expect(await d.nuevo(partido(3, { azul1: 90103 }), id)).toBeNull()
  expect(await d.bd.partidos.get(id)).toMatchObject({ numero: 3, azul1: 90103 })
  await asegurarEquipo(d.bd, await d.ajustes(), 90103)
  expect((await equiposDelEvento(d.bd, await d.ajustes())).map((e) => e.nombre)).toEqual(['Equipo 90103'])
})

test('anotar devuelve lo anterior, y con eso se deshace', async () => {
  const d = await dispositivo('scout')
  await d.nuevo(partido(1))
  await asegurarEquipo(d.bd, await d.ajustes(), 90101)
  await d.anota(1, 90101, { teleop_ciclos: 2, auto_leave: true })
  const antes = await d.anota(1, 90101, { teleop_ciclos: 3, garden: 1 })
  expect(antes).toEqual({ teleop_ciclos: 2, garden: undefined })
  await d.anota(1, 90101, antes)
  const o = (await leerObservacion(d.bd, await d.ajustes(), ...(await d.ids(1, 90101))))!
  expect(o.datos).toEqual({ teleop_ciclos: 2, auto_leave: true })
  // Toques muy seguidos: ninguno se pierde.
  const [p, e] = await d.ids(1, 90101)
  const ajustes = await d.ajustes()
  await Promise.all(Array.from({ length: 20 }, () => anotar(d.bd, ajustes, p, e, (x) => sumarTanda(x, 'teleop', 3, 4))))
  expect((await leerObservacion(d.bd, ajustes, p, e))!.datos).toMatchObject({ teleop_ciclos: 22, pelotas_lanzadas: 80, pelotas_dentro: 60 })
})

test('dos scouts ven el mismo robot: el partido cuenta una vez y la elección del coach se respeta', async () => {
  const [a, b, coach] = [await dispositivo('scout'), await dispositivo('scout'), await dispositivo('coach')]
  for (const [d, ciclos, extra] of [[a, 4, { manejo: 3 }], [b, 6, {}]] as const) {
    await d.nuevo(partido(1))
    await agregarAlEvento(d.bd, await d.ajustes(), { numero: 90101, nombre: 'Uno' })
    await d.anota(1, 90101, { terminada: true, teleop_ciclos: ciclos, ...extra })
  }
  const r = [await juntar(coach.bd, await a.archivo()), await juntar(coach.bd, await b.archivo())]
  expect(r.map((x) => [x.partidos, x.observaciones])).toEqual([[1, 1], [0, 1]])
  const equipo = (await coach.ids(1, 90101))[1]
  const vistos = async () => vistosDe(coach.bd, await coach.ajustes(), equipo)
  const ciclos = async () => promedios((await vistos()).map((v) => v.observaciones[0]!)).ciclosTeleop
  expect((await vistos())[0]!.observaciones).toHaveLength(2)
  expect(await ciclos()).toEqual({ promedio: 4, maximo: 4, partidos: 1 })
  await elegirPrincipal(coach.bd, (await vistos())[0]!.observaciones[1]!.id)
  expect((await ciclos())!.promedio).toBe(6)
  // Llega otra vez la primera, ahora más completa: sigue contando la que eligió el coach.
  await a.anota(1, 90101, { garden: 2, defensa: 'No hizo' })
  expect((await juntar(coach.bd, await a.archivo())).observaciones).toBe(1)
  expect((await ciclos())!.promedio).toBe(6)
  expect((await juntar(coach.bd, await a.archivo())).observaciones).toBe(0)

  // El coach corrige el número del partido y llega otra vez el archivo del scout con el número viejo.
  const id = (await vistos())[0]!.partido.id
  await coach.nuevo(partido(7), id)
  await juntar(coach.bd, await a.archivo())
  expect((await coach.bd.partidos.toArray()).map((p) => p.numero)).toEqual([7])

  const [cabeza, fila] = leerCsv(await (await crearHoja(coach.bd, await coach.ajustes())).text())
  expect(fila![cabeza!.indexOf('Ciclos en TeleOp, visto')]).toBe('6')
  expect(fila!.length).toBe(cabeza!.length)
})

test('puntería con 0 lanzadas: no es 0 %, es que no hay dato', () => {
  expect(promedios([obs({ pelotas_lanzadas: 0, pelotas_dentro: 0 })]).punteria).toBeNull()
  expect(promedios([obs({ pelotas_lanzadas: 0, pelotas_dentro: 0 }), obs({ pelotas_lanzadas: 4, pelotas_dentro: 3 })]).punteria)
    .toEqual({ dentro: 3, lanzadas: 4, partidos: 1 })
})
