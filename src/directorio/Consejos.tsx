import { Link, useSearchParams } from 'react-router'
import { usarDirectorio } from './datos'
import { temas, type Consejo, type Tema } from './esquema'
import { Campo, SinDatos, usarTitulo } from './piezas'

export function TarjetaConsejo({ consejo: c, equipo }: { consejo: Consejo; equipo?: string }) {
  return (
    <article className="max-w-prose">
      <p className="text-base font-semibold text-acento">{temas[c.tema]}</p>
      <h3 className="mt-1 text-2xl">{c.titulo}</h3>
      <p className="mt-2 text-lg whitespace-pre-line">{c.texto}</p>
      {equipo && <Link to={`/directorio/${c.numero}`} className="mt-1 inline-flex min-h-11 items-center text-lg font-semibold underline">{c.numero} {equipo}</Link>}
    </article>
  )
}

export function Consejos() {
  usarTitulo('Consejos de otros equipos')
  const directorio = usarDirectorio()
  const [params, setParams] = useSearchParams()
  if (directorio === null) return <SinDatos />
  const consejos = directorio?.consejos ?? []
  // Solo salen los temas que ya tienen consejos.
  const conConsejos = (Object.keys(temas) as Tema[]).filter((t) => consejos.some((c) => c.tema === t))
  const tema = conConsejos.find((t) => t === params.get('tema'))
  const lista = conConsejos.flatMap((t) => consejos.filter((c) => c.tema === t && (!tema || t === tema)))

  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Consejos de otros equipos</h1>
      <p className="mt-2 max-w-prose text-lg">Lo que aprendieron, contado por ellos.</p>
      <div className="mt-6 max-w-md">
        <Campo etiqueta="Tema">
          {(a) => (
            <select {...a} className="entrada" value={tema ?? ''} onChange={(e) => setParams(e.target.value ? { tema: e.target.value } : {}, { replace: true })}>
              <option value="">Todos</option>
              {conConsejos.map((t) => <option key={t} value={t}>{temas[t]}</option>)}
            </select>
          )}
        </Campo>
      </div>
      <ul className="mt-8 grid gap-x-12 gap-y-10 md:grid-cols-2">
        {lista.map((c) => <li key={c.id}><TarjetaConsejo consejo={c} equipo={directorio?.equipos.find((e) => e.numero === c.numero)?.nombre} /></li>)}
      </ul>
      <section className="mt-12 border-t-2 border-borde pt-6">
        <h2 className="text-2xl">¿Qué les habría gustado saber antes?</h2>
        <Link to="/directorio/consejos/enviar" className="boton boton-principal mt-4">Compartir un consejo</Link>
      </section>
    </div>
  )
}
