import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { Camino } from '../componentes/Camino'
import { Opciones } from '../componentes/Opciones'
import { Logo, Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { leerCatalogo, leerPaises } from '../datos/catalogo'
import { equiposDelEvento, traerLista } from '../datos/equipos'
import type { Ajustes } from '../datos/tipos'

export function Equipos({ ajustes }: { ajustes: Ajustes }) {
  const [soloPendientes, setSoloPendientes] = useState(false)
  const [aviso, setAviso] = useState('')
  const [trayendo, setTrayendo] = useState(false)
  const datos = useLiveQuery(async () => ({
    evento: await bd.eventos.get(ajustes.evento_id),
    lista: await equiposDelEvento(bd, ajustes),
  }), [ajustes])
  if (!datos?.evento) return null
  const { evento, lista } = datos
  const conFicha = lista.filter((e) => e.conFicha).length
  const visibles = soloPendientes ? lista.filter((e) => !e.conFicha) : lista

  // Los del país de casa llegan con logo; los demás se consultan uno por uno.
  async function todos() {
    const [catalogo, paises] = await Promise.all([leerCatalogo(ajustes.pais), leerPaises()])
    const pais = paises.paises.find((p) => p.id === ajustes.pais)?.nombre
    return catalogo.equipos.map((e) => ({ ...e, pais }))
  }
  async function traer() {
    setTrayendo(true)
    setAviso('')
    try {
      const r = await traerLista(bd, ajustes, evento!.codigo_first!, await todos())
      setAviso(r ? `La lista tiene ${r.total} equipos. Se agregaron ${r.nuevos}.`
        : 'Todavía no está publicada la lista de este evento. Mientras, agrégalos por número.')
    } catch {
      setAviso('No se pudo traer la lista. Revisa tu internet o agrégalos por número.')
    }
    setTrayendo(false)
  }

  return (
    <div className="contenido pt-6">
      <p className="text-lg text-suave">{evento.nombre}</p>
      <h1 className="text-4xl">
        {lista.length === 0 ? 'Equipos' : `${lista.length} ${lista.length === 1 ? 'equipo' : 'equipos'}`}
      </h1>
      {lista.length > 0 && (
        <div className="mt-5">
          <Camino piedras={[...lista].sort((a, b) => Number(b.conFicha) - Number(a.conFicha)).map((e) => (e.conFicha ? 'llena' : 'vacia'))}
            descripcion={`${conFicha} de ${lista.length} equipos con ficha`} />
          <p className="text-lg">{conFicha} con ficha · {lista.length - conFicha} {lista.length - conFicha === 1 ? 'pendiente' : 'pendientes'}</p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/equipos/agregar" className="boton boton-principal flex-1">Agregar equipos</Link>
        {evento.codigo_first && (
          <button className="boton flex-1 bg-superficie" onClick={() => void traer()} disabled={trayendo}>
            {trayendo ? 'Buscando…' : 'Traer lista del evento'}
          </button>
        )}
      </div>
      <p role="status" className="mt-3 text-lg empty:hidden">{aviso}</p>

      {lista.length > 0 && (
        <>
          <div className="mt-8 max-w-md">
            <Opciones etiqueta="Filtro" valor={soloPendientes} alCambiar={setSoloPendientes}
              opciones={[{ valor: false, texto: 'Todos' }, { valor: true, texto: 'Pendientes' }]} />
          </div>
          <ul className="mt-4 grid gap-x-8 md:grid-cols-2">
            {visibles.map((e) => (
              <li key={e.id} className="border-b-2 border-borde">
                <Link to={`/equipos/${e.numero}`} className="flex min-h-20 items-center gap-3 py-2">
                  <Placa numero={e.numero} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-tight font-semibold break-words">{e.nombre}</span>
                    <span className="block text-base text-suave">{[e.ciudad, e.conFicha ? 'Con ficha' : 'Sin ficha'].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Logo blob={e.logo_blob} ruta={e.logo_ruta} nombre={e.nombre} />
                </Link>
              </li>
            ))}
          </ul>
          {visibles.length === 0 && <p className="mt-4 text-lg">Ya no hay pendientes: todos tienen ficha.</p>}
        </>
      )}
    </div>
  )
}
