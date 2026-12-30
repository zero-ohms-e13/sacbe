import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Opciones } from '../componentes/Opciones'
import { Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { leerRobots, type Robot } from '../datos/comparar'
import type { Ajustes, Valoracion } from '../datos/tipos'
import { ordenarLista, valorar } from '../datos/valoraciones'
import { columnas } from '../logica/columnas'

const estados: { valor: Valoracion['estado']; texto: string }[] = [
  { valor: 'disponible', texto: 'Disponible' }, { valor: 'elegido', texto: 'Elegido' }, { valor: 'rechazo', texto: 'Rechazó' },
]
const estadoDe = (r: Robot) => r.valoracion?.estado ?? 'disponible'
const datosCortos = (r: Robot) => ['ciclos', 'auto', 'fallas'].map((id) => columnas.find((c) => c.id === id)!)
  .map((c) => `${c.titulo.replace(' (menos es mejor)', '')}: ${c.texto(r)}`)

/** A quién invitaríamos, en orden. Se arrastra o se mueve con botones. */
export function Alianzas({ ajustes }: { ajustes: Ajustes }) {
  const datos = useLiveQuery(() => leerRobots(bd, ajustes), [ajustes])
  // Mientras se arrastra manda este orden; al soltar se guarda.
  const [temporal, setTemporal] = useState<string[]>()
  const [arrastra, setArrastra] = useState<string>()
  const filas = useRef(new Map<string, HTMLLIElement>())
  useEffect(() => setTemporal(undefined), [datos])
  const guardado = (datos?.lista ?? []).filter((r) => r.valoracion?.orden).sort((a, b) => a.valoracion!.orden! - b.valoracion!.orden!).map((r) => r.id)
  const orden = temporal ?? guardado
  const guardar = (ids: string[]) => { setTemporal(ids); void ordenarLista(bd, ajustes, ids) }
  function mover(id: string, a: number) {
    const sin = orden.filter((x) => x !== id)
    return [...sin.slice(0, a), id, ...sin.slice(a)]
  }
  const alArrastrar = useEffectEvent((e: PointerEvent) => {
    // Cuántas de las otras filas quedan arriba del dedo.
    const lugar = orden.filter((x) => x !== arrastra).filter((x) => { const r = filas.current.get(x)!.getBoundingClientRect(); return e.clientY > r.top + r.height / 2 }).length
    if (lugar !== orden.indexOf(arrastra!)) setTemporal(mover(arrastra!, lugar))
  })
  const alSoltar = useEffectEvent(() => { setArrastra(undefined); guardar(orden) })
  // Se escucha en toda la ventana: al cambiar de lugar, la fila pierde el dedo que la sostenía.
  useEffect(() => {
    if (!arrastra) return
    const quitar = new AbortController()
    const { signal } = quitar
    window.addEventListener('pointermove', (e) => alArrastrar(e), { signal })
    window.addEventListener('pointerup', () => alSoltar(), { signal })
    window.addEventListener('pointercancel', () => alSoltar(), { signal })
    return () => quitar.abort()
  }, [arrastra])
  if (!datos) return null

  const lista = orden.map((id) => datos.lista.find((r) => r.id === id)!)
  const fuera = datos.lista.filter((r) => !orden.includes(r.id))
  const siguiente = lista.find((r) => estadoDe(r) === 'disponible')

  return (
    <div className="contenido pt-6">
      <p className="text-lg text-suave">{datos.evento.nombre}</p>
      <h1 className="text-4xl">Lista de alianzas</h1>
      <p className="mt-2 max-w-prose text-lg">Pon arriba a quien invitarías primero. Un equipo que rechaza una invitación ya no puede ser invitado por otra alianza.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/comparar" className="boton flex-1 bg-superficie whitespace-nowrap">Comparar equipos</Link>
        <Link to="/imprimir/alianzas" className="boton flex-1 bg-superficie whitespace-nowrap">Imprimir la lista</Link>
      </div>
      {lista.length > 0 && (
        <p role="status" className="mt-6 text-xl">{siguiente ? <>Siguiente disponible: <strong>{siguiente.numero}, {siguiente.nombre}</strong></> : 'Ya no queda ninguno disponible en tu lista.'}</p>
      )}
      <ol className="mt-3">
        {lista.map((r, i) => {
          // Recién agregado puede no tener valoración todavía.
          const estado = estadoDe(r)
          const { etiquetas = [], notas } = r.valoracion ?? {}
          return (
            <li key={r.id} ref={(el) => { if (el) filas.current.set(r.id, el); else filas.current.delete(r.id) }}
              className={`border-t-2 border-borde py-4 ${arrastra === r.id ? 'bg-superficie' : ''}`}>
              <div className="flex items-center gap-3">
                <button aria-label={`Arrastrar ${r.numero}`} className="boton w-14 shrink-0 cursor-grab touch-none bg-superficie px-0 text-2xl"
                  onPointerDown={() => { setTemporal(orden); setArrastra(r.id) }}>≡</button>
                <span className="font-titulo text-3xl font-semibold tabular-nums">{i + 1}</span>
                <Link to={`/equipos/${r.numero}`} className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-3 ${estado === 'disponible' ? '' : 'opacity-60'}`}>
                  <Placa numero={r.numero} />
                  <span className={`text-lg leading-tight font-semibold break-words ${estado === 'disponible' ? '' : 'line-through'}`}>{r.nombre}</span>
                </Link>
              </div>
              <p className="mt-2 text-lg">{datosCortos(r).join(' · ')}</p>
              {etiquetas.length > 0 && <p className="text-lg font-semibold">{etiquetas.join(' · ')}</p>}
              {notas && <p className="text-lg break-words whitespace-pre-line text-suave">{notas}</p>}
              <div className="mt-3 grid gap-2 lg:grid-cols-2">
                <div>
                  <Opciones etiqueta={`Estado de ${r.numero}`} opciones={estados} valor={estado} alCambiar={(e) => void valorar(bd, ajustes, r.id, () => ({ estado: e }))} />
                </div>
                <div className="flex gap-2">
                <button className="boton flex-1 bg-superficie px-3" aria-label={`Subir ${r.numero}`} disabled={i === 0} onClick={() => guardar(mover(r.id, i - 1))}>Subir</button>
                <button className="boton flex-1 bg-superficie px-3" aria-label={`Bajar ${r.numero}`} disabled={i === lista.length - 1} onClick={() => guardar(mover(r.id, i + 1))}>Bajar</button>
                <button className="boton flex-1 bg-superficie px-3" aria-label={`Quitar ${r.numero}`} onClick={() => guardar(orden.filter((x) => x !== r.id))}>Quitar</button>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <h2 className="mt-9 text-2xl">{lista.length === 0 ? 'Elige a los primeros' : 'Fuera de la lista'}</h2>
      {fuera.length === 0 && <p className="mt-2 text-lg text-suave">{datos.lista.length === 0 ? 'Agrega a los equipos del evento.' : 'Ya están todos.'}</p>}
      <ul className="mt-2 grid gap-x-8 md:grid-cols-2">
        {fuera.map((r) => (
          <li key={r.id} className="flex items-center gap-3 border-t-2 border-borde py-2">
            <Placa numero={r.numero} />
            <span className="min-w-0 flex-1 text-lg leading-tight break-words">{r.nombre}</span>
            <button className="boton bg-superficie px-4" aria-label={`Agregar ${r.numero}`} onClick={() => guardar([...orden, r.id])}>Agregar</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
