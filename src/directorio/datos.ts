// De dónde sale el directorio. Hoy es una muestra; con la base en la nube solo cambia este archivo.
// Aquí no se lee nada del scouting: esta parte es pública.
import { useEffect, useState } from 'react'
import { simple } from '../datos/catalogo'
import { demo } from './demo'
import type { Directorio, EquipoPublico, Solicitud } from './esquema'

const leerDirectorio = async (): Promise<Directorio> => demo

/** En la muestra no se manda ni se guarda nada. */
export async function enviarSolicitud(_: Solicitud): Promise<void> {}

/** `undefined` mientras carga y `null` si no se pudo traer. */
export function usarDirectorio(): Directorio | null | undefined {
  const [d, setD] = useState<Directorio | null>()
  useEffect(() => {
    let vigente = true
    leerDirectorio().then((x) => vigente && setD(x), () => vigente && setD(null))
    return () => { vigente = false }
  }, [])
  return d
}

export interface Filtros { texto: string; pais: string; estado: string; ayudan: boolean }

/** Primero México y, en cada país, los que responden dudas. */
export function filtrar(equipos: EquipoPublico[], { texto, pais, estado, ayudan }: Filtros): EquipoPublico[] {
  const t = simple(texto.trim())
  const palabras = t.split(/\s+/)
  return equipos
    .filter((e) => (!pais || e.pais === pais) && (!estado || e.estado === estado) && (!ayudan || e.acepta_mentoria))
    .filter((e) => {
      if (!t) return true
      if (/^\d+$/.test(t)) return String(e.numero).startsWith(t)
      const todo = simple([e.nombre, e.escuela, e.ciudad, e.estado, e.pais].join(' '))
      return palabras.every((p) => todo.includes(p))
    })
    .sort((a, b) => ordenPais(a.pais, b.pais) || Number(b.acepta_mentoria) - Number(a.acepta_mentoria) || a.numero - b.numero)
}
export const ordenPais = (a: string, b: string) => Number(b === 'México') - Number(a === 'México') || a.localeCompare(b, 'es')
export const lugarDe = (e: Pick<EquipoPublico, 'ciudad' | 'estado' | 'pais'>) =>
  [e.ciudad, e.estado !== e.ciudad && e.estado, e.pais !== 'México' && e.pais].filter(Boolean).join(', ')
