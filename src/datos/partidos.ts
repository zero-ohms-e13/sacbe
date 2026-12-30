import { z } from 'zod'
import { contestado } from '../logica/ficha'
import { lugares, ordenarObservaciones } from '../logica/partidos'
import type { BaseSacbe } from './bd'
import type { EquipoCatalogo } from './catalogo'
import { agregarAlEvento } from './equipos'
import { autorDe } from './modo'
import type { Ajustes, Datos, Observacion, Partido } from './tipos'

const robot = z.number().int().min(1, 'Revisa los números de equipo.').max(99999).nullable()
export const esquemaPartido = z.object({
  tipo: z.enum(['practica', 'clasificacion', 'playoff']),
  numero: z.number('Escribe el número del partido.').int().min(1, 'Escribe el número del partido.').max(999),
  rojo1: robot, rojo2: robot, azul1: robot, azul2: robot,
}).superRefine((p, ctx) => {
  const n = lugares.map((l) => p[l]).filter((x) => x !== null)
  if (n.length === 0) ctx.addIssue({ code: 'custom', message: 'Escribe por lo menos un equipo.' })
  if (new Set(n).size !== n.length) ctx.addIssue({ code: 'custom', message: 'Hay un equipo repetido.' })
})
export type DatosPartido = z.infer<typeof esquemaPartido>

/** Crea un partido o corrige uno. Devuelve un aviso si no se pudo. */
export async function guardarPartido(bd: BaseSacbe, ajustes: Ajustes, datos: DatosPartido, id?: string): Promise<string | null> {
  const r = esquemaPartido.safeParse(datos)
  if (!r.success) return r.error.issues[0]!.message
  return bd.transaction('rw', bd.partidos, async () => {
    const otro = await bd.partidos.where('[espacio_id+evento_id+tipo+numero]')
      .equals([ajustes.espacio_id, ajustes.evento_id, datos.tipo, datos.numero]).first()
    if (otro && otro.id !== id) return 'Ese partido ya está en la lista.'
    const previo = id ? await bd.partidos.get(id) : undefined
    const actualizado_at = new Date().toISOString()
    const horas = { ...previo?.horas }
    for (const l of lugares) {
      if (r.data[l] === null) delete horas[l]
      else if (r.data[l] !== previo?.[l]) horas[l] = actualizado_at
    }
    await bd.partidos.put({
      id: previo?.id ?? crypto.randomUUID(), espacio_id: ajustes.espacio_id, evento_id: previo?.evento_id ?? ajustes.evento_id,
      resultado: previo?.resultado ?? null, historial: previo?.historial ?? [], ...r.data, horas,
      autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, actualizado_at,
    })
    return null
  })
}

/** Un robot que sale en un partido pero no estaba en la lista del evento. */
export async function asegurarEquipo(bd: BaseSacbe, ajustes: Ajustes, numero: number, delCatalogo?: EquipoCatalogo) {
  await agregarAlEvento(bd, ajustes, delCatalogo ?? { numero, nombre: `Equipo ${numero}` })
}

const deEste = (bd: BaseSacbe, ajustes: Ajustes, partido_id: string, equipo_id: string) =>
  bd.observaciones.where('[partido_id+equipo_id+dispositivo]').equals([partido_id, equipo_id, ajustes.dispositivo]).first()
export const leerObservacion = deEste

/** Guarda lo que cambió y devuelve cómo estaba antes, para poder deshacer. */
export async function anotar(
  bd: BaseSacbe, ajustes: Ajustes, partido_id: string, equipo_id: string, cambio: (previos: Datos) => Datos,
): Promise<Datos> {
  return bd.transaction('rw', bd.observaciones, async () => {
    const actualizado_at = new Date().toISOString()
    const previa = await deEste(bd, ajustes, partido_id, equipo_id)
    const datos = { ...previa?.datos }
    const horas = { ...previa?.horas }
    const antes: Datos = {}
    for (const [campo, valor] of Object.entries(cambio(datos))) {
      antes[campo] = datos[campo]
      if (contestado(valor)) {
        datos[campo] = valor
        horas[campo] = actualizado_at
      } else {
        delete datos[campo]
        delete horas[campo]
      }
    }
    await bd.observaciones.put({
      id: previa?.id ?? crypto.randomUUID(), espacio_id: ajustes.espacio_id, partido_id, equipo_id, datos, horas,
      historial: previa?.historial ?? [], autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, actualizado_at,
    })
    return antes
  })
}

export interface PartidoVisto { partido: Partido; observaciones: Observacion[] }

/** Los partidos del evento donde alguien observó a ese robot, con la observación principal primero. */
export async function vistosDe(bd: BaseSacbe, ajustes: Ajustes, equipo_id: string): Promise<PartidoVisto[]> {
  const partidos = await bd.partidos.where('evento_id').equals(ajustes.evento_id).toArray()
  return agruparVistos(partidos, await bd.observaciones.where('equipo_id').equals(equipo_id).toArray())
}

/** Junta las observaciones de un equipo por partido; la principal va primero. */
export function agruparVistos(partidos: Partido[], observaciones: Observacion[]): PartidoVisto[] {
  const grupos = Map.groupBy(observaciones, (o) => o.partido_id)
  return partidos
    .map((partido) => ({ partido, observaciones: ordenarObservaciones((grupos.get(partido.id) ?? []).filter((o) => Object.keys(o.datos).length > 0)) }))
    .filter((v) => v.observaciones.length > 0)
    .sort((a, b) => compararPartidos(a.partido, b.partido))
}

const orden = { practica: 0, clasificacion: 1, playoff: 2 }
export const compararPartidos = (a: Partido, b: Partido) => orden[a.tipo] - orden[b.tipo] || a.numero - b.numero

/** El coach decide cuál observación cuenta. Se respeta aunque después lleguen más datos. */
export async function elegirPrincipal(bd: BaseSacbe, id: string) {
  await bd.transaction('rw', bd.observaciones, async () => {
    const o = (await bd.observaciones.get(id))!
    const hora = new Date().toISOString()
    await bd.observaciones.update(id, { datos: { ...o.datos, principal: hora }, horas: { ...o.horas, principal: hora } })
  })
}
