import type { BaseSacbe } from '../datos/bd'
import { equiposDelEvento } from '../datos/equipos'
import { leerFicha } from '../datos/fichas'
import { leerPuntajes } from '../datos/puntajes'
import type { Ajustes } from '../datos/tipos'
import { campos } from '../juego/biobuzz'
import { escribirCsv } from '../logica/csv'
import { contestado, velocidadTeorica } from '../logica/ficha'
import { fuentes, maximos } from '../logica/puntajes'
import { enTexto } from '../logica/texto'

/** Un renglón por equipo del evento, con su ficha y sus máximos. Vacío quiere decir "Sin preguntar". */
export async function crearHoja(bd: BaseSacbe, ajustes: Ajustes): Promise<Blob> {
  const filas: (string | number | null)[][] = []
  for (const e of await equiposDelEvento(bd, ajustes)) {
    const datos = (await leerFicha(bd, ajustes, e))?.datos ?? {}
    const velocidad = velocidadTeorica(datos)
    filas.push([
      e.numero, e.nombre, e.escuela, e.ciudad,
      ...campos.map((c) => {
        const v = datos[c.id]
        return !contestado(v) ? null : typeof v === 'number' ? v : enTexto(c, v, datos)
      }),
      velocidad && Number(velocidad.toFixed(2)),
      ...maximos(await leerPuntajes(bd, ajustes, e)).flatMap((r) => fuentes.map((f) => r.por[f.id]?.puntos ?? null)),
    ])
  }
  const encabezado = [
    'numero', 'nombre', 'escuela', 'ciudad', ...campos.map((c) => (c.guardar_en ? `${c.pregunta} (${c.guardar_en})` : c.pregunta)),
    'Velocidad teórica (m/s)', ...maximos([]).flatMap((r) => fuentes.map((f) => `Máximo ${r.texto} (${f.texto})`)),
  ]
  return new Blob([escribirCsv([encabezado, ...filas])], { type: 'text/csv;charset=utf-8' })
}
