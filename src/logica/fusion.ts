import type { Rastro } from '../datos/tipos'
import { contestado } from './ficha'

export interface Version extends Rastro { valores: Record<string, unknown> }
export interface Diferencia { campo: string; queda: unknown; otra: unknown }

const clave = (v: unknown) => JSON.stringify(v)

/**
 * Junta dos versiones del mismo registro, campo por campo.
 * Un vacío nunca borra un dato. Si chocan gana el más reciente y el otro queda en el historial.
 * El resultado no depende del orden en que lleguen los archivos, y repetir uno no cambia nada.
 */
export function fusionar(local: Version, remoto: Version): { version: Version; cambio: boolean; diferencias: Diferencia[] } {
  const valores = { ...local.valores }
  const horas = { ...local.horas }
  const diferencias: Diferencia[] = []
  // Del historial se guarda una vez cada valor distinto, con su hora más nueva.
  const viejos = new Map<string, Rastro['historial'][number]>()
  const recordar = (h: Rastro['historial'][number]) => {
    const k = `${h.campo}|${clave(h.valor)}`
    const previo = viejos.get(k)
    if (!previo || h.hora > previo.hora) viejos.set(k, h)
  }
  local.historial.forEach(recordar)
  remoto.historial.forEach(recordar)

  let cambio = false
  for (const [campo, nuevo] of Object.entries(remoto.valores)) {
    if (!contestado(nuevo)) continue
    const actual = valores[campo]
    const [hActual, hNuevo] = [horas[campo] ?? '', remoto.horas[campo] ?? '']
    const tomar = () => {
      valores[campo] = nuevo
      if (hNuevo) horas[campo] = hNuevo
      cambio = true
    }
    if (!contestado(actual)) tomar()
    else if (clave(actual) === clave(nuevo)) {
      if (hNuevo > hActual) horas[campo] = hNuevo
    } else {
      // Con la misma hora decide el valor, para que el resultado sea igual en todos los dispositivos.
      const gana = hNuevo > hActual || (hNuevo === hActual && clave(nuevo) > clave(actual))
      const [quien, valor, hora] = gana ? [local, actual, hActual] : [remoto, nuevo, hNuevo]
      const k = `${campo}|${clave(valor)}`
      // Cambiar una respuesta propia es una corrección; solo es diferencia si viene de otro dispositivo.
      if (!viejos.has(k) && local.dispositivo !== remoto.dispositivo) {
        diferencias.push({ campo, queda: gana ? nuevo : actual, otra: valor })
      }
      recordar({ campo, valor, hora, autor: quien.autor, dispositivo: quien.dispositivo })
      if (gana) tomar()
    }
  }
  const historial = [...viejos.values()]
    .filter((h) => clave(valores[h.campo]) !== clave(h.valor))
    .sort((a, b) => `${a.campo}${a.hora}${clave(a.valor)}`.localeCompare(`${b.campo}${b.hora}${clave(b.valor)}`))
  const ultimo = `${remoto.actualizado_at}${remoto.dispositivo}` > `${local.actualizado_at}${local.dispositivo}` ? remoto : local
  return {
    version: { valores, horas, historial, autor: ultimo.autor, dispositivo: ultimo.dispositivo, actualizado_at: ultimo.actualizado_at },
    cambio, diferencias,
  }
}
