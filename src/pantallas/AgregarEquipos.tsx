import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { buscarEquipos, leerCatalogo, type Catalogo } from '../datos/catalogo'
import { agregarAlEvento, equiposDelEvento, type EquipoNuevo } from '../datos/equipos'
import type { Ajustes } from '../datos/tipos'

const MAXIMO = 20

export function AgregarEquipos({ ajustes }: { ajustes: Ajustes }) {
  const [catalogo, setCatalogo] = useState<Catalogo>()
  const [texto, setTexto] = useState('')
  const [nombre, setNombre] = useState('')
  const [aviso, setAviso] = useState('')
  useEffect(() => void leerCatalogo().then(setCatalogo), [])
  const datos = useLiveQuery(async () => ({
    propio: (await bd.espacios.get(ajustes.espacio_id))?.numero,
    dentro: new Set((await equiposDelEvento(bd, ajustes)).map((e) => e.numero)),
  }), [ajustes])
  if (!catalogo || !datos) return null

  const { propio, dentro } = datos
  const encontrados = buscarEquipos(catalogo.equipos, texto).filter((e) => e.numero !== propio)
  const numero = /^\d{1,5}$/.test(texto.trim()) ? Number(texto) : null
  const aMano = numero !== null && numero > 0 && numero !== propio && !catalogo.equipos.some((e) => e.numero === numero)

  async function agregar(e: EquipoNuevo) {
    try {
      const r = await agregarAlEvento(bd, ajustes, e)
      setAviso(r === 'nuevo' ? `${e.numero} ${e.nombre} quedó en la lista.` : `El ${e.numero} ya estaba en la lista.`)
    } catch {
      setAviso('No se pudo guardar. Revisa el espacio libre del dispositivo.')
    }
  }
  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!nombre.trim() || numero === null) return setAviso('Escribe el nombre del equipo.')
    await agregar({ numero, nombre: nombre.trim() })
    setNombre('')
    setTexto('')
  }

  return (
    <div className="contenido pt-6">
      <h1 className="text-3xl">Agregar equipos</h1>
      <label htmlFor="buscar" className="mt-5 block text-lg font-semibold">Número, nombre o ciudad</label>
      <input id="buscar" type="search" autoComplete="off" autoFocus value={texto}
        onChange={(e) => { setTexto(e.target.value); setAviso('') }}
        className="entrada mt-2 min-h-16 font-titulo text-3xl font-semibold" />
      <p role="status" className="mt-3 min-h-7 text-lg font-semibold">{aviso}</p>

      {!texto.trim() && (
        <p className="text-lg text-suave">
          Hay {catalogo.equipos.length} equipos de México guardados. Los puedes buscar sin internet.
        </p>
      )}
      {texto.trim() && encontrados.length === 0 && !aMano && (
        <p className="text-lg">
          {numero !== null && numero === propio ? 'Ese es tu equipo. No hace falta agregarlo.' : 'Nadie coincide. Si lo conoces, escribe su número para agregarlo a mano.'}
        </p>
      )}

      <ul className="grid gap-x-8 md:grid-cols-2">
        {encontrados.slice(0, MAXIMO).map((e) => (
          <li key={e.numero} className="flex min-h-20 items-center gap-3 border-b-2 border-borde py-2">
            <Placa numero={e.numero} />
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-tight font-semibold break-words">{e.nombre}</span>
              <span className="block text-base text-suave">{e.ciudad}</span>
            </span>
            {dentro.has(e.numero) ? (
              <span className="px-2 text-lg font-semibold">✓ Listo</span>
            ) : (
              <button className="boton bg-superficie px-3" onClick={() => void agregar(e)} aria-label={`Agregar ${e.numero} ${e.nombre}`}>
                Agregar
              </button>
            )}
          </li>
        ))}
      </ul>
      {encontrados.length > MAXIMO && (
        <p className="mt-3 text-lg text-suave">Hay {encontrados.length - MAXIMO} más. Escribe otro número o letra.</p>
      )}

      {aMano && (dentro.has(numero) ? (
        <p className="mt-4 text-lg">El {numero} ya está en la lista.</p>
      ) : (
        <form onSubmit={enviar} className="bisel mt-6 border-2 border-borde bg-superficie p-4">
          <h2 className="text-xl">El {numero} no está guardado. Agrégalo a mano</h2>
          <label htmlFor="nombre" className="mt-3 block text-lg font-semibold">Nombre del equipo</label>
          <input id="nombre" autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} className="entrada mt-2" />
          <button className="boton boton-principal mt-4 w-full">Agregar {numero}</button>
        </form>
      ))}

      <Link to="/equipos" className="boton mt-8 w-full bg-superficie">
        Ver la lista{dentro.size > 0 && ` (${dentro.size})`}
      </Link>
    </div>
  )
}
