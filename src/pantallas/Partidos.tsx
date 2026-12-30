import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Opciones } from '../componentes/Opciones'
import { usarCatalogo } from '../componentes/usarCatalogo'
import { bd } from '../datos/bd'
import { compararPartidos, guardarPartido, type DatosPartido } from '../datos/partidos'
import type { Ajustes, Partido } from '../datos/tipos'
import { lugares, nombrePartido, tiposPartido } from '../logica/partidos'

export function Partidos({ ajustes }: { ajustes: Ajustes }) {
  // undefined = cerrado; 'nuevo' o el id del que se corrige
  const [abierto, setAbierto] = useState<string>()
  const datos = useLiveQuery(async () => {
    const partidos = (await bd.partidos.where('evento_id').equals(ajustes.evento_id).toArray()).sort(compararPartidos)
    const equipos = await bd.equipos.toArray()
    const numeros = new Map(equipos.map((e) => [e.id, e.numero]))
    const estado = new Map<string, 'listo' | 'a_medias'>()
    for (const o of await bd.observaciones.where('partido_id').anyOf(partidos.map((p) => p.id)).toArray()) {
      if (Object.keys(o.datos).length === 0) continue
      const llave = `${o.partido_id}|${numeros.get(o.equipo_id)}`
      if (estado.get(llave) !== 'listo') estado.set(llave, o.datos.terminada ? 'listo' : 'a_medias')
    }
    return { partidos, estado, nombres: new Map(equipos.map((e) => [e.numero, e.nombre])), evento: await bd.eventos.get(ajustes.evento_id) }
  }, [ajustes])
  if (!datos) return null
  const { partidos, estado, nombres, evento } = datos

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Partidos</h1>
      <p className="mt-2 text-lg text-suave">{evento?.nombre}</p>
      {abierto === 'nuevo'
        ? <Formulario key="nuevo" ajustes={ajustes} partidos={partidos} nombres={nombres} alCerrar={() => setAbierto(undefined)} />
        : <button className="boton boton-principal mt-4 w-full sm:w-auto" onClick={() => setAbierto('nuevo')}>Nuevo partido</button>}
      {abierto === 'nuevo' ? null : partidos.length === 0
        ? <p className="mt-6 max-w-prose text-lg">Agrega un partido y toca el número del robot que vas a seguir. Cada scout sigue a un solo robot.</p>
        : <p className="mt-6 text-lg">Toca el robot que vas a seguir.</p>}
      <ul className="mt-3 grid gap-x-8 lg:grid-cols-2">
        {partidos.map((p) => (
          <li key={p.id} className="border-t-2 border-borde py-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl">{nombrePartido(p)}</h2>
              <button className="boton bg-superficie px-3 text-base" aria-label={`Corregir ${nombrePartido(p)}`}
                onClick={() => setAbierto(abierto === p.id ? undefined : p.id)}>Corregir</button>
            </div>
            {abierto === p.id ? (
              <Formulario ajustes={ajustes} partidos={partidos} nombres={nombres} previo={p} alCerrar={() => setAbierto(undefined)} />
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {(['roja', 'azul'] as const).map((a) => (
                  <div key={a} className={`border-l-8 pl-3 ${a === 'roja' ? 'border-[#c8102e]' : 'border-[#1f5fbf]'}`}>
                    <p className="text-base text-suave">Alianza {a}</p>
                    {lugares.filter((l) => l.startsWith(a === 'roja' ? 'rojo' : 'azul')).map((l) => {
                      const n = p[l]
                      if (n === null) return <p key={l} className="mt-2 flex min-h-14 items-center text-lg text-suave">Sin equipo</p>
                      const e = estado.get(`${p.id}|${n}`)
                      return (
                        <Link key={l} to={`/partidos/${p.id}/${n}`} className="boton mt-2 w-full flex-col gap-0! bg-superficie px-2 py-1">
                          <span className="font-titulo text-2xl leading-tight tabular-nums">{n}</span>
                          {e && <span className="text-base leading-tight font-normal">{e === 'listo' ? '✓ Visto' : 'Sin terminar'}</span>}
                        </Link>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

const rotulos = { rojo1: 'Roja 1', rojo2: 'Roja 2', azul1: 'Azul 1', azul2: 'Azul 2' }

function Formulario({ ajustes, partidos, nombres, previo, alCerrar }: {
  ajustes: Ajustes; partidos: Partido[]; nombres: Map<number, string>; previo?: Partido; alCerrar: () => void
}) {
  const catalogo = usarCatalogo(ajustes.pais)
  const ultimo = partidos.at(-1)
  const siguiente = (t: Partido['tipo']) => String((partidos.filter((p) => p.tipo === t).at(-1)?.numero ?? 0) + 1)
  const [tipo, setTipo] = useState<Partido['tipo']>(previo?.tipo ?? ultimo?.tipo ?? 'clasificacion')
  const [numero, setNumero] = useState(String(previo?.numero ?? siguiente(tipo)))
  const [robots, setRobots] = useState(lugares.map((l) => String(previo?.[l] ?? '')))
  const [aviso, setAviso] = useState('')
  const nombre = (t: string) => t && (nombres.get(Number(t)) ?? catalogo?.equipos.find((e) => e.numero === Number(t))?.nombre ?? 'No está en la lista')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const [rojo1, rojo2, azul1, azul2] = robots.map((t) => (t ? Number(t) : null)) as [number | null, number | null, number | null, number | null]
    const datos: DatosPartido = { tipo, numero: numero ? Number(numero) : NaN, rojo1, rojo2, azul1, azul2 }
    const mal = await guardarPartido(bd, ajustes, datos, previo?.id).catch(() => 'No se pudo guardar. Revisa el espacio libre del dispositivo.')
    if (mal) setAviso(mal)
    else alCerrar()
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="mt-4 max-w-2xl space-y-4">
      <Opciones etiqueta="Tipo de partido" opciones={tiposPartido} valor={tipo}
        alCambiar={(t) => { setTipo(t); if (!previo) setNumero(siguiente(t)); setAviso('') }} />
      <label className="block text-lg font-semibold">Número del partido
        <input inputMode="numeric" autoComplete="off" value={numero} onChange={(e) => { setNumero(e.target.value.replace(/\D/g, '').slice(0, 3)); setAviso('') }}
          className="entrada mt-1 max-w-36 text-center font-titulo text-3xl font-semibold tabular-nums" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        {lugares.map((l, i) => (
          <label key={l} className={`min-w-0 border-l-8 pl-3 text-lg font-semibold ${i < 2 ? 'border-[#c8102e]' : 'border-[#1f5fbf]'}`}>{rotulos[l]}
            <input inputMode="numeric" autoComplete="off" value={robots[i]}
              onChange={(e) => { setRobots(robots.map((r, j) => (j === i ? e.target.value.replace(/\D/g, '').slice(0, 5) : r))); setAviso('') }}
              className="entrada mt-1 px-2! text-center font-titulo text-2xl font-semibold tabular-nums" />
            <span className="block min-h-6 truncate text-base font-normal text-suave">{nombre(robots[i]!)}</span>
          </label>
        ))}
      </div>
      <p className="text-base text-suave">Puedes llenar solo los que vas a observar.</p>
      <p role="alert" className="text-lg font-semibold text-error empty:hidden">{aviso}</p>
      <div className="flex gap-2">
        <button type="button" className="boton flex-1 bg-superficie" onClick={alCerrar}>Cancelar</button>
        <button className="boton boton-principal flex-1">Guardar partido</button>
      </div>
    </form>
  )
}
