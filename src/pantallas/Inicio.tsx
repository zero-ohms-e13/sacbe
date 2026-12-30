import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Camino } from '../componentes/Camino'
import { Opciones } from '../componentes/Opciones'
import { Logo, LogoFTC, Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { equiposDelEvento } from '../datos/equipos'
import { leerValoraciones } from '../datos/valoraciones'
import { faltaRespaldo } from '../datos/respaldo'
import type { Ajustes } from '../datos/tipos'
import { porHacer } from '../logica/valoracion'
import { cuantoFalta, diasPara, rango } from '../logica/fechas'

export function Inicio({ ajustes }: { ajustes: Ajustes }) {
  const datos = useLiveQuery(async () => {
    const [espacio, eventos, lista, sinGuardar, valoraciones] = await Promise.all([
      bd.espacios.get(ajustes.espacio_id),
      bd.eventos.where('espacio_id').equals(ajustes.espacio_id).toArray(),
      equiposDelEvento(bd, ajustes),
      faltaRespaldo(bd, ajustes),
      leerValoraciones(bd, ajustes),
    ])
    const propio = espacio && (await bd.equipos.where('numero').equals(espacio.numero).first())
    const pendientes = porHacer.map((etiqueta) => ({
      etiqueta, equipos: lista.filter((e) => valoraciones.some((v) => v.equipo_id === e.id && v.etiquetas.includes(etiqueta))),
    })).filter((p) => p.equipos.length > 0)
    return { propio, eventos, lista, sinGuardar, pendientes }
  }, [ajustes])
  if (!datos?.propio) return null
  const { propio, eventos, lista, sinGuardar, pendientes } = datos

  eventos.sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''))
  // La cuenta es para el evento donde se trabaja; en Ensayo, para el siguiente.
  const conFecha = eventos.filter((e) => e.inicio && e.fin)
  const regional = conFecha.find((e) => e.id === ajustes.evento_id)
    ?? conFecha.find((e) => diasPara(e.inicio!, e.fin!) !== null) ?? conFecha.at(-1)
  const dias = regional ? diasPara(regional.inicio!, regional.fin!) : null
  const porSemana = (dias ?? 0) > 28
  const piedras = Array(Math.min(porSemana ? Math.ceil(dias! / 7) : (dias ?? 0), 40)).fill('llena')
  const enEnsayo = regional && ajustes.evento_id !== regional.id
  const conFicha = lista.filter((e) => e.conFicha).length

  return (
    <>
      <header className="bg-vino text-crema">
        <div className="contenido pt-[max(1.5rem,env(safe-area-inset-top))] pb-6">
          <div className="flex items-start justify-between gap-3">
            <Link to={`/equipos/${propio.numero}`} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              {propio.logo_blob || propio.logo_ruta
                ? <Logo blob={propio.logo_blob} ruta={propio.logo_ruta} nombre={propio.nombre} />
                : <span className="grid h-12 place-items-center px-2 whitespace-nowrap rounded-[6px] border-2 border-dashed border-crema text-base leading-none">+ Logo</span>}
              <Placa numero={propio.numero} clara />
              <span className="w-full font-titulo text-xl leading-tight font-semibold break-words md:w-auto">{propio.nombre}</span>
            </Link>
            <LogoFTC sobreVino />
          </div>
          {regional ? (
            <>
              <h1 className="mt-8 text-5xl text-crema md:text-6xl">{cuantoFalta(dias)}</h1>
              <p className="mt-2 text-xl">{regional.nombre}</p>
              {dias !== null && dias > 0 && (
                <div className="mt-7">
                  <Camino sobreVino piedras={piedras} meta={rango(regional.inicio!, regional.inicio!).replace(/ de (\p{L}{3}).*/u, ' $1')}
                    descripcion={`${cuantoFalta(dias)} para el evento`} />
                  <p className="text-base">{porSemana ? 'Cada piedra es una semana' : 'Cada piedra es un día'}</p>
                </div>
              )}
            </>
          ) : (
            <h1 className="mt-8 text-4xl text-crema">Listos para practicar</h1>
          )}
        </div>
      </header>

      <div className="contenido grid gap-10 pt-8 md:grid-cols-2">
        <section>
          <h2 className="text-2xl">Equipos</h2>
          {lista.length === 0 ? (
            <p className="mt-2 text-lg">Agrega a los equipos que van al evento para empezar su ficha.</p>
          ) : (
            <p className="mt-2 text-lg">
              <strong>{lista.length} {lista.length === 1 ? 'equipo' : 'equipos'}</strong> · {conFicha} con ficha · {lista.length - conFicha} {lista.length - conFicha === 1 ? 'pendiente' : 'pendientes'}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/equipos/agregar" className="boton boton-principal flex-1 whitespace-nowrap">Agregar equipos</Link>
            {lista.length > 0 && <Link to="/equipos" className="boton flex-1 bg-superficie whitespace-nowrap">Ver lista</Link>}
          </div>
          {ajustes.modo === 'coach' && lista.length > 0 && (
            <div className="mt-8">
              <h2 className="text-2xl">Elegir aliado</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/comparar" className="boton flex-1 bg-superficie whitespace-nowrap">Comparar equipos</Link>
                <Link to="/alianzas" className="boton flex-1 bg-superficie whitespace-nowrap">Lista de alianzas</Link>
              </div>
              {pendientes.map((p) => (
                <p key={p.etiqueta} className="mt-3 text-lg"><strong>{p.etiqueta}:</strong>{' '}
                  {p.equipos.map((e) => <Link key={e.id} to={`/equipos/${e.numero}`} className="mr-3 inline-flex min-h-11 items-center font-semibold tabular-nums underline">{e.numero}</Link>)}
                </p>
              ))}
            </div>
          )}
          {sinGuardar && (
            <div className="mt-8">
              <h2 className="text-2xl">{ajustes.modo === 'coach' ? 'Falta un respaldo' : 'Falta enviarle al coach'}</h2>
              <p className="mt-2 text-lg">Hay datos nuevos que solo están en este dispositivo.</p>
              <Link to="/datos" className="boton mt-4 w-full bg-superficie">{ajustes.modo === 'coach' ? 'Hacer respaldo' : 'Preparar archivo'}</Link>
            </div>
          )}
        </section>

          <section>
            <h2 className="mb-3 text-2xl">¿Dónde guardas los datos?</h2>
            <Opciones enLista etiqueta="Evento" valor={ajustes.evento_id}
              alCambiar={(evento_id) => void bd.ajustes.update('este', { evento_id })}
              opciones={eventos.map((e) => ({ valor: e.id, texto: e.nombre }))} />
            <p className={`mt-3 text-lg ${enEnsayo && dias !== null && dias <= 2 ? 'font-semibold text-error' : 'text-suave'}`}>
              {!enEnsayo ? regional ? 'Lo que captures cuenta para este evento.' : 'En Ensayo pueden practicar. Agrega el evento al que van.'
                : dias !== null && dias <= 2 ? 'Sigues en Ensayo. Cambia al evento antes de capturar.'
                  : 'En Ensayo pueden practicar sin mezclar nada con el evento.'}
            </p>
            <Link to="/eventos/agregar" className="boton mt-3 w-full bg-superficie">Agregar evento</Link>
          </section>
      </div>
    </>
  )
}
