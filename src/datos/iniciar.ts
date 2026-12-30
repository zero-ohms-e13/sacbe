import { z } from 'zod'
import { temporada } from '../juego/biobuzz'
import { idFijo } from '../logica/ids'
import type { BaseSacbe } from './bd'
import { esquemaEvento, type EventoCatalogo } from './catalogo'
import { datosDeLogo } from './logos'
import { autorDe } from './modo'
import type { Ajustes, Evento } from './tipos'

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
  modo: z.enum(['coach', 'scout']).default('coach'),
  pais: z.object({ id: z.string(), nombre: z.string() }),
  /** El regional al que van; null si todavía no saben. */
  evento: esquemaEvento.nullable(),
})
export type Inicio = z.input<typeof esquemaInicio>

export const idEnsayo = (numero: number) => idFijo(`evento:${numero}:ensayo`)

async function eventoNuevo(numero: number, espacio_id: string, e: EventoCatalogo): Promise<Evento> {
  return {
    id: await idFijo(`evento:${numero}:${e.codigo}`), espacio_id, nombre: e.nombre, temporada,
    codigo_first: e.codigo, inicio: e.inicio, fin: e.fin, sede: e.ciudad ?? null,
  }
}

/** Agrega otro evento y empieza a trabajar en él. */
export async function agregarEvento(bd: BaseSacbe, ajustes: Ajustes, entrada: EventoCatalogo) {
  const espacio = (await bd.espacios.get(ajustes.espacio_id))!
  const evento = await eventoNuevo(espacio.numero, espacio.id, entrada)
  await bd.transaction('rw', [bd.ajustes, bd.eventos, bd.equipos, bd.evento_equipos], async () => {
    await bd.eventos.put(evento)
    const propio = (await bd.equipos.where('numero').equals(espacio.numero).first())!
    await bd.evento_equipos.put({ evento_id: evento.id, equipo_id: propio.id })
    await bd.ajustes.update('este', { evento_id: evento.id })
  })
}

/** Deja lista la app para un equipo: su espacio, su propio equipo y los eventos. */
export async function iniciar(bd: BaseSacbe, entrada: Inicio, ahora = new Date()) {
  const { numero, nombre, primera_temporada, evento, logo, pais, modo, ...resto } = esquemaInicio.parse(entrada)
  // Los ids se calculan antes de abrir la transacción: IndexedDB la cierra si espera otra cosa.
  const espacio_id = await idFijo(`espacio:${numero}`)
  const equipo_id = await idFijo(`equipo:${numero}`)
  // El Ensayo sirve para practicar con la app sin tocar los datos del regional.
  const eventos: Evento[] = [{
    id: await idEnsayo(numero), espacio_id, nombre: 'Ensayo', temporada,
    codigo_first: null, inicio: null, fin: null, sede: null,
  }]
  if (evento) eventos.push(await eventoNuevo(numero, espacio_id, evento))
  const logos = await datosDeLogo(logo)
  const dispositivo = crypto.randomUUID()
  const actualizado_at = ahora.toISOString()

  await bd.transaction('rw', [bd.ajustes, bd.espacios, bd.equipos, bd.eventos, bd.evento_equipos], async () => {
    if (await bd.ajustes.get('este')) throw new Error('Este dispositivo ya tiene equipo')
    await bd.espacios.add({ id: espacio_id, nombre, numero })
    await bd.equipos.add({
      id: equipo_id, numero, nombre,
      escuela: resto.escuela ?? null, ciudad: resto.ciudad ?? null, estado: resto.estado ?? null,
      pais: pais.nombre, anio_rookie: resto.anio_rookie ?? null, descripcion: null, ...logos,
      autor: autorDe({ modo, scout: 1 }), dispositivo, actualizado_at,
      horas: { nombre: actualizado_at }, historial: [],
    })
    await bd.eventos.bulkAdd(eventos)
    await bd.evento_equipos.bulkAdd(eventos.map((e) => ({ evento_id: e.id, equipo_id })))
    await bd.ajustes.add({ id: 'este', espacio_id, evento_id: eventos[0]!.id, dispositivo, primera_temporada, pais: pais.id, modo, scout: 1, pin: null })
  })
}
