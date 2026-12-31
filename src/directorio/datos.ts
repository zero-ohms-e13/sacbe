// De dónde sale el directorio. Hoy es una muestra; con la base en la nube solo cambia este archivo.
// Aquí no se lee nada del scouting: esta parte es pública.
import { useEffect, useState } from 'react'
import { simple } from '../datos/catalogo'
import { demo } from './demo'
import type { Consejo, Directorio, EquipoGuardado, EquipoPublico, Solicitud, SolicitudGuardada } from './esquema'

/** La muestra vive en la memoria de la página: al recargar, empieza de nuevo. */
let muestra: { equipos: EquipoGuardado[]; consejos: Consejo[]; solicitudes: SolicitudGuardada[] } = structuredClone(demo)

export const leerDirectorio = async (): Promise<Directorio> => ({
  equipos: muestra.equipos.map((e) => ({ ...e, contactos: e.contactos.filter((c) => c.publico).map(({ tipo, valor }) => ({ tipo, valor })) })),
  consejos: muestra.consejos,
})

export async function enviarSolicitud(s: Solicitud): Promise<void> {
  muestra = { ...muestra, solicitudes: [...muestra.solicitudes, { ...s, id: crypto.randomUUID(), creado_at: new Date().toISOString(), estado: 'pendiente', motivo: null }] }
}

// ---------- Solo administradores ----------
export type Panel = Pick<typeof muestra, 'equipos' | 'solicitudes'>
export const leerPanel = async (): Promise<Panel> => muestra

/** Solo cambia si sigue en `desde`: otra persona pudo resolverla antes. */
function cambiarSolicitud(id: string, desde: SolicitudGuardada['estado'], cambio: Pick<SolicitudGuardada, 'estado' | 'motivo'>) {
  if (muestra.solicitudes.find((s) => s.id === id)?.estado !== desde) throw new Error('Ya se había resuelto')
  return muestra.solicitudes.map((s) => (s.id === id ? { ...s, ...cambio } : s))
}

/** Aprueba y aplica. `equipo` son los datos ya corregidos, cuando pidieron una corrección. */
export async function aprobar(id: string, equipo?: EquipoGuardado): Promise<void> {
  const s = muestra.solicitudes.find((x) => x.id === id)
  if (s?.estado !== 'pendiente') throw new Error('Ya se había resuelto')
  const existe = muestra.equipos.some((e) => e.numero === s.datos.numero)
  if (existe === (s.tipo === 'publicar')) throw new Error(existe ? 'Ya está en el directorio' : 'No está en el directorio')
  let { equipos, consejos } = muestra
  if (s.tipo === 'publicar') equipos = [...equipos, s.datos]
  if (s.tipo === 'corregir') {
    if (equipo?.numero !== s.datos.numero) throw new Error('Falta la corrección')
    equipos = equipos.map((e) => (e.numero === equipo.numero ? equipo : e))
  }
  if (s.tipo === 'baja') {
    equipos = equipos.filter((e) => e.numero !== s.datos.numero)
    consejos = consejos.filter((c) => c.numero !== s.datos.numero)
  }
  if (s.tipo === 'consejo') consejos = [...consejos, { id: s.id, numero: s.datos.numero, tema: s.datos.tema, titulo: s.datos.titulo, texto: s.datos.texto }]
  muestra = { equipos, consejos, solicitudes: cambiarSolicitud(id, 'pendiente', { estado: 'aprobada', motivo: null }) }
}
export async function rechazar(id: string, motivo: string): Promise<void> {
  if (!motivo.trim()) throw new Error('Falta el motivo')
  muestra = { ...muestra, solicitudes: cambiarSolicitud(id, 'pendiente', { estado: 'rechazada', motivo }) }
}
/** Una rechazada se puede volver a revisar. */
export async function reabrir(id: string): Promise<void> {
  muestra = { ...muestra, solicitudes: cambiarSolicitud(id, 'rechazada', { estado: 'pendiente', motivo: null }) }
}

/** `undefined` mientras carga y `null` si no se pudo traer. */
function usarLectura<T>(leer: () => Promise<T>): T | null | undefined {
  const [d, setD] = useState<T | null>()
  useEffect(() => {
    let vigente = true
    leer().then((x) => vigente && setD(x), () => vigente && setD(null))
    return () => { vigente = false }
  }, [leer])
  return d
}
export const usarDirectorio = () => usarLectura(leerDirectorio)
export const usarPanel = () => usarLectura(leerPanel)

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
