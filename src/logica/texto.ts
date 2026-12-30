import { alianzaDe } from '../juego/biobuzz/campo'
import type { Campo } from '../juego/biobuzz/esquemas'

/** Una respuesta de la ficha en palabras. */
export function enTexto(campo: Pick<Campo, 'id' | 'tipo' | 'guardar_en'>, v: unknown, datos: Record<string, unknown> = {}): string {
  const otro = (o: string) => (o === 'Otro' && datos[`${campo.id}_otro`] ? `Otro: ${datos[`${campo.id}_otro`]}` : o)
  if (campo.tipo === 'mapa' && Array.isArray(v)) {
    const de = (a: 'roja' | 'azul') => (v as string[]).filter((c) => alianzaDe(c) === a).sort().join(', ')
    return [de('roja') && `Roja: ${de('roja')}`, de('azul') && `Azul: ${de('azul')}`].filter(Boolean).join(' · ')
  }
  if (Array.isArray(v)) return v.map(otro).join(', ')
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (typeof v === 'number') return `${Number(v.toFixed(2))}${campo.guardar_en ? ` ${campo.guardar_en}` : ''}`
  return otro(String(v))
}
