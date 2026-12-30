// Cuadros del campo como en la figura 9-5 del manual, vistos desde el público: A a F de izquierda a derecha, 1 abajo.
// Regla G304: empiezan en el lado de su alianza, tocando la pared y fuera de la LOADING ZONE.
export const columnas = ['A', 'B', 'C', 'D', 'E', 'F'] as const
export const filas = [6, 5, 4, 3, 2, 1] as const
const zonaDeCarga = new Set(['A5', 'F2'])

export type Alianza = 'roja' | 'azul'
export const alianzaDe = (cuadro: string): Alianza => ('ABC'.includes(cuadro[0]!) ? 'roja' : 'azul')
export const esZonaDeCarga = (cuadro: string) => zonaDeCarga.has(cuadro)
export function puedeEmpezar(cuadro: string): boolean {
  const pared = 'AF'.includes(cuadro[0]!) || '16'.includes(cuadro[1]!)
  return pared && !esZonaDeCarga(cuadro)
}
/** Las 4 FLOWERS, en porcentaje del ancho y alto del campo. */
export const flores = [{ x: 33.3, y: 2 }, { x: 98, y: 33.3 }, { x: 2, y: 66.7 }, { x: 66.7, y: 98 }]
