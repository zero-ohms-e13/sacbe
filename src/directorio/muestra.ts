// Directorio inventado, para revisar las pantallas sin internet. Hace lo mismo que nube.ts.
import type { Cuenta, Panel } from './datos'
import { ErrorClaro } from './datos'
import { demo } from './demo'
import { aSolicitud, type Consejo, type Directorio, type EquipoGuardado, type Formularios, type SolicitudGuardada } from './esquema'

/** La muestra vive en la memoria de la página: al recargar, empieza de nuevo. */
let muestra: { equipos: EquipoGuardado[]; consejos: Consejo[]; solicitudes: SolicitudGuardada[] } = structuredClone(demo)

export const leerDirectorio = async (): Promise<Directorio> => ({
  equipos: muestra.equipos.map((e) => ({ ...e, contactos: e.contactos.filter((c) => c.publico).map(({ tipo, valor }) => ({ tipo, valor })) })),
  consejos: muestra.consejos,
})

export async function enviar<F extends keyof Formularios>(formulario: F, valores: Formularios[F]): Promise<void> {
  const s = aSolicitud(formulario, valores)
  if (s.tipo === 'scouting') {
    if (cuentas.some((c) => c.correo === s.datos.correo)) throw new ErrorClaro('Ese correo ya tiene cuenta. Regresa e inicia sesión.')
    cuentas.push({ ...s.datos })
  }
  muestra = { ...muestra, solicitudes: [...muestra.solicitudes, { ...s, id: crypto.randomUUID(), creado_at: new Date().toISOString(), estado: 'pendiente', motivo: null }] }
}

// ---------- Cuentas de Scouting ----------
const cuentas: { correo: string; numero: number; nombre: string; lista?: boolean }[] = [{ correo: 'coach@equipo.example', numero: 90001, nombre: 'Engranes del Cenote', lista: true }]
let dentro: string | null = null
export async function miCuenta(): Promise<Cuenta | null> {
  const c = cuentas.find((x) => x.correo === dentro)
  if (!c) return null
  const pedida = muestra.solicitudes.find((s) => s.tipo === 'scouting' && s.datos.correo === c.correo)?.estado
  if (c.lista || pedida === 'aprobada') return { estado: 'lista', numero: c.numero, nombre: c.nombre, rol: 'coach' }
  return { estado: pedida === 'rechazada' ? 'rechazada' : 'pendiente' }
}
/** En la muestra sirve cualquier contraseña. */
export async function entrarCuenta(correo: string): Promise<'ok' | 'mal'> {
  if (!cuentas.some((c) => c.correo === correo)) return 'mal'
  dentro = correo
  return 'ok'
}
export async function salirCuenta(): Promise<void> { dentro = null }

// ---------- Solo administradores ----------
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
  if (s.tipo === 'scouting') {
    muestra = { ...muestra, solicitudes: cambiarSolicitud(id, 'pendiente', { estado: 'aprobada', motivo: null }) }
    return
  }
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
/** En la muestra cualquiera administra. */
export const esAdmin = async () => true
export const entrar = async () => 'ok' as const
export const salir = async () => {}
export const leerLogo = async (id: string) => {
  const s = muestra.solicitudes.find((x) => x.id === id)
  return { logo: s?.tipo === 'publicar' ? s.datos.logo : null }
}
export async function rechazar(id: string, motivo: string): Promise<void> {
  if (!motivo.trim()) throw new Error('Falta el motivo')
  muestra = { ...muestra, solicitudes: cambiarSolicitud(id, 'pendiente', { estado: 'rechazada', motivo }) }
}
/** Una rechazada se puede volver a revisar. */
export async function reabrir(id: string): Promise<void> {
  muestra = { ...muestra, solicitudes: cambiarSolicitud(id, 'rechazada', { estado: 'pendiente', motivo: null }) }
}
