import type { Campo, Termino } from '../juego/biobuzz/esquemas'

type Datos = Record<string, unknown>

/** Vacío es "Sin preguntar". Un 0 y un "No" sí son respuestas. */
export const contestado = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)

/** Una pregunta que depende de otra solo aparece cuando la otra ya se contestó. Si se oculta, su dato no se borra. */
export function visible(campo: Campo, datos: Datos, campos: Campo[]): boolean {
  const regla = campo.mostrar_si
  if (!regla) return true
  const padre = campos.find((c) => c.id === regla.campo)!
  const valor = datos[regla.campo]
  return visible(padre, datos, campos) && contestado(valor) && valor !== regla.distinto_de
}

export function avance(preguntas: Campo[], datos: Datos, campos: Campo[]) {
  const vivas = preguntas.filter((c) => visible(c, datos, campos))
  return { total: vivas.length, hechas: vivas.filter((c) => contestado(datos[c.id])).length }
}

/** Marca o desmarca una opción; "Nada" y las demás se quitan entre sí. */
export function alternar(previas: string[], opcion: string, exclusiva?: string): string[] {
  if (previas.includes(opcion)) return previas.filter((o) => o !== opcion)
  return opcion === exclusiva ? [opcion] : [...previas.filter((o) => o !== exclusiva), opcion]
}

const FACTOR: Record<string, number> = { 'm/s': 1, 'ft/s': 0.3048, 'in/s': 0.0254, mm: 1, in: 25.4, s: 1 }
/** Pasa a la unidad en que se guarda: m/s, mm o s. */
export const convertir = (valor: number, unidad: string) => Number((valor * FACTOR[unidad]!).toFixed(4))

/** Lee lo que escribió el scout. Devuelve el número en la unidad original o un aviso. */
export function leerNumero(texto: string, campo: Pick<Campo, 'min' | 'max' | 'unidades'>): { valor?: number; error?: string } {
  const limpio = texto.trim().replace(',', '.')
  if (!limpio) return {}
  if (!/^\d+(\.\d+)?$/.test(limpio)) return { error: 'Escribe solo el número.' }
  const valor = Number(limpio)
  if (!campo.unidades && !Number.isInteger(valor)) return { error: 'Escribe un número entero.' }
  if (campo.min !== undefined && valor < campo.min) return { error: `El mínimo es ${campo.min}.` }
  if (campo.max !== undefined && valor > campo.max) return { error: `El máximo es ${campo.max}.` }
  return { valor }
}

/** Velocidad en m/s sin contar fricción ni peso. null si falta algún dato. */
export function velocidadTeorica(datos: Datos): number | null {
  const n = (id: string) => (typeof datos[id] === 'number' && (datos[id] as number) > 0 ? (datos[id] as number) : null)
  const rpm = n('chasis_rpm')
  const diametro = n('llanta_diametro_mm')
  const directo = datos.chasis_transmision === 'Directo'
  const motor = directo ? 1 : n('dientes_motor')
  const llanta = directo ? 1 : n('dientes_llanta')
  if (!rpm || !diametro || !motor || !llanta || !datos.chasis_transmision) return null
  return ((rpm * motor) / llanta / 60) * Math.PI * (diametro / 1000)
}

/** Separa un texto para poder subrayar los términos que tienen explicación. Cada término sale una vez. */
export function separarTerminos(texto: string, terminos: Termino[]): { texto: string; termino?: Termino }[] {
  const porForma = new Map(terminos.flatMap((t) => t.formas.map((f) => [f.toLowerCase(), t] as const)))
  const formas = [...porForma.keys()].sort((a, b) => b.length - a.length)
  const vistos = new Set<Termino>()
  return texto.split(new RegExp(`(?<![\\p{L}-])(${formas.join('|')})(?![\\p{L}-])`, 'giu')).filter(Boolean).map((parte) => {
    const termino = porForma.get(parte.toLowerCase())
    if (!termino || vistos.has(termino)) return { texto: parte }
    vistos.add(termino)
    return { texto: parte, termino }
  })
}
