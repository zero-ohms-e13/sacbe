const aFecha = (texto: string) => {
  const [a, m, d] = texto.split('-').map(Number)
  return new Date(a!, m! - 1, d!)
}

export function rango(inicio: string, fin: string): string {
  const texto = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' }).format(aFecha(fin))
  return inicio === fin ? texto : `${aFecha(inicio).getDate()} y ${texto}`
}

/** Días de calendario que faltan; 0 durante el evento y null si ya pasó. */
export function diasPara(inicio: string, fin: string, ahora = new Date()): number | null {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  if (hoy > aFecha(fin)) return null
  return Math.max(Math.round((aFecha(inicio).getTime() - hoy.getTime()) / 86_400_000), 0)
}

export function cuantoFalta(dias: number | null): string {
  if (dias === null) return 'Ya pasó'
  if (dias === 0) return 'Es hoy'
  return dias === 1 ? 'Es mañana' : `Faltan ${dias} días`
}
