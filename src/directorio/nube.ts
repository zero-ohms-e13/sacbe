// El directorio en Supabase. Los permisos los pone la base (supabase/migrations), no este archivo.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ErrorClaro, type Cuenta, type Panel } from './datos'
import { listaCanales, type Canal, type Consejo, type Directorio, type EquipoGuardado, type Formularios, type SolicitudGuardada } from './esquema'

const URL_BASE = import.meta.env.VITE_SUPABASE_URL as string
const LLAVE = import.meta.env.VITE_SUPABASE_LLAVE as string // la publicable; la secreta nunca llega al navegador

// Dos conexiones: así la parte pública se ve igual aunque haya entrado un administrador, que alcanza más datos.
const publico = createClient(URL_BASE, LLAVE, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'sacbe-publico' } })
// La sesión se olvida al cerrar la pestaña.
const admin = createClient(URL_BASE, LLAVE, { auth: { storage: sessionStorage, storageKey: 'sacbe-admin', detectSessionInUrl: false } })
// La de Scouting se queda en el dispositivo, para no escribir la contraseña cada vez.
const cuenta = createClient(URL_BASE, LLAVE, { auth: { storage: localStorage, storageKey: 'sacbe-cuenta', detectSessionInUrl: false } })

/** Supabase regresa los errores en vez de lanzarlos. */
function bien<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error || data === null) throw error ?? new Error('Sin datos')
  return data as NonNullable<T>
}

const POR_PAGINA = 1000
/** Supabase corta las listas en 1000 renglones sin avisar: se piden por partes. */
async function todas<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const filas: T[] = []
  for (;;) {
    const parte = bien(await pedir(filas.length, filas.length + POR_PAGINA - 1)) as T[]
    filas.push(...parte)
    if (parte.length < POR_PAGINA) return filas
  }
}

type Fila = Omit<EquipoGuardado, 'contactos' | 'logo'> & {
  logo_ruta: string | null
  directorio_contactos: EquipoGuardado['contactos']
  consejos: (Omit<Consejo, 'numero'> & { creado_at: string })[]
}
const COLUMNAS = 'numero,nombre,escuela,ciudad,estado,pais,anio_rookie,descripcion,acepta_mentoria,logo_ruta,directorio_contactos(tipo,valor,publico)'
const leerEquipos = (con: SupabaseClient, columnas: string) =>
  todas<Fila>((a, b) => con.from('directorio').select(columnas).order('numero').range(a, b))

const equipoDe = ({ logo_ruta, directorio_contactos, consejos: _, ...e }: Fila): EquipoGuardado => ({
  ...e,
  logo: logo_ruta && publico.storage.from('logos').getPublicUrl(logo_ruta).data.publicUrl,
  contactos: listaCanales.flatMap((tipo: Canal) => directorio_contactos.filter((c) => c.tipo === tipo)),
})

export async function leerDirectorio(): Promise<Directorio> {
  const filas = await leerEquipos(publico, `${COLUMNAS},consejos(id,tema,titulo,texto,creado_at)`)
  return {
    equipos: filas.map(equipoDe).map((e) => ({ ...e, contactos: e.contactos.map(({ tipo, valor }) => ({ tipo, valor })) })),
    consejos: filas.flatMap((f) => f.consejos.map((c) => ({ ...c, numero: f.numero })))
      .sort((a, b) => a.creado_at.localeCompare(b.creado_at)).map(({ creado_at: _, ...c }) => c),
  }
}

/** Entra por la Edge Function, que revisa otra vez los datos. */
export async function enviar<F extends keyof Formularios>(formulario: F, valores: Formularios[F]): Promise<void> {
  const r = await fetch(`${URL_BASE}/functions/v1/solicitud`, {
    method: 'POST', headers: { apikey: LLAVE, 'content-type': 'application/json' }, body: JSON.stringify({ formulario, valores }),
  })
  if (r.status === 429) throw new ErrorClaro('Llegaron muchas solicitudes seguidas. Espera una hora y vuelve a intentar; lo que escribiste sigue aquí.')
  if (r.status === 409) throw new ErrorClaro('Ese correo ya tiene cuenta. Regresa e inicia sesión.')
  if (!r.ok) throw new Error(`Respondió ${r.status}`)
}

// ---------- Cuentas de Scouting ----------
export async function miCuenta(): Promise<Cuenta | null> {
  const { data } = await cuenta.auth.getSession()
  return data.session && bien(await cuenta.rpc('mi_cuenta')) as Cuenta
}
async function conClave(con: SupabaseClient, email: string, password: string): Promise<'ok' | 'mal'> {
  const { error } = await con.auth.signInWithPassword({ email, password })
  if (error && error.code !== 'invalid_credentials') throw error
  return error ? 'mal' : 'ok'
}
export const entrarCuenta = (correo: string, clave: string) => conClave(cuenta, correo, clave)
export async function salirCuenta(): Promise<void> {
  await cuenta.auth.signOut({ scope: 'local' })
}

// ---------- Solo administradores ----------
export async function esAdmin(): Promise<boolean> {
  const { data } = await admin.auth.getSession()
  if (!data.session) return false
  return bien(await admin.from('admins').select('usuario_id')).length > 0
}
export async function entrar(email: string, password: string): Promise<'ok' | 'mal' | 'no_admin'> {
  if (await conClave(admin, email, password) === 'mal') return 'mal'
  if (await esAdmin()) return 'ok'
  await salir()
  return 'no_admin'
}
export async function salir(): Promise<void> {
  await admin.auth.signOut({ scope: 'local' })
}

export async function leerPanel(): Promise<Panel> {
  const [equipos, solicitudes] = await Promise.all([
    leerEquipos(admin, COLUMNAS),
    todas<SolicitudGuardada>((a, b) => admin.from('solicitudes').select('id,tipo,datos,estado,motivo,creado_at').order('creado_at').order('id').range(a, b)),
  ])
  return { equipos: equipos.map(equipoDe), solicitudes }
}
export const leerLogo = async (id: string) => bien(await admin.from('solicitudes').select('logo').eq('id', id).single()) as { logo: string | null }

const logos = () => admin.storage.from('logos')
/** El bucket es público: los logos que ya no se usan se borran, no solo se desconectan. */
async function limpiarLogos(carpeta: string, menos?: string) {
  const sobran = bien(await logos().list(carpeta)).map((f) => `${carpeta}/${f.name}`).filter((r) => r !== menos)
  if (sobran.length) bien(await logos().remove(sobran))
}
async function ponerLogo(carpeta: string, logo: string | null) {
  let ruta: string | null = null
  if (logo) {
    ruta = `${carpeta}/${crypto.randomUUID()}.png`
    bien(await logos().upload(ruta, await (await fetch(logo)).blob(), { contentType: 'image/png' }))
  }
  bien(await admin.from('directorio').update({ logo_ruta: ruta }).eq('id', carpeta).select('id').single())
  await limpiarLogos(carpeta, ruta ?? undefined)
}

export async function aprobar(id: string, equipo?: EquipoGuardado): Promise<string | void> {
  const s = bien(await admin.from('solicitudes').select('tipo,datos,logo').eq('id', id).single()) as { tipo: string; datos: { numero: number }; logo: string | null }
  if (s.tipo === 'baja') {
    // Primero el logo: si esto falla, la baja sigue pendiente y se repite.
    const { data } = await admin.from('directorio').select('id').eq('numero', s.datos.numero).maybeSingle()
    if (data) await limpiarLogos(data.id as string)
  }
  const r = await admin.rpc('aprobar_solicitud', { p_id: id, p_equipo: equipo ? { ...equipo, logo: undefined } : null })
  if (s.tipo === 'scouting' && r.error?.code === '23505') throw new ErrorClaro(`El ${s.datos.numero} ya tiene una cuenta de Scouting. Revisa con el equipo quién la pidió.`)
  const carpeta = bien(r) as string
  const logo = s.tipo === 'publicar' ? s.logo : equipo?.logo ?? null
  const cambia = s.tipo === 'publicar' ? !!logo : s.tipo === 'corregir' && !logo?.startsWith('https://')
  if (!cambia) return
  try {
    await ponerLogo(carpeta, logo)
  } catch {
    return 'El logo no se pudo cambiar. Pídele al equipo que mande una corrección y vuelve a ponerlo.'
  }
}

/** Solo cambia si sigue en `desde`: otra persona pudo resolverla antes. */
async function cambiar(id: string, desde: SolicitudGuardada['estado'], cambio: Pick<SolicitudGuardada, 'estado' | 'motivo'>) {
  bien(await admin.from('solicitudes').update(cambio).eq('id', id).eq('estado', desde).select('id').single())
}
export const rechazar = (id: string, motivo: string) => cambiar(id, 'pendiente', { estado: 'rechazada', motivo })
export const reabrir = (id: string) => cambiar(id, 'rechazada', { estado: 'pendiente', motivo: null })
