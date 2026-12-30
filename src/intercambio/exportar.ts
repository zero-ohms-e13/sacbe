import type { BaseSacbe } from '../datos/bd'
import { autorDe } from '../datos/modo'
import type { Ajustes } from '../datos/tipos'
import type { Contenido, TipoArchivo } from './formato'
import { crearZip } from './zip'

/** Cuánto pesan los videos guardados, para preguntar antes de incluirlos. */
export async function pesoVideos(bd: BaseSacbe) {
  let cuantos = 0
  let peso = 0
  await bd.medios.each((m) => { if (m.tipo === 'video' && m.blob) { cuantos++; peso += m.blob.size } })
  return { cuantos, peso }
}

/** `soloTexto` deja fuera fotos, videos y logos, para los códigos QR. */
export async function crearArchivo(bd: BaseSacbe, ajustes: Ajustes, tipo: TipoArchivo, conVideos: boolean, soloTexto = false): Promise<{ archivo: Blob; nombre: string }> {
  if (tipo === 'respaldo' && ajustes.modo !== 'coach') throw new Error('Solo el coach hace el respaldo completo')
  const espacio = (await bd.espacios.get(ajustes.espacio_id))!
  const ahora = new Date()
  const captura = tipo !== 'lista'
  const equipos = await bd.equipos.toArray()
  const medios = captura ? (await bd.medios.toArray()).filter((m) => m.enlace || (!soloTexto && (conVideos || m.tipo === 'foto'))) : []

  const contenido: Contenido = {
    formato: 'sacbe', version: 1, tipo, espacio, creado_at: ahora.toISOString(), autor: autorDe(ajustes), dispositivo: ajustes.dispositivo,
    ajustes: { evento_id: ajustes.evento_id, primera_temporada: ajustes.primera_temporada, pais: ajustes.pais },
    tablas: {
      equipos: equipos.map(({ logo_blob: _, ...e }) => e) as Contenido['tablas']['equipos'],
      eventos: await bd.eventos.toArray(),
      evento_equipos: await bd.evento_equipos.toArray(),
      partidos: await bd.partidos.toArray() as Contenido['tablas']['partidos'],
      contactos: captura ? await bd.contactos.toArray() : [],
      fichas: captura ? await bd.fichas.toArray() as Contenido['tablas']['fichas'] : [],
      puntajes: captura ? await bd.puntajes.toArray() : [],
      observaciones: captura ? await bd.observaciones.toArray() as Contenido['tablas']['observaciones'] : [],
      medios: medios.map(({ blob, ...m }) => ({ ...m, clase: blob?.type || null })),
      // Lo del coach solo se lee para su propio respaldo.
      valoraciones: tipo === 'respaldo' ? await bd.valoraciones.toArray() : [],
      borrados: tipo === 'respaldo' ? await bd.borrados.toArray() : [],
    },
  }
  const archivo = await crearZip([
    { nombre: 'datos.json', contenido: new Blob([JSON.stringify(contenido)]) },
    ...equipos.flatMap((e) => (e.logo_blob && !soloTexto ? [{ nombre: `logos/${e.id}`, contenido: e.logo_blob }] : [])),
    ...medios.flatMap((m) => (m.blob ? [{ nombre: `medios/${m.id}`, contenido: m.blob }] : [])),
  ])
  const dos = (n: number) => String(n).padStart(2, '0')
  const cuando = `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}-${dos(ahora.getHours())}${dos(ahora.getMinutes())}`
  const quien = tipo === 'respaldo' ? 'respaldo' : tipo === 'lista' ? 'lista' : autorDe(ajustes).toLowerCase().replace(' ', '')
  return { archivo, nombre: `sacbe-${espacio.numero}-${quien}-${cuando}.sacbe` }
}
