import type { BaseSacbe } from '../datos/bd'
import { equiposDelEvento } from '../datos/equipos'
import { leerFicha } from '../datos/fichas'
import { vistosDe } from '../datos/partidos'
import { leerPuntajes } from '../datos/puntajes'
import type { Ajustes } from '../datos/tipos'
import { campos } from '../juego/biobuzz'
import { escribirCsv } from '../logica/csv'
import { contestado, velocidadTeorica } from '../logica/ficha'
import { promedios, type Promedios } from '../logica/partidos'
import { fuentes, maximos } from '../logica/puntajes'
import { enTexto } from '../logica/texto'

const dos = (n: number | undefined) => (n === undefined ? null : Number(n.toFixed(2)))
const dePartidos: [string, (p: Promedios) => number | null][] = [
  ['Partidos vistos', (p) => p.vistos],
  ['No se presentó', (p) => p.noSePresento],
  ['Ciclos por partido, visto', (p) => dos(p.ciclos?.promedio)],
  ['Ciclos en AUTO, visto', (p) => dos(p.ciclosAuto?.promedio)],
  ['Ciclos en TeleOp, visto', (p) => dos(p.ciclosTeleop?.promedio)],
  ['Más ciclos en TeleOp, visto', (p) => dos(p.ciclosTeleop?.maximo)],
  ['Puntería vista (%)', (p) => p.punteria && Math.round((p.punteria.dentro / p.punteria.lanzadas) * 100)],
  ['Autónomos completos', (p) => p.autoCompleto?.si ?? null],
  ['Partidos con FLOWER', (p) => p.flower?.si ?? null],
  ['Partidos con PARK al final', (p) => p.parkFinal?.si ?? null],
  ['Partidos con falla', (p) => p.fallas?.si ?? null],
]

/** Un renglón por equipo del evento, con su ficha y sus máximos. Vacío quiere decir "Sin preguntar". */
export async function crearHoja(bd: BaseSacbe, ajustes: Ajustes): Promise<Blob> {
  const filas: (string | number | null)[][] = []
  for (const e of await equiposDelEvento(bd, ajustes)) {
    const datos = (await leerFicha(bd, ajustes, e))?.datos ?? {}
    const velocidad = velocidadTeorica(datos)
    const vistos = promedios((await vistosDe(bd, ajustes, e.id)).map((v) => v.observaciones[0]!))
    filas.push([
      e.numero, e.nombre, e.escuela, e.ciudad,
      ...campos.map((c) => {
        const v = datos[c.id]
        return !contestado(v) ? null : typeof v === 'number' ? v : enTexto(c, v, datos)
      }),
      velocidad && Number(velocidad.toFixed(2)),
      ...maximos(await leerPuntajes(bd, ajustes, e)).flatMap((r) => fuentes.map((f) => r.por[f.id]?.puntos ?? null)),
      ...dePartidos.map(([, valor]) => valor(vistos)),
    ])
  }
  const encabezado = [
    'numero', 'nombre', 'escuela', 'ciudad', ...campos.map((c) => (c.guardar_en ? `${c.pregunta} (${c.guardar_en})` : c.pregunta)),
    'Velocidad teórica (m/s)', ...maximos([]).flatMap((r) => fuentes.map((f) => `Máximo ${r.texto} (${f.texto})`)),
    ...dePartidos.map(([nombre]) => nombre),
  ]
  return new Blob([escribirCsv([encabezado, ...filas])], { type: 'text/csv;charset=utf-8' })
}
