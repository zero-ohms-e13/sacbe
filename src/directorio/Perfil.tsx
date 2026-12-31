import { Link, useParams } from 'react-router'
import { Logo, Placa } from '../componentes/Placa'
import { enlaceDe } from '../datos/contactos'
import { lugarDe, usarDirectorio } from './datos'
import { canales } from './esquema'
import { TarjetaConsejo } from './Consejos'
import { SinDatos, usarTitulo } from './piezas'

export function Perfil() {
  const numero = Number(useParams().numero)
  const directorio = usarDirectorio()
  const equipo = directorio?.equipos.find((e) => e.numero === numero)
  usarTitulo(equipo ? `${equipo.numero} ${equipo.nombre}` : 'Equipo')
  if (directorio === undefined) return null
  if (directorio === null) return <SinDatos />
  if (!equipo) {
    return (
      <div className="contenido pt-8">
        <h1 className="text-3xl">Ese equipo no está en el directorio</h1>
        <p className="mt-3 text-lg">Solo aparecen los que autorizaron publicarse.</p>
        <Link to="/directorio" className="boton boton-principal mt-6">Buscar otro equipo</Link>
      </div>
    )
  }
  const consejos = directorio.consejos.filter((c) => c.numero === numero)
  const datos = [
    ['Escuela', equipo.escuela],
    ['Ciudad', lugarDe(equipo)],
    ['Primera temporada', equipo.anio_rookie && `${equipo.anio_rookie}-${equipo.anio_rookie + 1}`],
  ].filter(([, v]) => v)

  return (
    <>
      <div className="bg-vino text-crema">
        <div className="contenido flex flex-wrap items-center gap-x-5 gap-y-4 pt-5 pb-7">
          <Logo ruta={equipo.logo} nombre={equipo.nombre} grande />
          <div className="min-w-0 flex-1 basis-56">
            <Placa numero={equipo.numero} clara grande />
            <h1 className="mt-2 text-3xl break-words text-crema">{equipo.nombre}</h1>
          </div>
        </div>
      </div>
      <div className="contenido grid gap-10 pt-6 md:grid-cols-[1fr_20rem]">
        <div>
          {equipo.descripcion && <p className="max-w-prose text-xl">{equipo.descripcion}</p>}
          <dl className={`grid gap-4 sm:grid-cols-2 ${equipo.descripcion ? 'mt-6' : ''}`}>
            {datos.map(([t, v]) => (
              <div key={t}>
                <dt className="text-base text-suave">{t}</dt>
                <dd className="text-lg font-semibold break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <section aria-labelledby="contacto">
          <h2 id="contacto" className="text-2xl">{equipo.acepta_mentoria ? 'Pueden escribirnos con dudas' : 'Contacto'}</h2>
          <ul className="mt-3">
            {equipo.contactos.map((c) => (
              <li key={c.tipo + c.valor} className="border-b-2 border-borde">
                <a href={enlaceDe(c) ?? undefined} target="_blank" rel="noopener noreferrer" className="flex min-h-16 flex-col justify-center py-2">
                  <span className="text-base text-suave">{canales[c.tipo]}</span>
                  <span className="text-lg font-semibold break-all underline">{c.valor.replace(/^https?:\/\//, '')}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="contenido">
        {consejos.length > 0 && (
          <section className="mt-12">
            <h2 className="text-3xl">Sus consejos</h2>
            <ul className="mt-4 grid gap-8">{consejos.map((c) => <li key={c.id}><TarjetaConsejo consejo={c} /></li>)}</ul>
          </section>
        )}
        <p className="mt-12 border-t-2 border-borde pt-4 text-lg">
          ¿Es tu equipo? <Link to={`/directorio/${numero}/cambio`} className="inline-flex min-h-11 items-center font-semibold underline">Corregir datos o pedir la baja</Link>
        </p>
      </div>
    </>
  )
}
