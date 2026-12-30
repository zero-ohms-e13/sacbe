import { z } from 'zod'
import { eventosIniciales, temporada } from '../juego/biobuzz'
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
})
export type Inicio = z.infer<typeof esquemaInicio>

/** Deja lista la app para un equipo: su espacio, su propio equipo y los eventos. */
export async function iniciar(bd: BaseSacbe, entrada: Inicio, ahora = new Date()) {
  const { numero, nombre, primera_temporada } = esquemaInicio.parse(entrada)
  // Los ids se calculan antes de abrir la transacción: IndexedDB la cierra si espera otra cosa.
  const espacio_id = await idFijo(`espacio:${numero}`)
  const equipo_id = await idFijo(`equipo:${numero}`)
  const eventos: Evento[] = await Promise.all(
    eventosIniciales.map(async ({ clave, ...e }) => ({
      ...e, id: await idFijo(`evento:${numero}:${clave}`), espacio_id, codigo_first: null, temporada,
    })),
  )
  const dispositivo = crypto.randomUUID()
  const actualizado_at = ahora.toISOString()
  // Hasta que pase el ensayo se trabaja en él; después, en el siguiente evento.
  const hoy = ahora.toLocaleDateString('sv') // AAAA-MM-DD en hora local
  const actual = eventos.find((e) => e.fin! >= hoy) ?? eventos.at(-1)!

  await bd.transaction('rw', [bd.ajustes, bd.espacios, bd.equipos, bd.eventos, bd.evento_equipos], async () => {
    if (await bd.ajustes.get('este')) throw new Error('Este dispositivo ya tiene equipo')
    await bd.espacios.add({ id: espacio_id, nombre, numero })
    await bd.equipos.add({
      id: equipo_id, numero, nombre,
      escuela: null, ciudad: null, estado: null, pais: 'México', anio_rookie: null,
      descripcion: null, logo_ruta: null, logo_blob: null,
      autor: 'Coach', dispositivo, actualizado_at,
      horas: { nombre: actualizado_at }, historial: [],
    })
    await bd.eventos.bulkAdd(eventos)
    await bd.evento_equipos.bulkAdd(eventos.map((e) => ({ evento_id: e.id, equipo_id })))
    await bd.ajustes.add({ id: 'este', espacio_id, evento_id: actual.id, dispositivo, primera_temporada })
  })
}
