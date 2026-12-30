// Equipos y regionales públicos de México, guardados con la app para usarlos sin internet.
import { z } from 'zod'

const equipo = z.object({
  numero: z.number(),
  nombre: z.string(),
  escuela: z.string().nullable(),
  ciudad: z.string().nullable(),
  estado: z.string().nullable(),
  anio_rookie: z.number().nullable(),
  logo: z.string().startsWith('data:image/png;base64,').nullable(),
})
const evento = z.object({
  codigo: z.string(),
  nombre: z.string(),
  ciudad: z.string().nullable(),
  inicio: z.string(),
  fin: z.string(),
})
export const esquemaCatalogo = z.object({ actualizado: z.string(), equipos: z.array(equipo), eventos: z.array(evento) })

export type Catalogo = z.infer<typeof esquemaCatalogo>
export type EquipoCatalogo = z.infer<typeof equipo>
export type EventoCatalogo = z.infer<typeof evento>

const vacio: Catalogo = { actualizado: '', equipos: [], eventos: [] }
let guardado: Promise<Catalogo> | undefined

/** Si el catálogo falla, la app sigue: los equipos se escriben a mano. */
export function leerCatalogo(): Promise<Catalogo> {
  guardado ??= fetch('/catalogo-mx.json')
    .then(async (r) => esquemaCatalogo.parse(await r.json()))
    .catch(() => {
      guardado = undefined
      return vacio
    })
  return guardado
}

const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const mismaCiudad = (a: string | null, b: string | null) => !!a && !!b && simple(a) === simple(b)

/** Busca por número (desde el inicio) o por nombre, escuela o ciudad, sin importar acentos. */
export function buscarEquipos(equipos: EquipoCatalogo[], texto: string): EquipoCatalogo[] {
  const t = simple(texto.trim())
  if (!t) return []
  if (/^\d+$/.test(t)) return equipos.filter((e) => String(e.numero).startsWith(t))
  const palabras = t.split(/\s+/)
  return equipos.filter((e) => {
    const todo = simple([e.nombre, e.escuela, e.ciudad].join(' '))
    return palabras.every((p) => todo.includes(p))
  })
}
