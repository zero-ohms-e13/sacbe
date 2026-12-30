import type { Puntaje } from '../datos/tipos'

export type Fuente = Puntaje['fuente']
export type Contexto = Puntaje['contexto']
type Puntos = 'puntos_sin_fouls' | 'puntos_con_fouls' | 'puntos_auto' | 'puntos_teleop'
export type NuevoPuntaje = Pick<Puntaje, 'contexto' | 'fuente' | Puntos>

export const fuentes: { id: Fuente; texto: string }[] = [
  { id: 'lo_dijo_el_equipo', texto: 'Lo dijo el equipo' }, { id: 'lo_vimos', texto: 'Lo vimos' }, { id: 'oficial', texto: 'Oficial' },
]
export const contextos: { id: Contexto; texto: string }[] = [
  { id: 'practica_solo', texto: 'Práctica solo' }, { id: 'practica_con_aliado', texto: 'Práctica con aliado' },
  { id: 'partido_oficial', texto: 'Partido oficial' },
]

const solo = (p: NuevoPuntaje) => p.contexto === 'practica_solo'
const renglones: { texto: string; campo: Puntos; entra: (p: NuevoPuntaje) => boolean }[] = [
  { texto: 'Solo, sin fouls', campo: 'puntos_sin_fouls', entra: solo },
  { texto: 'Solo, con fouls', campo: 'puntos_con_fouls', entra: solo },
  { texto: 'Con aliado, sin fouls', campo: 'puntos_sin_fouls', entra: (p) => !solo(p) },
  { texto: 'Con aliado, con fouls', campo: 'puntos_con_fouls', entra: (p) => !solo(p) },
  { texto: 'Autónomo', campo: 'puntos_auto', entra: () => true },
  { texto: 'TeleOp', campo: 'puntos_teleop', entra: () => true },
]

export interface Maximo { puntos: number; contexto: Contexto }

/** Los 6 máximos de la ficha. Cada origen va en su columna: nunca se mezcla lo dicho con lo visto o lo oficial. */
export function maximos(puntajes: NuevoPuntaje[]) {
  return renglones.map(({ texto, campo, entra }) => ({
    texto,
    por: Object.fromEntries(fuentes.map(({ id }) => {
      let mejor: Maximo | null = null
      for (const p of puntajes) {
        const puntos = p[campo]
        if (p.fuente !== id || puntos === null || !entra(p)) continue
        // En empate se queda el que logró solo: dice más del robot que un puntaje de la alianza.
        if (!mejor || puntos > mejor.puntos || (puntos === mejor.puntos && solo(p))) mejor = { puntos, contexto: p.contexto }
      }
      return [id, mejor]
    })) as Record<Fuente, Maximo | null>,
  }))
}

/** Devuelve qué está mal, o null si se puede guardar. */
export function revisarPuntaje(p: NuevoPuntaje): string | null {
  const { puntos_sin_fouls: sin, puntos_con_fouls: con, puntos_auto: auto, puntos_teleop: teleop } = p
  if ([sin, con, auto, teleop].every((n) => n === null)) return 'Escribe por lo menos un puntaje.'
  if (sin !== null && con !== null && con < sin) return 'Con fouls no puede ser menor que sin fouls.'
  const total = sin ?? con
  if (total !== null && Math.max(auto ?? 0, teleop ?? 0) > total) return 'Autónomo o TeleOp no puede ser mayor que el total.'
  if (p.fuente === 'oficial' && p.contexto !== 'partido_oficial') return 'Un puntaje oficial solo sale de un partido oficial.'
  return null
}
