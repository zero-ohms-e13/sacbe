import type { Datos, Observacion, Partido } from '../datos/tipos'
import { camposPartido, puntuacion } from '../juego/biobuzz'
import type { CampoPartido } from '../juego/biobuzz/esquemas'
import { contestado } from './ficha'

export const tiposPartido: { valor: Partido['tipo']; texto: string }[] = [
  { valor: 'practica', texto: 'Práctica' }, { valor: 'clasificacion', texto: 'Clasificación' }, { valor: 'playoff', texto: 'Playoff' },
]
export const nombrePartido = (p: Pick<Partido, 'tipo' | 'numero'>) => `${tiposPartido.find((t) => t.valor === p.tipo)!.texto} ${p.numero}`
export const lugares = ['rojo1', 'rojo2', 'azul1', 'azul2'] as const
export const alianzaEn = (p: Partido, numero: number) =>
  p.rojo1 === numero || p.rojo2 === numero ? 'roja' : p.azul1 === numero || p.azul2 === numero ? 'azul' : null

const { auto, transicion, teleop, flower_abre_restando } = puntuacion.tiempos_s
export interface Reloj { fase: 'auto' | 'transicion' | 'teleop' | 'fin'; resta: number; /** Segundos para que se abra la FLOWER; 0 si ya se puede. */ faltaFlower: number }

/** En qué va el partido según los segundos que llevan. */
export function reloj(segundos: number): Reloj {
  const faltaFlower = Math.max(auto + transicion + teleop - flower_abre_restando - segundos, 0)
  if (segundos < auto) return { fase: 'auto', resta: auto - segundos, faltaFlower }
  if (segundos < auto + transicion) return { fase: 'transicion', resta: auto + transicion - segundos, faltaFlower }
  const resta = auto + transicion + teleop - segundos
  if (resta <= 0) return { fase: 'fin', resta: 0, faltaFlower }
  return { fase: 'teleop', resta, faltaFlower }
}

/** Una tanda: 1 ciclo, las que lanzó y las que entraron. */
export const sumarTanda = (d: Datos, fase: 'auto' | 'teleop', dentro: number, lanzadas: number): Datos => ({
  [`${fase}_ciclos`]: suma(d[`${fase}_ciclos`], 1),
  pelotas_lanzadas: suma(d.pelotas_lanzadas, lanzadas),
  pelotas_dentro: suma(d.pelotas_dentro, dentro),
})
export const suma = (previo: unknown, n: number) => Math.max((typeof previo === 'number' ? previo : 0) + n, 0)

/** Lo que nadie tocó. Se pregunta al terminar, porque un vacío no es lo mismo que 0. */
export function pendientes(d: Datos): CampoPartido[] {
  const noVistos = (d.no_vi as string[] | undefined) ?? []
  return camposPartido.filter((c) => c.al_cerrar && !contestado(d[c.id]) && !noVistos.includes(c.id))
}
export const ninguno = (c: CampoPartido) => (c.tipo === 'si_no' ? false : c.tipo === 'numero' ? 0 : [c.exclusiva!])

const contestadas = (o: Observacion) => camposPartido.filter((c) => contestado(o.datos[c.id])).length

/**
 * De varias observaciones del mismo robot en el mismo partido, cuál cuenta. Primero la que eligió el coach;
 * si no eligió, la terminada, la más completa y la más reciente. Devuelve todas, con la principal al inicio.
 */
export const ordenarObservaciones = (lista: Observacion[]) => [...lista].sort((a, b) =>
  String(b.datos.principal ?? '').localeCompare(String(a.datos.principal ?? ''))
  || Number(b.datos.terminada === true) - Number(a.datos.terminada === true)
  || contestadas(b) - contestadas(a)
  || b.actualizado_at.localeCompare(a.actualizado_at)
  || a.id.localeCompare(b.id))

export interface Media { promedio: number; maximo: number; partidos: number }
export interface Veces { si: number; partidos: number }

function media(valores: unknown[]): Media | null {
  const n = valores.filter((v) => typeof v === 'number')
  return n.length === 0 ? null : { promedio: n.reduce((a, b) => a + b, 0) / n.length, maximo: Math.max(...n), partidos: n.length }
}
function veces(valores: (boolean | undefined)[]): Veces | null {
  const n = valores.filter((v) => v !== undefined)
  return n.length === 0 ? null : { si: n.filter(Boolean).length, partidos: n.length }
}

/** Promedios de un robot. Recibe una sola observación por partido: la principal. */
export function promedios(principales: Observacion[]) {
  // Un partido a medias daría un conteo incompleto como si fuera el total.
  const listas = principales.filter((o) => o.datos.terminada === true)
  const d = listas.filter((o) => o.datos.se_presento !== false).map((o) => o.datos)
  const siNo = (c: string) => veces(d.map((x) => x[c] as boolean | undefined))
  const conPunteria = d.filter((x) => typeof x.pelotas_lanzadas === 'number' && x.pelotas_lanzadas > 0 && typeof x.pelotas_dentro === 'number')
  const total = (c: string) => conPunteria.reduce((s, x) => s + (x[c] as number), 0)
  return {
    vistos: d.length,
    noSePresento: listas.length - d.length,
    sinTerminar: principales.length - listas.length,
    ciclos: media(d.map((x) => (typeof x.auto_ciclos === 'number' && typeof x.teleop_ciclos === 'number' ? x.auto_ciclos + x.teleop_ciclos : null))),
    ciclosAuto: media(d.map((x) => x.auto_ciclos)),
    ciclosTeleop: media(d.map((x) => x.teleop_ciclos)),
    punteria: conPunteria.length === 0 ? null
      : { dentro: total('pelotas_dentro'), lanzadas: total('pelotas_lanzadas'), partidos: conPunteria.length },
    autoCompleto: veces(d.map((x) => (contestado(x.auto_funciono) ? x.auto_funciono === 'Completo' : undefined))),
    leave: siNo('auto_leave'),
    parkAuto: siNo('auto_park'),
    parkFinal: siNo('teleop_park'),
    flower: veces(d.map((x) => {
      const n = [x.flower_nectar, x.flower_pollen].filter((v) => typeof v === 'number')
      return n.some((v) => v > 0) ? true : n.length === 2 ? false : undefined
    })),
    fallas: veces(d.map((x) => (contestado(x.fallas) ? !(x.fallas as string[]).includes('Ninguna') : undefined))),
    defensa: veces(d.map((x) => (contestado(x.defensa) ? x.defensa === 'Hizo defensa' : undefined))),
    faltasMinor: media(d.map((x) => x.faltas_minor)),
    faltasMajor: media(d.map((x) => x.faltas_major)),
    manejo: media(d.map((x) => x.manejo)),
  }
}
export type Promedios = ReturnType<typeof promedios>
