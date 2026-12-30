import { z } from 'zod'
import { temporada } from '../juego/biobuzz'
import { idFijo } from '../logica/ids'
import type { BaseSacbe } from './bd'
import type { Evento } from './tipos'

export const esquemaInicio = z.object({
  numero: z.number({ error: 'Escribe el número de tu equipo' })
    .int('El número no lleva punto')
    .min(1, 'El número va de 1 a 99999')
    .max(99999, 'El número va de 1 a 99999'),
  nombre: z.string().trim().min(1, 'Escribe el nombre de tu equipo'),
  primera_temporada: z.boolean({ error: 'Elige Sí o No' }),
  escuela: z.string().nullish(),
  ciudad: z.string().nullish(),
  estado: z.string().nullish(),
  anio_rookie: z.number().nullish(),
  logo: z.string().nullish(),
  /** El regional al que van; null si todavía no saben. */
  evento: z.object({
    codigo: z.string(), nombre: z.string(), ciudad: z.string().nullable(), inicio: z.string(), fin: z.string(),
  }).nullable(),
})
export type Inicio = z.infer<typeof esquemaInicio>

/** Deja lista la app para un equipo: su espacio, su propio equipo y los eventos. */
export async function iniciar(bd: BaseSacbe, entrada: Inicio, ahora = new Date()) {
  const { numero, nombre, primera_temporada, evento, logo, ...resto } = esquemaInicio.parse(entrada)
  // Los ids se calculan antes de abrir la transacción: IndexedDB la cierra si espera otra cosa.
  const espacio_id = await idFijo(`espacio:${numero}`)
  const equipo_id = await idFijo(`equipo:${numero}`)
  const base = { espacio_id, temporada, codigo_first: null, inicio: null, fin: null, sede: null }
  // El Ensayo sirve para practicar con la app sin tocar los datos del regional.
  const eventos: Evento[] = [{ ...base, id: await idFijo(`evento:${numero}:ensayo`), nombre: 'Ensayo' }]
  if (evento) {
    eventos.push({
      ...base, id: await idFijo(`evento:${numero}:${evento.codigo}`), nombre: evento.nombre,
      codigo_first: evento.codigo, inicio: evento.inicio, fin: evento.fin, sede: evento.ciudad,
    })
  }
  const logo_blob = logo ? await (await fetch(logo)).blob() : null
  const dispositivo = crypto.randomUUID()
  const actualizado_at = ahora.toISOString()

  await bd.transaction('rw', [bd.ajustes, bd.espacios, bd.equipos, bd.eventos, bd.evento_equipos], async () => {
    if (await bd.ajustes.get('este')) throw new Error('Este dispositivo ya tiene equipo')
    await bd.espacios.add({ id: espacio_id, nombre, numero })
    await bd.equipos.add({
      id: equipo_id, numero, nombre,
      escuela: resto.escuela ?? null, ciudad: resto.ciudad ?? null, estado: resto.estado ?? null,
      pais: 'México', anio_rookie: resto.anio_rookie ?? null, descripcion: null, logo_ruta: null, logo_blob,
      autor: 'Coach', dispositivo, actualizado_at,
      horas: { nombre: actualizado_at }, historial: [],
    })
    await bd.eventos.bulkAdd(eventos)
    await bd.evento_equipos.bulkAdd(eventos.map((e) => ({ evento_id: e.id, equipo_id })))
    await bd.ajustes.add({ id: 'este', espacio_id, evento_id: eventos[0]!.id, dispositivo, primera_temporada })
  })
}
