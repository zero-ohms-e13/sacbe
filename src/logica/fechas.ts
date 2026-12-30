const aFecha = (texto: string) => {
  const [a, m, d] = texto.split('-').map(Number)
  return new Date(a!, m! - 1, d!)
}

export function rango(inicio: string, fin: string): string {
  const texto = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' }).format(aFecha(fin))
  return inicio === fin ? texto : `${aFecha(inicio).getDate()} y ${texto}`
}

/** Texto corto de cuánto falta para un evento, contando días de calendario. */
export function cuantoFalta(inicio: string, fin: string, ahora = new Date()): string {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const dias = Math.round((aFecha(inicio).getTime() - hoy.getTime()) / 86_400_000)
  if (dias > 1) return `Faltan ${dias} días`
  if (dias === 1) return 'Es mañana'
  return hoy <= aFecha(fin) ? 'Es hoy' : 'Ya pasó'
}
