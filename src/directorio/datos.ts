// De dónde sale el directorio: de la nube si hay una dirección configurada, o de la muestra.
// Aquí no se lee nada del scouting: esta parte es pública.
import { useEffect, useState } from 'react'
import { simple } from '../datos/catalogo'
import type { Directorio, EquipoGuardado, EquipoPublico, Formularios, SolicitudGuardada } from './esquema'

export interface Panel { equipos: EquipoGuardado[]; solicitudes: SolicitudGuardada[] }
/** Cómo va la cuenta con la que se entra a Scouting. */
export type Cuenta = { estado: 'lista'; numero: number; nombre: string; rol: 'coach' | 'scout' } | { estado: 'pendiente' | 'rechazada' | 'pausa' | 'sin_equipo' }
interface Fuente {
  leerDirectorio: () => Promise<Directorio>
  enviar: <F extends keyof Formularios>(formulario: F, valores: Formularios[F]) => Promise<void>
  /** null si nadie ha entrado en este dispositivo. */
  miCuenta: () => Promise<Cuenta | null>
  entrarCuenta: (correo: string, clave: string) => Promise<'ok' | 'mal'>
  salirCuenta: () => Promise<void>
  // Solo administradores. La base revisa los permisos; la pantalla solo los muestra.
  esAdmin: () => Promise<boolean>
  entrar: (correo: string, clave: string) => Promise<'ok' | 'mal' | 'no_admin'>
  salir: () => Promise<void>
  leerPanel: () => Promise<Panel>
  leerLogo: (id: string) => Promise<{ logo: string | null }>
  /** Puede regresar un aviso si se aprobó pero algo quedó pendiente. */
  aprobar: (id: string, equipo?: EquipoGuardado) => Promise<string | void>
  rechazar: (id: string, motivo: string) => Promise<void>
  reabrir: (id: string) => Promise<void>
}

export const conNube = !!import.meta.env.VITE_SUPABASE_URL
const fuente = (): Promise<Fuente> => (conNube ? import('./nube') : import('./muestra'))
const leerDirectorio = async () => (await fuente()).leerDirectorio()
const leerPanel = async () => (await fuente()).leerPanel()
export const enviarSolicitud: Fuente['enviar'] = async (...a) => (await fuente()).enviar(...a)
export const miCuenta: Fuente['miCuenta'] = async () => (await fuente()).miCuenta()
export const entrarCuenta: Fuente['entrarCuenta'] = async (...a) => (await fuente()).entrarCuenta(...a)
export const salirCuenta: Fuente['salirCuenta'] = async () => (await fuente()).salirCuenta()
export const esAdmin: Fuente['esAdmin'] = async () => (await fuente()).esAdmin()
export const entrar: Fuente['entrar'] = async (...a) => (await fuente()).entrar(...a)
export const salir: Fuente['salir'] = async () => (await fuente()).salir()
export const leerLogo: Fuente['leerLogo'] = async (id) => (await fuente()).leerLogo(id)
export const aprobar: Fuente['aprobar'] = async (...a) => (await fuente()).aprobar(...a)
export const rechazar: Fuente['rechazar'] = async (...a) => (await fuente()).rechazar(...a)
export const reabrir: Fuente['reabrir'] = async (id) => (await fuente()).reabrir(id)

/** Un error que ya dice qué pasó y qué hacer. */
export class ErrorClaro extends Error {}

/** `undefined` mientras carga y `null` si no se pudo traer. */
export function usarLectura<T>(leer: () => Promise<T>): T | null | undefined {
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
