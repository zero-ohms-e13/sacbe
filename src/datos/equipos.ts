import { z } from 'zod'
import { temporadaApi } from '../juego/biobuzz'
import type { BaseSacbe } from './bd'
import type { EquipoCatalogo } from './catalogo'
import { datosDeLogo } from './logos'
import { autorDe } from './modo'
import type { Ajustes } from './tipos'

export type EquipoNuevo = Pick<EquipoCatalogo, 'numero' | 'nombre'> & Partial<EquipoCatalogo> & { pais?: string }

/** Agrega un equipo al evento. Si el número ya existe, usa ese mismo registro. */
export async function agregarAlEvento(bd: BaseSacbe, ajustes: Ajustes, nuevo: EquipoNuevo): Promise<'nuevo' | 'ya_estaba'> {
  const logos = await datosDeLogo(nuevo.logo)
  return bd.transaction('rw', bd.equipos, bd.evento_equipos, bd.borrados, async () => {
    const actualizado_at = new Date().toISOString()
    const existente = await bd.equipos.where('numero').equals(nuevo.numero).first()
    const equipo_id = existente?.id ?? crypto.randomUUID()
    if (!existente) {
      const campos = {
        nombre: nuevo.nombre, escuela: nuevo.escuela ?? null, ciudad: nuevo.ciudad ?? null,
        estado: nuevo.estado ?? null, anio_rookie: nuevo.anio_rookie ?? null, pais: nuevo.pais ?? null, ...logos,
      }
      const llenos = Object.entries(campos).filter(([, v]) => v !== null)
      await bd.equipos.add({
        id: equipo_id, numero: nuevo.numero, ...campos, descripcion: null,
        autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, actualizado_at,
        horas: Object.fromEntries(llenos.map(([c]) => [c, actualizado_at])), historial: [],
      })
    }
    if (await bd.evento_equipos.get([ajustes.evento_id, equipo_id])) return 'ya_estaba'
    await bd.evento_equipos.add({ evento_id: ajustes.evento_id, equipo_id })
    await bd.borrados.delete(['evento_equipos', `${ajustes.evento_id}:${nuevo.numero}`])
    return 'nuevo'
  })
}

/** Lo saca del evento y lo anota, para que no regrese con el archivo de un scout. Lo capturado se conserva. */
export const quitarDelEvento = (bd: BaseSacbe, ajustes: Ajustes, equipo: { id: string; numero: number }) =>
  bd.transaction('rw', bd.evento_equipos, bd.borrados, async () => {
    await bd.evento_equipos.delete([ajustes.evento_id, equipo.id])
    await bd.borrados.put({ tabla: 'evento_equipos', id: `${ajustes.evento_id}:${equipo.numero}`, borrado_at: new Date().toISOString() })
  })

export interface EquipoDeEvento {
  id: string
  numero: number
  nombre: string
  escuela: string | null
  ciudad: string | null
  logo_blob: Blob | null
  logo_ruta: string | null
  conFicha: boolean
}

/** Equipos del evento, sin el nuestro, por número. */
export async function equiposDelEvento(bd: BaseSacbe, ajustes: Ajustes): Promise<EquipoDeEvento[]> {
  const propio = (await bd.espacios.get(ajustes.espacio_id))?.numero
  const enlaces = await bd.evento_equipos.where('evento_id').equals(ajustes.evento_id).toArray()
  const equipos = await bd.equipos.bulkGet(enlaces.map((e) => e.equipo_id))
  const fichas = await bd.fichas.toArray()
  const listas = new Set(
    fichas.filter((f) => f.evento_id === ajustes.evento_id && Object.keys(f.datos).length > 0).map((f) => f.equipo_id),
  )
  return equipos
    .filter((e) => e !== undefined && e.numero !== propio)
    .map((e) => ({ ...e!, conFicha: listas.has(e!.id) }))
    .sort((a, b) => a.numero - b.numero)
}

const participantes = z.array(z.object({ teamNumber: z.number() }))
const equipoApi = z.object({
  number: z.number(), name: z.string(), schoolName: z.string().nullish(), city: z.string().nullish(),
  state: z.string().nullish(), rookieYear: z.number().nullish(),
})
const API = 'https://api.ftcscout.org/rest/v1'

async function consultar(ruta: string): Promise<unknown> {
  const r = await fetch(API + ruta, { signal: AbortSignal.timeout(12_000) })
  if (!r.ok) throw new Error(`FTCScout respondió ${r.status}`)
  return r.json()
}

/** Trae con internet la lista publicada del evento. Devuelve null si todavía no hay lista. */
export async function traerLista(
  bd: BaseSacbe, ajustes: Ajustes, codigo: string, catalogo: (EquipoCatalogo & { pais?: string })[],
): Promise<{ nuevos: number; total: number } | null> {
  const lista = participantes.parse(await consultar(`/events/${temporadaApi}/${encodeURIComponent(codigo)}/teams`))
  if (lista.length === 0) return null
  let nuevos = 0
  for (const { teamNumber } of lista) {
    let equipo: EquipoNuevo | undefined = catalogo.find((e) => e.numero === teamNumber)
    if (!equipo) {
      const t = equipoApi.parse(await consultar(`/teams/${teamNumber}`))
      equipo = {
        numero: t.number, nombre: t.name, escuela: t.schoolName ?? null, ciudad: t.city ?? null,
        estado: t.state ?? null, anio_rookie: t.rookieYear ?? null,
      }
      await new Promise((r) => setTimeout(r, 600)) // piden 1 o 2 consultas por segundo
    }
    if ((await agregarAlEvento(bd, ajustes, equipo)) === 'nuevo') nuevos++
  }
  return { nuevos, total: lista.length }
}
