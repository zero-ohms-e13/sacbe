// Lo que se puede publicar y lo que se puede pedir. La Edge Function usará estas mismas reglas.
import { z } from 'zod'
import { enlaceDe } from '../datos/contactos'

export const temas = {
  iniciar_temporada: 'Iniciar la temporada', portafolio: 'Portafolio', programacion: 'Programación', mecanica: 'Mecánica',
  patrocinios: 'Patrocinios', outreach: 'Actividades con la comunidad', otro: 'Otros',
} as const
export type Tema = keyof typeof temas
const listaTemas = Object.keys(temas) as [Tema, ...Tema[]]

export const canales = {
  correo: 'Correo del equipo', instagram: 'Instagram', web: 'Página web', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp del equipo',
} as const
export type Canal = keyof typeof canales
export const listaCanales = Object.keys(canales) as [Canal, ...Canal[]]
/** Estos pueden ser de una persona: solo se publican si lo piden. */
export const reservados: Canal[] = ['correo', 'whatsapp']

export interface EquipoPublico {
  numero: number
  nombre: string
  escuela: string | null
  ciudad: string | null
  estado: string | null
  pais: string
  anio_rookie: number | null
  descripcion: string | null
  logo: string | null
  acepta_mentoria: boolean
  contactos: { tipo: Canal; valor: string }[]
}
/** Con los contactos que no se publican. Solo lo ve un administrador. */
export type EquipoGuardado = Omit<EquipoPublico, 'contactos'> & { contactos: { tipo: Canal; valor: string; publico: boolean }[] }
export interface Consejo { id: string; numero: number; tema: Tema; titulo: string; texto: string }
export interface Directorio { equipos: EquipoPublico[]; consejos: Consejo[] }

/** Diez cifras o más seguidas, con o sin separadores: parece un teléfono. */
const sinTelefono = (t: string) => !/(?:\d[\s().-]*){10,}/.test(t)
const abierto = (max: number) => z.string().trim().max(max, `Usa ${max} letras o menos`).refine(sinTelefono, 'Quita el teléfono. Aquí no se publican.')
const opcional = (max: number) => abierto(max).transform((t) => t || null)
const numero = z.string().trim().regex(/^[1-9]\d{0,4}$/, 'Escribe un número del 1 al 99999').transform(Number)
const correo = z.string().trim().min(1, 'Escribe el correo del equipo').max(200, 'Ese correo es demasiado largo').refine((v) => enlaceDe({ tipo: 'correo', valor: v }) !== null, 'Ese correo no está completo')
const acepta = (mensaje: string) => z.boolean().refine((v) => v, mensaje)
const ADULTO = 'Esto lo debe enviar un adulto del equipo'

const datosEquipo = z.object({
  numero,
  nombre: abierto(200).pipe(z.string().min(1, 'Escribe el nombre del equipo')),
  pais: z.string().min(1, 'Elige el país').max(80),
  estado: opcional(80), ciudad: opcional(80), escuela: opcional(200),
  anio_rookie: z.string().trim().refine((t) => t === '' || (/^\d{4}$/.test(t) && Number(t) >= 2005 && Number(t) <= new Date().getFullYear()), 'Escribe el año con 4 números, por ejemplo 2024')
    .transform((t) => (t ? Number(t) : null)),
  descripcion: opcional(600),
  acepta_mentoria: z.boolean(),
  correo,
  redes: z.partialRecord(z.enum(listaCanales), z.string().trim().max(300)).superRefine((redes, ctx) => {
    for (const [tipo, valor] of Object.entries(redes) as [Canal, string][]) {
      if (valor && !enlaceDe({ tipo, valor })) {
        ctx.addIssue({ code: 'custom', path: [tipo], message: tipo === 'whatsapp' ? 'Escribe el número completo, con lada' : 'Revisa la cuenta o pega el enlace completo' })
      }
    }
  }),
  publicos: z.array(z.enum(listaCanales)),
  logo: z.string().max(300_000, 'Ese logo pesa demasiado').regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/).nullable(),
})
function conContactos({ correo: c, redes, publicos, ...equipo }: z.output<typeof datosEquipo>, ctx: z.RefinementCtx): EquipoGuardado {
  const contactos: EquipoGuardado['contactos'] = []
  for (const tipo of listaCanales) {
    const valor = tipo === 'correo' ? c : redes[tipo]
    if (valor) contactos.push({ tipo, valor, publico: !reservados.includes(tipo) || publicos.includes(tipo) })
  }
  if (equipo.acepta_mentoria && !contactos.some((x) => x.publico)) {
    ctx.addIssue({ code: 'custom', path: ['correo'], message: 'Para que les escriban, muestra el correo o agrega una red' })
  }
  return { ...equipo, contactos }
}
/** Lo que corrige un administrador. El logo que ya tenía es un enlace, o un SVG en la muestra. */
export const esquemaEdicion = datosEquipo.extend({ logo: z.string().max(300_000, 'Ese logo pesa demasiado').regex(/^(data:image\/|https:\/\/)/).nullable() }).transform(conContactos)
export const esquemaRegistro = datosEquipo.extend({ adulto: acepta(ADULTO), autoriza: acepta('Falta autorizar la publicación') })
  .transform(({ adulto: _, autoriza: _a, ...datos }, ctx) => conContactos(datos, ctx))
export type Registro = z.output<typeof esquemaRegistro>

export const esquemaCambio = z.object({
  numero: z.number(),
  tipo: z.enum(['corregir', 'baja'], { error: 'Elige qué necesitas' }),
  mensaje: abierto(1000),
  correo,
  adulto: acepta(ADULTO),
}).refine((c) => c.tipo === 'baja' || c.mensaje, { path: ['mensaje'], message: 'Escribe qué hay que corregir' })

export const esquemaConsejo = z.object({
  numero,
  tema: z.enum(listaTemas, { error: 'Elige un tema' }),
  titulo: abierto(120).pipe(z.string().min(1, 'Escribe un título')),
  texto: abierto(2000).pipe(z.string().min(30, 'Cuenta un poco más: al menos 30 letras')),
  correo,
  adulto: acepta(ADULTO),
})

/** La cuenta con la que un equipo entra a Scouting. */
export const esquemaCuenta = z.object({
  numero,
  nombre: abierto(200).pipe(z.string().min(1, 'Escribe el nombre del equipo')),
  pais: z.string().min(1, 'Elige el país').max(80),
  correo,
  clave: z.string().min(8, 'Usa 8 letras o números, o más').max(72, 'Usa 72 letras o menos'),
  adulto: acepta(ADULTO),
})

export type Solicitud =
  // `usuario` lo pone el servidor. La contraseña nunca llega a la solicitud.
  | { tipo: 'scouting'; datos: Omit<z.output<typeof esquemaCuenta>, 'clave'> & { usuario?: string } }
  | { tipo: 'publicar'; datos: Registro }
  | { tipo: 'corregir' | 'baja'; datos: Omit<z.output<typeof esquemaCambio>, 'tipo'> }
  | { tipo: 'consejo'; datos: z.output<typeof esquemaConsejo> }

/** Lo que se escribe en cada formulario, antes de revisarlo. */
export interface Formularios {
  registro: z.input<typeof esquemaRegistro>
  cambio: z.input<typeof esquemaCambio>
  consejo: z.input<typeof esquemaConsejo>
  cuenta: z.input<typeof esquemaCuenta>
}
/** Revisa un formulario y lo vuelve solicitud. Falla con ZodError. Lo usan la función del servidor y la muestra. */
export function aSolicitud(formulario: unknown, valores: unknown): Solicitud {
  if (formulario === 'registro') return { tipo: 'publicar', datos: esquemaRegistro.parse(valores) }
  if (formulario === 'consejo') return { tipo: 'consejo', datos: esquemaConsejo.parse(valores) }
  if (formulario === 'cuenta') {
    const { clave: _, ...datos } = esquemaCuenta.parse(valores)
    return { tipo: 'scouting', datos }
  }
  const { tipo, ...datos } = esquemaCambio.parse(valores)
  return { tipo, datos }
}

export type SolicitudGuardada = Solicitud & {
  id: string
  creado_at: string
  estado: 'pendiente' | 'aprobada' | 'rechazada'
  motivo: string | null
}

/** El primer error de cada campo. */
export const erroresDe = (e: z.ZodError): Record<string, string> =>
  Object.fromEntries(e.issues.map((i) => [String(i.path.at(-1)), i.message]).reverse())
