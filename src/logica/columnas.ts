import type { Robot } from '../datos/comparar'
import { partidosTexto } from './comparar'
import { contestado } from './ficha'
import type { Veces } from './partidos'
import { temas } from './valoracion'

export interface Columna {
  id: string
  titulo: string
  texto: (r: Robot) => string
  /** Para ordenar: más alto va primero. Sin dato va al final. */
  valor?: (r: Robot) => number | null
}

const uno = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 1 })
const dicho = (r: Robot, c: string) => (contestado(r.datos[c]) ? [r.datos[c]].flat().join(', ') : 'Sin preguntar')
const parte = (v: Veces | null) => v && v.si / v.partidos
const visto = (v: Veces | null) => (v ? `${v.si} de ${partidosTexto(v.partidos)}` : 'Falta ver')
export const estrellas = (n: number | undefined) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : 'Sin calificar')

/** Lo que se compara. Lo visto va primero; lo que solo dijo el equipo lo aclara. */
export const columnas: Columna[] = [
  {
    id: 'ciclos', titulo: 'Ciclos por partido', valor: (r) => r.visto.ciclos?.promedio ?? null,
    texto: (r) => (r.visto.ciclos ? `${uno(r.visto.ciclos.promedio)} en ${partidosTexto(r.visto.ciclos.partidos)}`
      : contestado(r.datos.ciclos_partido) ? `${r.datos.ciclos_partido}, solo dicho` : 'Sin dato'),
  },
  {
    id: 'punteria', titulo: 'Puntería', valor: (r) => r.visto.punteria && r.visto.punteria.dentro / r.visto.punteria.lanzadas,
    texto: (r) => (r.visto.punteria ? `${Math.round((r.visto.punteria.dentro / r.visto.punteria.lanzadas) * 100)} % en ${partidosTexto(r.visto.punteria.partidos)}` : 'Falta ver'),
  },
  { id: 'auto', titulo: 'Autónomo completo', valor: (r) => parte(r.visto.autoCompleto), texto: (r) => visto(r.visto.autoCompleto) },
  { id: 'usa_flower', titulo: 'Usó la FLOWER', valor: (r) => parte(r.visto.flower), texto: (r) => visto(r.visto.flower) },
  { id: 'fallas', titulo: 'Tuvo fallas (menos es mejor)', valor: (r) => { const v = parte(r.visto.fallas); return v === null ? null : -v }, texto: (r) => visto(r.visto.fallas) },
  {
    id: 'maximo', titulo: 'Máximo con aliado, sin fouls', valor: (r) => r.maximo.oficial?.puntos ?? r.maximo.lo_vimos?.puntos ?? null,
    texto: (r) => (r.maximo.oficial ? `${r.maximo.oficial.puntos}, oficial` : r.maximo.lo_vimos ? `${r.maximo.lo_vimos.puntos}, visto`
      : r.maximo.lo_dijo_el_equipo ? `${r.maximo.lo_dijo_el_equipo.puntos}, solo dicho` : 'Sin dato sin fouls'),
  },
  { id: 'tiene_auto', titulo: '¿Tienen autónomo?', texto: (r) => dicho(r, 'tiene_auto') },
  { id: 'auto_adaptar', titulo: 'Adaptar su autónomo', texto: (r) => dicho(r, 'auto_adaptar').split(':')[0]! },
  { id: 'flower', titulo: 'Mecanismo de FLOWER', texto: (r) => dicho(r, 'flower') },
  { id: 'elementos', titulo: 'Qué agarran', texto: (r) => dicho(r, 'elementos') },
  { id: 'chasis_tipo', titulo: 'Chasis', texto: (r) => dicho(r, 'chasis_tipo') },
  {
    id: 'diferencias', titulo: 'Dicho contra visto',
    texto: (r) => {
      const comparados = r.temas.filter((t) => t.estado === 'Coincide' || t.estado === 'Diferente')
      const n = comparados.filter((t) => t.estado === 'Diferente').length
      return comparados.length === 0 ? 'Falta ver' : n === 0 ? `Coincide en ${comparados.length}` : `${n} ${n === 1 ? 'diferencia' : 'diferencias'} de ${comparados.length}`
    },
  },
]
export const columnasEstrellas: Columna[] = temas.map((t) => ({
  id: t.id, titulo: t.titulo, valor: (r) => r.valoracion?.estrellas[t.id] ?? null, texto: (r) => estrellas(r.valoracion?.estrellas[t.id]),
}))

export function ordenar(lista: Robot[], columna: Columna | undefined): Robot[] {
  if (!columna?.valor) return lista
  const v = (r: Robot) => columna.valor!(r) ?? -Infinity
  return [...lista].sort((a, b) => (v(a) === v(b) ? a.numero - b.numero : v(b) > v(a) ? 1 : -1))
}
