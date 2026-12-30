import Dexie, { type Table } from 'dexie'
import type {
  Ajustes, Borrado, Contacto, Equipo, Espacio, Evento, EventoEquipo,
  FichaGuardada, Medio, Observacion, Partido, Puntaje, Valoracion,
} from './tipos'

export class BaseSacbe extends Dexie {
  ajustes!: Table<Ajustes, string>
  borrados!: Table<Borrado, [string, string]>
  espacios!: Table<Espacio, string>
  equipos!: Table<Equipo, string>
  contactos!: Table<Contacto, string>
  eventos!: Table<Evento, string>
  evento_equipos!: Table<EventoEquipo, [string, string]>
  fichas!: Table<FichaGuardada, string>
  puntajes!: Table<Puntaje, string>
  partidos!: Table<Partido, string>
  observaciones!: Table<Observacion, string>
  medios!: Table<Medio, string>
  valoraciones!: Table<Valoracion, [string, string, string]>

  constructor(nombre = 'sacbe') {
    super(nombre)
    // Si cambian las tablas, se agrega version(2); nunca se edita esta.
    this.version(1).stores({
      ajustes: 'id',
      borrados: '[tabla+id]',
      espacios: 'id, &numero',
      equipos: 'id, &numero',
      contactos: 'id, equipo_id, &[equipo_id+tipo+valor]',
      eventos: 'id, espacio_id',
      evento_equipos: '[evento_id+equipo_id], evento_id, equipo_id',
      fichas: 'id, equipo_id, &[espacio_id+evento_id+equipo_id]',
      puntajes: 'id, equipo_id, evento_id',
      partidos: 'id, evento_id, &[espacio_id+evento_id+tipo+numero]',
      observaciones: 'id, partido_id, equipo_id, &[partido_id+equipo_id+dispositivo]',
      medios: 'id, equipo_id, partido_id',
      valoraciones: '[espacio_id+evento_id+equipo_id], evento_id',
    })
  }
}

export const bd = new BaseSacbe()
