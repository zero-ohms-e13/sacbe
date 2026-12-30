import type { BaseSacbe } from './bd'
import type { Ajustes } from './tipos'

/** ¿Hay algo capturado después del último archivo que se guardó? */
export async function faltaRespaldo(bd: BaseSacbe, ajustes: Ajustes): Promise<boolean> {
  const desde = ajustes.ultimo_archivo ?? ''
  const nuevos = await Promise.all([
    bd.fichas.filter((f) => f.actualizado_at > desde && Object.keys(f.datos).length > 0).count(),
    bd.puntajes.filter((p) => p.actualizado_at > desde).count(),
    bd.observaciones.filter((o) => o.actualizado_at > desde).count(),
    bd.medios.filter((m) => m.creado_at > desde).count(),
    ajustes.modo === 'coach' ? bd.valoraciones.filter((v) => v.actualizado_at > desde).count() : 0,
  ])
  return nuevos.some((n) => n > 0)
}

/** Fotos o videos que todavía no van en ningún archivo. Los códigos QR no los llevan. */
export const mediosSinGuardar = (bd: BaseSacbe, ajustes: Ajustes) =>
  bd.medios.filter((m) => !!m.blob && m.creado_at > (ajustes.ultimo_archivo ?? '')).count()

export const anotarRespaldo = (bd: BaseSacbe, hora: string) => bd.ajustes.update('este', { ultimo_archivo: hora })
