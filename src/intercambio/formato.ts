// Lo que lleva un archivo .sacbe. Todo se revisa al abrirlo: puede venir de cualquier parte.
import { z } from 'zod'

const id = z.uuid()
const texto = z.string().max(20_000)
const hora = z.iso.datetime()
const valor = z.union([z.string().max(20_000), z.number(), z.boolean(), z.array(z.string().max(500)).max(100)])
const datos = z.record(z.string(), valor)
const puntos = z.number().int().min(0).nullable()
const numero = z.number().int().min(1).max(99999)
const rastro = {
  autor: z.string().max(40), dispositivo: z.string().max(60), actualizado_at: hora, horas: z.record(z.string(), hora),
  historial: z.array(z.object({
    campo: z.string(), valor, hora: z.union([hora, z.literal('')]), autor: z.string().max(40), dispositivo: z.string().max(60),
  })),
}

export const esquemaTablas = z.object({
  equipos: z.array(z.object({
    id, numero, nombre: texto, escuela: texto.nullable(), ciudad: texto.nullable(), estado: texto.nullable(), pais: texto.nullable(),
    anio_rookie: z.number().nullable(), descripcion: texto.nullable(),
    logo_ruta: z.string().regex(/^https:\/\/cdn\.ftcscout\.org\//).nullable(), ...rastro,
  })),
  eventos: z.array(z.object({
    id, espacio_id: id, nombre: texto, codigo_first: texto.nullable(), inicio: texto.nullable(), fin: texto.nullable(),
    sede: texto.nullable(), temporada: texto,
  })),
  evento_equipos: z.array(z.object({ evento_id: id, equipo_id: id })),
  partidos: z.array(z.object({
    id, espacio_id: id, evento_id: id, tipo: z.enum(['practica', 'clasificacion', 'playoff']), numero: z.number().int().min(1),
    rojo1: numero.nullable(), rojo2: numero.nullable(), azul1: numero.nullable(), azul2: numero.nullable(),
    resultado: z.record(z.string(), z.unknown()).nullable(), ...rastro,
  })),
  contactos: z.array(z.object({
    id, equipo_id: id, valor: texto, publico: z.boolean(), actualizado_at: hora,
    tipo: z.enum(['correo', 'instagram', 'facebook', 'tiktok', 'youtube', 'x', 'linkedin', 'discord', 'web', 'whatsapp', 'otro']),
  })).default([]),
  fichas: z.array(z.object({ id, espacio_id: id, evento_id: id, equipo_id: id, version_ficha: texto, datos, ...rastro })).default([]),
  puntajes: z.array(z.object({
    id, espacio_id: id, equipo_id: id, evento_id: id.nullable(),
    contexto: z.enum(['practica_solo', 'practica_con_aliado', 'partido_oficial']),
    fuente: z.enum(['lo_dijo_el_equipo', 'lo_vimos', 'oficial']),
    puntos_sin_fouls: puntos, puntos_con_fouls: puntos, puntos_auto: puntos, puntos_teleop: puntos,
    fecha: texto.nullable(), autor: texto, dispositivo: texto, actualizado_at: hora,
  })).default([]),
  observaciones: z.array(z.object({ id, espacio_id: id, partido_id: id, equipo_id: id, datos, ...rastro })).default([]),
  medios: z.array(z.object({
    id, espacio_id: id, equipo_id: id, evento_id: id.nullable(), partido_id: id.nullable(), tipo: z.enum(['foto', 'video']),
    ruta: texto.nullable(), enlace: z.string().regex(/^https:\/\//i).nullable(), nota: texto.nullable(),
    autor: texto, dispositivo: texto, creado_at: hora,
    /** Tipo del archivo que va en medios/<id>. */
    clase: z.string().regex(/^(image|video)\/[\w.+-]+$/).nullable(),
  })).default([]),
  /** Solo en el respaldo completo. */
  valoraciones: z.array(z.object({
    espacio_id: id, evento_id: id, equipo_id: id, estrellas: z.record(z.string(), z.number()), etiquetas: z.array(z.string()),
    notas: texto.nullable(), orden: z.number().nullable(), estado: z.enum(['disponible', 'elegido', 'rechazo']), actualizado_at: hora,
  })).default([]),
  borrados: z.array(z.object({ tabla: z.string(), id: z.string(), borrado_at: hora })).default([]),
})

/** para_coach: lo que capturó un scout. lista: equipos y partidos para los scouts. respaldo: todo, solo del coach. */
export type TipoArchivo = 'para_coach' | 'lista' | 'respaldo'

export const esquemaArchivo = z.object({
  formato: z.literal('sacbe'),
  version: z.literal(1),
  tipo: z.enum(['para_coach', 'lista', 'respaldo']),
  espacio: z.object({ id, nombre: texto, numero }),
  creado_at: hora,
  autor: texto,
  dispositivo: texto,
  ajustes: z.object({ evento_id: id, primera_temporada: z.boolean(), pais: z.string() }),
  tablas: esquemaTablas,
})
export type Contenido = z.infer<typeof esquemaArchivo>
