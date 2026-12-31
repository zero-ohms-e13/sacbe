// Equipos y eventos públicos de FTC, un archivo por país. México viene con la app; los demás se bajan al elegirlos.
import { z } from 'zod'

const equipo = z.object({
  numero: z.number(),
  nombre: z.string(),
  escuela: z.string().nullish(),
  ciudad: z.string().nullish(),
  estado: z.string().nullish(),
  anio_rookie: z.number().nullish(),
  logo: z.string().regex(/^(data:image\/png;base64,|https:\/\/cdn\.ftcscout\.org\/)/).nullish(),
})
export const esquemaEvento = z.object({
  codigo: z.string(),
  nombre: z.string(),
  ciudad: z.string().nullish(),
  estado: z.string().nullish(),
  inicio: z.string(),
  fin: z.string(),
})
export const esquemaCatalogo = z.object({ equipos: z.array(equipo), eventos: z.array(esquemaEvento) })
export const esquemaPaises = z.object({
  actualizado: z.string(),
  paises: z.array(z.object({ id: z.string(), api: z.string(), nombre: z.string(), equipos: z.number() })),
  mundiales: z.array(esquemaEvento),
})

export type Catalogo = z.infer<typeof esquemaCatalogo>
export type EquipoCatalogo = z.infer<typeof equipo>
export type EventoCatalogo = z.infer<typeof esquemaEvento>
export type Paises = z.infer<typeof esquemaPaises>

const pedidos = new Map<string, Promise<unknown>>()
function leer<T>(id: string, esquema: z.ZodType<T>): Promise<T> {
  let p = pedidos.get(id) as Promise<T> | undefined
  if (!p) {
    p = fetch(`/catalogo/${id}.json`).then(async (r) => esquema.parse(await r.json()))
    p.catch(() => pedidos.delete(id)) // si falló, la próxima vez se vuelve a intentar
    pedidos.set(id, p)
  }
  return p
}
export const leerCatalogo = (pais: string) => leer(pais, esquemaCatalogo)
export const leerPaises = () => leer('paises', esquemaPaises)

export const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const mismaCiudad = (a?: string | null, b?: string | null) => !!a && !!b && simple(a) === simple(b)

/** Busca por número (desde el inicio) o por nombre, escuela o ciudad, sin importar acentos. */
export function buscarEquipos(equipos: EquipoCatalogo[], texto: string): EquipoCatalogo[] {
  const t = simple(texto.trim())
  if (!t) return []
  if (/^\d+$/.test(t)) return equipos.filter((e) => String(e.numero).startsWith(t))
  const palabras = t.split(/\s+/)
  return equipos.filter((e) => {
    const todo = simple([e.nombre, e.escuela, e.ciudad, e.estado].join(' '))
    return palabras.every((p) => todo.includes(p))
  })
}

/** Sin texto salen primero los del mismo estado; con texto, los que coinciden. */
export function buscarEventos(eventos: EventoCatalogo[], texto: string, estado?: string | null): EventoCatalogo[] {
  const palabras = simple(texto.trim()).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) {
    return [...eventos].sort((a, b) => Number(b.estado === estado) - Number(a.estado === estado))
  }
  return eventos.filter((e) => palabras.every((p) => simple([e.nombre, e.ciudad, e.estado, e.codigo].join(' ')).includes(p)))
}
