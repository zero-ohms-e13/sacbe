import type { BaseSacbe } from './bd'
import type { Ajustes, Valoracion } from './tipos'

type Cambio = (v: Valoracion) => Partial<Pick<Valoracion, 'estrellas' | 'etiquetas' | 'notas' | 'orden' | 'estado'>>

export async function leerValoraciones(bd: BaseSacbe, ajustes: Ajustes): Promise<Valoracion[]> {
  if (ajustes.modo !== 'coach') return []
  return bd.valoraciones.where('evento_id').equals(ajustes.evento_id).toArray()
}

const vacia = (a: Ajustes, equipo_id: string): Valoracion => ({
  espacio_id: a.espacio_id, evento_id: a.evento_id, equipo_id, estrellas: {}, etiquetas: [], notas: null, orden: null, estado: 'disponible', actualizado_at: '',
})

export async function valorar(bd: BaseSacbe, ajustes: Ajustes, equipo_id: string, cambio: Cambio) {
  if (ajustes.modo !== 'coach') throw new Error('Solo el coach valora')
  await bd.transaction('rw', bd.valoraciones, async () => {
    const previa = (await bd.valoraciones.get([ajustes.espacio_id, ajustes.evento_id, equipo_id])) ?? vacia(ajustes, equipo_id)
    await bd.valoraciones.put({ ...previa, ...cambio(previa), actualizado_at: new Date().toISOString() })
  })
}

/** Guarda la lista de alianzas en ese orden. Los que ya no vienen salen de la lista y conservan lo demás. */
export async function ordenarLista(bd: BaseSacbe, ajustes: Ajustes, equipos: string[]) {
  if (ajustes.modo !== 'coach') throw new Error('Solo el coach ordena la lista')
  await bd.transaction('rw', bd.valoraciones, async () => {
    const previas = await leerValoraciones(bd, ajustes)
    const actualizado_at = new Date().toISOString()
    for (const id of new Set([...previas.map((v) => v.equipo_id), ...equipos])) {
      const previa = previas.find((v) => v.equipo_id === id) ?? vacia(ajustes, id)
      const orden = equipos.includes(id) ? equipos.indexOf(id) + 1 : null
      if (orden !== previa.orden) await bd.valoraciones.put({ ...previa, orden, actualizado_at })
    }
  })
}
