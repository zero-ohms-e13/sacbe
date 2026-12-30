import { ficha } from '../juego/biobuzz'
import { idFijo } from '../logica/ids'
import { contestado } from '../logica/ficha'
import type { BaseSacbe } from './bd'
import { autorDe } from './modo'
import type { Ajustes, Equipo, FichaGuardada } from './tipos'

/** Los demás tienen una ficha por evento. Nuestro robot tiene una sola, así no se llena dos veces. */
export async function eventoDeFicha(bd: BaseSacbe, ajustes: Ajustes, numero: number) {
  const propio = (await bd.espacios.get(ajustes.espacio_id))?.numero
  if (numero !== propio) return ajustes.evento_id
  // Se busca en la base y no se calcula: un cálculo ajeno a Dexie aquí deja a las pantallas sin aviso de cambios.
  const eventos = await bd.eventos.where('espacio_id').equals(ajustes.espacio_id).toArray()
  return eventos.find((e) => e.codigo_first === null)!.id
}

export async function leerFicha(bd: BaseSacbe, ajustes: Ajustes, equipo: Pick<Equipo, 'id' | 'numero'>) {
  const evento_id = await eventoDeFicha(bd, ajustes, equipo.numero)
  return bd.fichas.where('[espacio_id+evento_id+equipo_id]').equals([ajustes.espacio_id, evento_id, equipo.id]).first()
}

/** Guarda una respuesta. `cambio` recibe el valor guardado, para no perder toques muy seguidos. */
export async function responder(
  bd: BaseSacbe, ajustes: Ajustes, equipo: Pick<Equipo, 'id' | 'numero'>, campo: string, cambio: (previo: unknown) => unknown,
) {
  const evento_id = await eventoDeFicha(bd, ajustes, equipo.numero)
  const id = await idFijo(`ficha:${evento_id}:${equipo.numero}`)
  await bd.transaction('rw', bd.fichas, async () => {
    const actualizado_at = new Date().toISOString()
    const previa = await bd.fichas
      .where('[espacio_id+evento_id+equipo_id]').equals([ajustes.espacio_id, evento_id, equipo.id]).first()
    const datos = { ...previa?.datos }
    const horas = { ...previa?.horas }
    const valor = cambio(datos[campo])
    if (contestado(valor)) {
      datos[campo] = valor
      horas[campo] = actualizado_at
    } else {
      delete datos[campo]
      delete horas[campo]
    }
    const nueva: FichaGuardada = {
      id: previa?.id ?? id, espacio_id: ajustes.espacio_id, evento_id, equipo_id: equipo.id,
      version_ficha: ficha.version, datos, horas, historial: previa?.historial ?? [],
      autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, actualizado_at,
    }
    await bd.fichas.put(nueva)
  })
}
