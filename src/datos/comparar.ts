import { avisos, dichoVisto } from '../logica/comparar'
import { promedios } from '../logica/partidos'
import { maximos } from '../logica/puntajes'
import type { BaseSacbe } from './bd'
import { equiposDelEvento } from './equipos'
import { eventoDeFicha } from './fichas'
import { agruparVistos } from './partidos'
import type { Ajustes, Equipo } from './tipos'
import { leerValoraciones } from './valoraciones'

/**
 * Todo lo que se sabe de los robots del evento, junto a nuestro robot. Solo para el coach.
 * Cada tabla se lee una vez y en orden: con una lectura por equipo en paralelo, Dexie deja de avisar los cambios.
 */
export async function leerRobots(bd: BaseSacbe, ajustes: Ajustes) {
  const espacio = (await bd.espacios.get(ajustes.espacio_id))!
  const nosotros = (await bd.equipos.where('numero').equals(espacio.numero).first())!
  const eventoPropio = await eventoDeFicha(bd, ajustes, espacio.numero)
  const evento = (await bd.eventos.get(ajustes.evento_id))!
  const equipos = await equiposDelEvento(bd, ajustes)
  const fichas = await bd.fichas.toArray()
  const puntajes = await bd.puntajes.toArray()
  const partidos = await bd.partidos.where('evento_id').equals(ajustes.evento_id).toArray()
  const observaciones = Map.groupBy(await bd.observaciones.toArray(), (o) => o.equipo_id)
  const valoraciones = new Map((await leerValoraciones(bd, ajustes)).map((v) => [v.equipo_id, v]))

  function robot({ id, numero, nombre }: Pick<Equipo, 'id' | 'numero' | 'nombre'>, evento_id: string) {
    const deEste = (x: { equipo_id: string; evento_id: string | null }) => x.equipo_id === id && x.evento_id === evento_id
    const datos = fichas.find(deEste)?.datos ?? {}
    const suyos = puntajes.filter(deEste)
    const visto = promedios(agruparVistos(partidos, observaciones.get(id) ?? []).map((v) => v.observaciones[0]!))
    return { id, numero, nombre, datos, visto, temas: dichoVisto(datos, visto, suyos), maximo: maximos(suyos).find((m) => m.texto === 'Con aliado, sin fouls')!.por }
  }
  const propio = robot(nosotros, eventoPropio)
  const lista = equipos.map((e) => {
    const r = robot(e, ajustes.evento_id)
    return { ...r, valoracion: valoraciones.get(e.id), avisos: avisos(propio.datos, r.datos) }
  })
  return { propio: { ...propio, valoracion: undefined, avisos: [] }, lista, evento }
}
export type Robot = Awaited<ReturnType<typeof leerRobots>>['lista'][number]
