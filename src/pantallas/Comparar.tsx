import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Avisos } from '../componentes/DichoVisto'
import { Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { leerRobots, type Robot } from '../datos/comparar'
import type { Ajustes } from '../datos/tipos'
import { campos } from '../juego/biobuzz'
import { columnas, columnasEstrellas, ordenar } from '../logica/columnas'

const filtros = [
  ['elementos', 'Qué agarran'], ['flower', 'FLOWER'], ['tiene_auto', 'Autónomo'], ['auto_adaptar', 'Adaptar su autónomo'], ['chasis_tipo', 'Chasis'],
] as const
const conOrden = [...columnas, ...columnasEstrellas].filter((c) => c.valor)

/** Tabla de los robots del evento. La columna por la que se ordena sale primero. */
export function Comparar({ ajustes }: { ajustes: Ajustes }) {
  const [orden, setOrden] = useState('ciclos')
  const [elegidos, setElegidos] = useState<Record<string, string>>({})
  const datos = useLiveQuery(() => leerRobots(bd, ajustes), [ajustes])
  if (!datos) return null
  const activos = Object.entries(elegidos).filter(([, v]) => v)
  const columna = conOrden.find((c) => c.id === orden)
  const lista = ordenar(datos.lista.filter((r) => activos.every(([c, v]) => r.datos[c] === v)), columna)
  const todas = [...(columna ? [columna] : []), ...[...columnas, ...columnasEstrellas].filter((c) => c !== columna)]

  return (
    <div className="contenido pt-6">
      <p className="text-lg text-suave">{datos.evento.nombre}</p>
      <h1 className="text-4xl">Comparar</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/comparar/lado" className="boton flex-1 bg-superficie whitespace-nowrap">Ver lado a lado</Link>
        <Link to="/alianzas" className="boton flex-1 bg-superficie whitespace-nowrap">Lista de alianzas</Link>
      </div>
      {datos.lista.length === 0 ? <p className="mt-6 text-lg">Agrega a los equipos del evento para compararlos.</p> : (
        <>
          <label className="mt-6 block max-w-md text-lg font-semibold">Ordenar por
            <select className="entrada mt-1" value={orden} onChange={(e) => setOrden(e.target.value)}>
              <optgroup label="Lo que vimos">{columnas.filter((c) => c.valor).map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}</optgroup>
              <optgroup label="Mis estrellas">{columnasEstrellas.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}</optgroup>
              <option value="numero">Número de equipo</option>
            </select>
          </label>
          <details className="mt-2">
            <summary className="flex min-h-14 cursor-pointer items-center text-lg font-semibold underline">Filtros{activos.length > 0 && ` (${activos.length})`}</summary>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtros.map(([id, titulo]) => (
                <label key={id} className="min-w-0 text-lg font-semibold">{titulo}
                  <select className="entrada mt-1" value={elegidos[id] ?? ''} onChange={(e) => setElegidos({ ...elegidos, [id]: e.target.value })}>
                    <option value="">Todos</option>
                    {campos.find((c) => c.id === id)!.opciones!.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
              ))}
              {activos.length > 0 && <button className="boton self-end bg-superficie" onClick={() => setElegidos({})}>Quitar filtros</button>}
            </div>
          </details>
          <p role="status" className="mt-3 mb-2 text-lg">
            {lista.length === datos.lista.length ? `${lista.length} equipos.` : `${lista.length} de ${datos.lista.length} equipos.`} Desliza la tabla para ver más.
          </p>
          <Tabla etiqueta="Equipos del evento" encabezado="Equipo" columnas={todas.map((c) => c.titulo)}
            filas={lista.map((r) => ({ id: r.id, titulo: <Enlace robot={r} />, celdas: todas.map((c) => c.texto(r)) }))} destacada={columna ? 0 : undefined} />
          <p className="mt-3 text-base text-suave">"Solo dicho" es lo que dijo el equipo y nadie ha visto. "Falta ver" no quiere decir que no puedan.</p>
        </>
      )}
    </div>
  )
}

function Enlace({ robot }: { robot: Pick<Robot, 'numero' | 'nombre'> }) {
  return (
    <Link to={`/equipos/${robot.numero}`} className="block min-h-14">
      <span className="font-titulo text-xl font-semibold tabular-nums underline">{robot.numero}</span>
      <span className="line-clamp-2 text-base leading-tight font-normal">{robot.nombre}</span>
    </Link>
  )
}

/** La tabla se desliza sola; la primera columna se queda fija y la página no se sale de la pantalla. */
function Tabla({ etiqueta, encabezado, columnas, filas, destacada }: {
  etiqueta: string; encabezado: string; columnas: React.ReactNode[]; filas: { id: string; titulo: React.ReactNode; celdas: React.ReactNode[] }[]; destacada?: number
}) {
  const fija = 'sticky left-0 z-10 w-32 min-w-32 max-w-32 bg-fondo pr-2 text-left sm:w-44 sm:min-w-44 sm:max-w-44'
  return (
    <div role="region" aria-label={etiqueta} tabIndex={0} className="isolate overflow-x-auto border-y-2 border-borde">
      <table className="border-collapse text-left">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className={`${fija} py-2 text-base`}>{encabezado}</th>
            {columnas.map((c, i) => <th key={i} scope="col" className="min-w-36 px-3 py-2 text-base leading-tight">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id} className="border-t-2 border-borde align-top">
              <th scope="row" className={`${fija} py-2`}>{f.titulo}</th>
              {f.celdas.map((c, i) => <td key={i} className={`px-3 py-2 text-lg leading-snug ${i === destacada ? 'font-semibold' : ''}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Hasta 3 equipos junto a nuestro robot. */
export function LadoALado({ ajustes }: { ajustes: Ajustes }) {
  const [busqueda, setBusqueda] = useSearchParams()
  const datos = useLiveQuery(() => leerRobots(bd, ajustes), [ajustes])
  if (!datos) return null
  const numeros = [0, 1, 2].map((i) => Number((busqueda.get('con') ?? '').split(',')[i]) || 0)
  const elegidos = numeros.map((n) => datos.lista.find((r) => r.numero === n)).filter((r) => r !== undefined)
  const todos: Robot[] = [datos.propio, ...elegidos]
  const cambiar = (i: number, n: string) => setBusqueda({ con: numeros.map((x, j) => (j === i ? n : x || '')).join(',') }, { replace: true })

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Lado a lado</h1>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <label key={i} className="min-w-0 text-lg font-semibold">Equipo {i + 1}
            <select className="entrada mt-1" value={elegidos.some((r) => r.numero === numeros[i]) ? numeros[i] : ''} onChange={(e) => cambiar(i, e.target.value)}>
              <option value="">Ninguno</option>
              {datos.lista.filter((r) => r.numero === numeros[i] || !numeros.includes(r.numero)).map((r) => <option key={r.id} value={r.numero}>{r.numero} · {r.nombre}</option>)}
            </select>
          </label>
        ))}
      </div>
      {elegidos.length > 0 && (
        <>
          <div className="mt-6">
            <Tabla etiqueta="Comparación lado a lado" encabezado="Dato"
              columnas={todos.map((r, i) => (i === 0 ? <>Nuestro robot<br />{r.numero}</> : <Enlace key={r.id} robot={r} />))}
              filas={[...columnas, ...columnasEstrellas].map((c) => ({
                id: c.id, titulo: <span className="text-base font-normal">{c.titulo}</span>,
                celdas: todos.map((r, i) => (i === 0 && (columnasEstrellas.includes(c) || c.id === 'diferencias') ? '' : c.texto(r))),
              }))} />
          </div>
          <h2 className="mt-9 text-2xl">Con nuestro robot</h2>
          <div className="mt-3 grid gap-6 md:grid-cols-3">
            {elegidos.map((r) => (
              <section key={r.id} aria-label={`Avisos de ${r.numero}`}>
                <Placa numero={r.numero} />
                <div className="mt-2"><Avisos avisos={r.avisos} conFicha={Object.keys(datos.propio.datos).length > 0} propio={datos.propio.numero} /></div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
