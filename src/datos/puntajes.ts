import { revisarPuntaje, type NuevoPuntaje } from '../logica/puntajes'
import type { BaseSacbe } from './bd'
import { borrarRegistro } from './borrar'
import { eventoDeFicha } from './fichas'
import { autorDe } from './modo'
import type { Ajustes, Equipo } from './tipos'

export async function leerPuntajes(bd: BaseSacbe, ajustes: Ajustes, equipo: Pick<Equipo, 'id' | 'numero'>) {
  const evento_id = await eventoDeFicha(bd, ajustes, equipo.numero)
  const lista = await bd.puntajes.where('equipo_id').equals(equipo.id).toArray()
  return lista.filter((p) => p.evento_id === evento_id).sort((a, b) => b.actualizado_at.localeCompare(a.actualizado_at))
}

export async function agregarPuntaje(bd: BaseSacbe, ajustes: Ajustes, equipo: Pick<Equipo, 'id' | 'numero'>, nuevo: NuevoPuntaje) {
  const mal = revisarPuntaje(nuevo)
  if (mal) throw new Error(mal)
  await bd.puntajes.add({
    ...nuevo, id: crypto.randomUUID(), espacio_id: ajustes.espacio_id, equipo_id: equipo.id,
    evento_id: await eventoDeFicha(bd, ajustes, equipo.numero), fecha: null,
    autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, actualizado_at: new Date().toISOString(),
  })
}

export const quitarPuntaje = (bd: BaseSacbe, id: string) => borrarRegistro(bd, 'puntajes', id)
