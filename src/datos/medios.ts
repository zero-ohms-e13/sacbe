import type { BaseSacbe } from './bd'
import { borrarRegistro } from './borrar'
import { eventoDeFicha } from './fichas'
import { autorDe } from './modo'
import type { Ajustes, Equipo, Medio } from './tipos'

export const SEGUNDOS = 30
export const PESO_FOTO = 300_000
const PESO_VIDEO = 150_000_000

/** Aviso que se puede enseñar tal cual a quien usa la app. */
export class AvisoMedio extends Error {}

/** Achica la foto a menos de 300 KB. Al redibujarla también se quitan la ubicación y otros datos ocultos. */
export async function comprimirFoto(origen: ImageBitmapSource): Promise<Blob> {
  const mapa = await createImageBitmap(origen).catch(() => { throw new AvisoMedio('No se pudo abrir esa imagen. Prueba con JPG o PNG.') })
  try {
    const lienzo = document.createElement('canvas')
    for (let lado = 1600; ; lado = Math.round(lado * 0.75)) {
      const escala = Math.min(lado / Math.max(mapa.width, mapa.height), 1)
      lienzo.width = Math.max(Math.round(mapa.width * escala), 1)
      lienzo.height = Math.max(Math.round(mapa.height * escala), 1)
      lienzo.getContext('2d')!.drawImage(mapa, 0, 0, lienzo.width, lienzo.height)
      for (const calidad of [0.82, 0.7, 0.55]) {
        const b = await new Promise<Blob | null>((r) => lienzo.toBlob(r, 'image/jpeg', calidad))
        if (!b) throw new AvisoMedio('No se pudo guardar esa imagen.')
        if (b.size < PESO_FOTO || lado < 300) return b
      }
    }
  } finally {
    mapa.close()
  }
}

export function duracionDe(video: Blob): Promise<number> {
  const url = URL.createObjectURL(video)
  return new Promise<number>((bien, mal) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onerror = () => mal(new AvisoMedio('No se pudo abrir ese video.'))
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration)) return bien(v.duration)
      // Algunos videos no traen su duración: se busca el final para conocerla.
      v.ontimeupdate = () => bien(v.duration)
      v.currentTime = 1e7
    }
    v.src = url
  }).finally(() => URL.revokeObjectURL(url))
}

/** De qué robot es y, si se tomó en un partido, de cuál. */
type EquipoCorto = Pick<Equipo, 'id' | 'numero'> & { partido_id?: string | null }

async function agregar(bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto, datos: Pick<Medio, 'tipo' | 'blob' | 'enlace'>) {
  await bd.medios.add({
    ...datos, id: crypto.randomUUID(), espacio_id: ajustes.espacio_id, equipo_id: equipo.id,
    evento_id: await eventoDeFicha(bd, ajustes, equipo.numero), partido_id: equipo.partido_id ?? null, ruta: null, nota: null,
    autor: autorDe(ajustes), dispositivo: ajustes.dispositivo, creado_at: new Date().toISOString(),
  })
}

export const guardarFoto = async (bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto, origen: ImageBitmapSource) =>
  agregar(bd, ajustes, equipo, { tipo: 'foto', blob: await comprimirFoto(origen), enlace: null })

export const guardarVideo = (bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto, blob: Blob) =>
  agregar(bd, ajustes, equipo, { tipo: 'video', blob, enlace: null })

/** Foto o video que ya estaba en el dispositivo. */
export async function guardarArchivo(bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto, archivo: File) {
  if (!archivo.type.startsWith('video/')) return guardarFoto(bd, ajustes, equipo, archivo)
  const segundos = await duracionDe(archivo)
  if (segundos > SEGUNDOS + 1) {
    throw new AvisoMedio(`Ese video dura ${Math.round(segundos)} segundos y el máximo es ${SEGUNDOS}. Recórtalo o guarda su enlace.`)
  }
  if (archivo.size > PESO_VIDEO) throw new AvisoMedio('Ese video pesa demasiado. Grábalo con menos calidad o guarda su enlace.')
  return guardarVideo(bd, ajustes, equipo, archivo)
}

export async function guardarEnlace(bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto, texto: string) {
  const enlace = texto.trim()
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(enlace)) throw new AvisoMedio('Pega el enlace completo. Empieza con https://')
  await agregar(bd, ajustes, equipo, { tipo: 'video', blob: null, enlace })
}

export async function leerMedios(bd: BaseSacbe, ajustes: Ajustes, equipo: EquipoCorto) {
  const evento_id = await eventoDeFicha(bd, ajustes, equipo.numero)
  const lista = await bd.medios.where('equipo_id').equals(equipo.id).toArray()
  return lista.filter((m) => m.evento_id === evento_id).sort((a, b) => b.creado_at.localeCompare(a.creado_at))
}

export const quitarMedio = (bd: BaseSacbe, id: string) => borrarRegistro(bd, 'medios', id)
