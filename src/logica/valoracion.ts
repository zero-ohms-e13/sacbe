import definicion from '../juego/biobuzz/valoracion.json'

export const temas = definicion.estrellas
export const gruposEtiquetas = definicion.etiquetas
export const porHacer = gruposEtiquetas.find((g) => g.grupo === 'Por hacer')!.opciones
const quita: Record<string, string> = definicion.quita

/** Pone o quita una etiqueta. Lo ya hecho quita su pendiente. */
export function marcarEtiqueta(previas: string[], etiqueta: string): string[] {
  if (previas.includes(etiqueta)) return previas.filter((e) => e !== etiqueta)
  return [...previas.filter((e) => e !== quita[etiqueta]), etiqueta]
}

/** Qué significa cada número de estrellas. 2 y 4 son puntos intermedios. */
export function significado(tema: (typeof temas)[number], n: number | undefined): string {
  if (!n) return 'Sin calificar'
  if (n === 2) return 'Entre 1 y 3.'
  if (n === 4) return 'Entre 3 y 5.'
  return tema[String(n) as '1' | '3' | '5']
}
