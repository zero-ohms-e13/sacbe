import { useLiveQuery } from 'dexie-react-hooks'
import { bd } from '../datos/bd'
import type { Ajustes } from '../datos/tipos'
import { cuantoFalta, rango } from '../logica/fechas'

export function Inicio({ ajustes }: { ajustes: Ajustes }) {
  const datos = useLiveQuery(async () => {
    const [espacio, eventos] = await Promise.all([
      bd.espacios.get(ajustes.espacio_id),
      bd.eventos.where('espacio_id').equals(ajustes.espacio_id).toArray(),
    ])
    return { espacio, eventos: eventos.sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? '')) }
  }, [ajustes.espacio_id])
  if (!datos?.espacio) return null
  const { espacio, eventos } = datos

  return (
    <>
      <header className="flex items-center gap-4">
        {/* Espacio para el logo del equipo: lo pone el coach en SVG. */}
        <div className="grid size-20 shrink-0 place-items-center rounded-[10px] border-2 border-dashed border-borde text-base text-suave">
          Logo
        </div>
        <div className="min-w-0">
          <p className="font-titulo text-2xl font-semibold text-acento tabular-nums">{espacio.numero}</p>
          <h1 className="text-3xl break-words">{espacio.nombre}</h1>
        </div>
      </header>

      <h2 className="mt-9 text-2xl">Eventos</h2>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {eventos.map((e) => (
          <li key={e.id} className="rounded-[10px] border-2 border-borde bg-superficie p-4">
            <h3 className="text-xl">{e.nombre}</h3>
            {e.inicio && e.fin && (
              <>
                <p className="text-lg text-suave">{rango(e.inicio, e.fin)}{e.sede && ` · ${e.sede}`}</p>
                <p className="mt-2 font-titulo text-2xl font-semibold">{cuantoFalta(e.inicio, e.fin)}</p>
              </>
            )}
            {e.id === ajustes.evento_id && <p className="mt-1 font-semibold">Estás trabajando en este evento</p>}
          </li>
        ))}
      </ul>
    </>
  )
}
