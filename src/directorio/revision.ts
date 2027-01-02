// Lo que la app puede comprobar sola antes de que decida una persona.
import { simple, type EquipoCatalogo } from '../datos/catalogo'
import type { EquipoGuardado, SolicitudGuardada } from './esquema'

export interface Aviso { tipo: 'bien' | 'cuidado' | 'alto'; texto: string }

export const titulos = { publicar: 'Registrar equipo', corregir: 'Corregir datos', baja: 'Quitar del directorio', consejo: 'Publicar consejo', scouting: 'Cuenta de Scouting' } as const

const correoDe = (e: EquipoGuardado) => e.contactos.find((c) => c.tipo === 'correo')?.valor

/** El correo con el que hay que confirmar: el ya registrado, no el que escribió quien manda la solicitud. */
export function correoParaConfirmar(s: SolicitudGuardada, equipos: EquipoGuardado[]): string | undefined {
  if (s.tipo === 'publicar') return correoDe(s.datos)
  const e = equipos.find((x) => x.numero === s.datos.numero)
  return (e && correoDe(e)) ?? (s.tipo === 'scouting' ? s.datos.correo : undefined)
}

const comparaCorreo = (actual: EquipoGuardado, correo: string): Aviso => simple(correoDe(actual) ?? '') === simple(correo)
  ? { tipo: 'bien', texto: 'Escribieron el mismo correo con el que se registró el equipo.' }
  : { tipo: 'cuidado', texto: `Escribieron otro correo: ${correo}. Confirma solo con el registrado.` }

/** `catalogo`: undefined si no se pudo consultar; null si ahí no aparece ese número. */
export function revisar(s: SolicitudGuardada, equipos: EquipoGuardado[], solicitudes: SolicitudGuardada[], catalogo: Pick<EquipoCatalogo, 'nombre'> | null | undefined): Aviso[] {
  const avisos: Aviso[] = []
  const { numero } = s.datos
  const actual = equipos.find((e) => e.numero === numero)
  if (s.tipo === 'publicar' || s.tipo === 'scouting') {
    if (actual && s.tipo === 'publicar') avisos.push({ tipo: 'alto', texto: `El ${numero} ya está en el directorio como ${actual.nombre}. Si es el mismo equipo, pídeles que manden una corrección.` })
    if (catalogo === undefined) avisos.push({ tipo: 'cuidado', texto: 'No se pudo comparar con los datos públicos de FTC.' })
    else if (catalogo === null) avisos.push({ tipo: 'cuidado', texto: 'Ese número no aparece en los datos públicos de FTC de su país. Puede ser un equipo nuevo o un error.' })
    else if (simple(catalogo.nombre.trim()) !== simple(s.datos.nombre)) avisos.push({ tipo: 'cuidado', texto: `En los datos públicos de FTC, el ${numero} se llama ${catalogo.nombre}.` })
    else avisos.push({ tipo: 'bien', texto: 'El número y el nombre coinciden con los datos públicos de FTC.' })
    if (actual && s.tipo === 'scouting') avisos.push(comparaCorreo(actual, s.datos.correo))
  } else if (!actual) {
    avisos.push({ tipo: 'alto', texto: `El ${numero} no está en el directorio.` })
  } else {
    avisos.push(comparaCorreo(actual, s.datos.correo))
  }
  const otras = solicitudes.filter((x) => x.id !== s.id && x.estado === 'pendiente' && x.datos.numero === numero).length
  if (otras > 0) avisos.push({ tipo: 'cuidado', texto: `Hay ${otras === 1 ? 'otra solicitud pendiente' : `otras ${otras} solicitudes pendientes`} del ${numero}.` })
  return avisos
}
