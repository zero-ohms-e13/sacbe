import { Link, useSearchParams } from 'react-router'
import { Logo, Placa } from '../componentes/Placa'
import { filtrar, lugarDe, ordenPais, usarDirectorio } from './datos'
import { Campo, SinDatos, usarTitulo } from './piezas'

export function Buscador() {
  usarTitulo('Directorio de equipos')
  const directorio = usarDirectorio()
  // Los filtros van en la dirección: al regresar de un perfil siguen puestos.
  const [params, setParams] = useSearchParams()
  const de = (k: string) => params.get(k) ?? ''
  const poner = (cambios: Record<string, string>) => setParams((p) => {
    for (const [k, v] of Object.entries(cambios)) if (v) p.set(k, v); else p.delete(k)
    return p
  }, { replace: true, preventScrollReset: true })
  if (directorio === null) return <SinDatos />

  const equipos = directorio?.equipos ?? []
  const [pais, estado, ayudan] = [de('pais'), de('estado'), de('ayudan') === 'si']
  const paises = [...new Set(equipos.map((e) => e.pais))].sort(ordenPais)
  const estados = [...new Set(equipos.filter((e) => e.pais === pais).flatMap((e) => e.estado ?? []))].sort((a, b) => a.localeCompare(b, 'es'))
  const lista = filtrar(equipos, { texto: de('buscar'), pais, estado, ayudan })
  const conFiltro = de('buscar').trim() || pais || estado || ayudan

  return (
    <>
      <div className="bg-vino text-crema">
        <div className="contenido pt-6 pb-8">
          <h1 className="max-w-[18ch] text-4xl text-crema sm:text-5xl">Pregúntale a un equipo que ya pasó por ahí</h1>
          <label htmlFor="buscar" className="mt-6 block text-lg">Busca por nombre, número o ciudad</label>
          <input id="buscar" type="search" autoComplete="off" value={de('buscar')} onChange={(e) => poner({ buscar: e.target.value })}
            className="bisel mt-2 block h-16 w-full max-w-2xl bg-crema px-4 text-2xl font-semibold text-vino outline-offset-4" />
        </div>
      </div>
      <div className="contenido pt-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta="País">
            {(a) => (
              <select {...a} className="entrada" value={pais} onChange={(e) => poner({ pais: e.target.value, estado: '' })}>
                <option value="">Todos</option>
                {paises.map((p) => <option key={p}>{p}</option>)}
              </select>
            )}
          </Campo>
          {estados.length > 1 && (
            <Campo etiqueta="Estado">
              {(a) => (
                <select {...a} className="entrada" value={estado} onChange={(e) => poner({ estado: e.target.value })}>
                  <option value="">Todos</option>
                  {estados.map((x) => <option key={x}>{x}</option>)}
                </select>
              )}
            </Campo>
          )}
          <button type="button" aria-pressed={ayudan} onClick={() => poner({ ayudan: ayudan ? '' : 'si' })}
            className={`boton self-end ${ayudan ? 'boton-principal' : 'bg-superficie'}`}>{ayudan && '✓ '}Responden dudas</button>
        </div>

        {directorio && (
          <p role="status" className="mt-6 text-lg text-suave">
            {lista.length === 0 ? 'Ningún equipo coincide.' : `${lista.length} ${lista.length === 1 ? 'equipo' : 'equipos'}`}
          </p>
        )}
        {directorio && lista.length === 0 && conFiltro && <button className="boton mt-3 bg-superficie" onClick={() => setParams({}, { replace: true })}>Quitar filtros</button>}
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {lista.map((e) => (
            <li key={e.numero}>
              <Link to={`/directorio/${e.numero}`} className="bisel flex h-full min-h-28 items-start gap-3 border-2 border-borde bg-superficie p-4 hover:border-(--placa-borde)">
                <span className="min-w-0 flex-1">
                  <Placa numero={e.numero} />
                  <span className="mt-2 block text-xl leading-tight font-semibold break-words">{e.nombre}</span>
                  <span className="mt-1 block text-base text-suave">{lugarDe(e)}</span>
                  {e.acepta_mentoria && <span className="mt-2 block text-base font-semibold text-titulo">Responden dudas</span>}
                </span>
                <Logo ruta={e.logo} nombre={e.nombre} grande />
              </Link>
            </li>
          ))}
        </ul>

        <section className="mt-12 border-t-2 border-borde pt-6">
          <h2 className="text-2xl">¿Tu equipo no está?</h2>
          <p className="mt-2 max-w-prose text-lg">Regístralo para que otros los encuentren. Ustedes deciden qué se publica.</p>
          <Link to="/directorio/registro" className="boton boton-principal mt-4">Registrar equipo</Link>
        </section>
      </div>
    </>
  )
}
