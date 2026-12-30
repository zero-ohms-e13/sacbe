// Mismos nombres que contexto/esquema.sql. Lo marcado "local" solo existe en el dispositivo.

/** Datos para fusionar campo por campo. */
export interface Rastro {
  autor: string
  dispositivo: string
  actualizado_at: string
  /** Hora de cada campo. */
  horas: Record<string, string>
  /** Valores que perdieron en una fusión. */
  historial: { campo: string; valor: unknown; hora: string; autor: string; dispositivo: string }[]
}

export type Datos = Record<string, unknown>

export interface Espacio {
  id: string
  nombre: string
  /** Local: número del equipo dueño de este scouting. */
  numero: number
}

export interface Equipo extends Rastro {
  id: string
  numero: number
  nombre: string
  escuela: string | null
  ciudad: string | null
  estado: string | null
  pais: string | null
  anio_rookie: number | null
  descripcion: string | null
  logo_ruta: string | null
  /** Local. */
  logo_blob: Blob | null
}

export interface Contacto {
  id: string
  equipo_id: string
  tipo:
    | 'correo' | 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'x'
    | 'linkedin' | 'discord' | 'web' | 'whatsapp' | 'otro'
  valor: string
  publico: boolean
  actualizado_at: string
}

export interface Evento {
  id: string
  espacio_id: string
  nombre: string
  codigo_first: string | null
  inicio: string | null
  fin: string | null
  sede: string | null
  temporada: string
}

export interface EventoEquipo {
  evento_id: string
  equipo_id: string
}

export interface FichaGuardada extends Rastro {
  id: string
  espacio_id: string
  evento_id: string
  equipo_id: string
  version_ficha: string
  datos: Datos
}

export interface Puntaje {
  id: string
  espacio_id: string
  equipo_id: string
  evento_id: string | null
  contexto: 'practica_solo' | 'practica_con_aliado' | 'partido_oficial'
  fuente: 'lo_dijo_el_equipo' | 'lo_vimos' | 'oficial'
  puntos_sin_fouls: number | null
  puntos_con_fouls: number | null
  puntos_auto: number | null
  puntos_teleop: number | null
  fecha: string | null
  autor: string
  dispositivo: string
  actualizado_at: string
}

export interface Partido extends Rastro {
  id: string
  espacio_id: string
  evento_id: string
  tipo: 'practica' | 'clasificacion' | 'playoff'
  numero: number
  rojo1: number | null
  rojo2: number | null
  azul1: number | null
  azul2: number | null
  resultado: Datos | null
}

export interface Observacion extends Rastro {
  id: string
  espacio_id: string
  partido_id: string
  equipo_id: string
  datos: Datos
}

export interface Medio {
  id: string
  espacio_id: string
  equipo_id: string
  evento_id: string | null
  partido_id: string | null
  tipo: 'foto' | 'video'
  ruta: string | null
  enlace: string | null
  nota: string | null
  autor: string
  dispositivo: string
  creado_at: string
  /** Local. */
  blob: Blob | null
}

/** SOLO coach. Nunca sale en un archivo de scout. */
export interface Valoracion {
  espacio_id: string
  evento_id: string
  equipo_id: string
  estrellas: Record<string, number>
  etiquetas: string[]
  notas: string | null
  orden: number | null
  estado: 'disponible' | 'elegido' | 'rechazo'
  actualizado_at: string
}

/** Local: evita que un registro borrado regrese al importar un archivo viejo. */
export interface Borrado {
  tabla: string
  id: string
  borrado_at: string
}

/** Local: configuración de este dispositivo. Siempre hay un solo renglón. */
export interface Ajustes {
  id: 'este'
  espacio_id: string
  evento_id: string
  dispositivo: string
  primera_temporada: boolean
  /** País donde busca primero, como `id` del catálogo. */
  pais: string
  modo: 'coach' | 'scout'
  /** Número de este scout. Nunca se guardan nombres. */
  scout: number
  /** El PIN no se guarda, solo su huella. Evita miradas; no es seguridad fuerte. */
  pin: { sal: string; huella: string } | null
  /** Cuándo se hizo el último archivo con lo capturado. */
  ultimo_archivo?: string
}
