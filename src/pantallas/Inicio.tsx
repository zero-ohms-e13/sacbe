import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Camino } from '../componentes/Camino'
import { Opciones } from '../componentes/Opciones'
import { Logo, Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { equiposDelEvento } from '../datos/equipos'
import type { Ajustes } from '../datos/tipos'
import { cuantoFalta, diasPara, rango } from '../logica/fechas'

export function Inicio({ ajustes }: { ajustes: Ajustes }) {
  const datos = useLiveQuery(async () => {
    const [espacio, eventos, lista] = await Promise.all([
      bd.espacios.get(ajustes.espacio_id),
      bd.eventos.where('espacio_id').equals(ajustes.espacio_id).toArray(),
      equiposDelEvento(bd, ajustes),
    ])
    const propio = espacio && (await bd.equipos.where('numero').equals(espacio.numero).first())
    return { propio, eventos, lista }
  }, [ajustes])
  if (!datos?.propio) return null
  const { propio, eventos, lista } = datos

  const regional = eventos.find((e) => e.inicio && e.fin)
  const dias = regional ? diasPara(regional.inicio!, regional.fin!) : null
  const porSemana = (dias ?? 0) > 28
  const piedras = Array(Math.min(porSemana ? Math.ceil(dias! / 7) : (dias ?? 0), 40)).fill('llena')
  const enEnsayo = regional && ajustes.evento_id !== regional.id
  const conFicha = lista.filter((e) => e.conFicha).length

  return (
    <>
      <header className="bg-vino text-crema">
        <div className="contenido pt-[max(1.5rem,env(safe-area-inset-top))] pb-6">
          <div className="flex items-center gap-3">
            <Logo blob={propio.logo_blob} nombre={propio.nombre} />
            <Placa numero={propio.numero} clara />
            <p className="min-w-0 font-titulo text-xl leading-tight font-semibold break-words">{propio.nombre}</p>
          </div>
          {regional ? (
            <>
              <h1 className="mt-8 text-5xl text-crema md:text-6xl">{cuantoFalta(dias)}</h1>
              <p className="mt-2 text-xl">{regional.nombre}</p>
              {dias !== null && dias > 0 && (
                <div className="mt-7">
                  <Camino sobreVino piedras={piedras} meta={rango(regional.inicio!, regional.inicio!).replace(/ de (\p{L}{3}).*/u, ' $1')}
                    descripcion={`${cuantoFalta(dias)} para el regional`} />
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
              <strong>{lista.length} {lista.length === 1 ? 'equipo' : 'equipos'}</strong> · {conFicha} con ficha · {lista.length - conFicha} pendientes
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/equipos/agregar" className="boton boton-principal flex-1 whitespace-nowrap">Agregar equipos</Link>
            {lista.length > 0 && <Link to="/equipos" className="boton flex-1 bg-superficie whitespace-nowrap">Ver lista</Link>}
          </div>
        </section>

        {eventos.length > 1 && (
          <section>
            <h2 className="mb-3 text-2xl">¿Dónde guardas los datos?</h2>
            <Opciones enLista etiqueta="Evento" valor={ajustes.evento_id}
              alCambiar={(evento_id) => void bd.ajustes.update('este', { evento_id })}
              opciones={eventos.sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? '')).map((e) => ({ valor: e.id, texto: e.nombre }))} />
            <p className={`mt-3 text-lg ${enEnsayo && dias !== null && dias <= 2 ? 'font-semibold text-error' : 'text-suave'}`}>
              {!enEnsayo ? 'Lo que captures cuenta para el regional.'
                : dias !== null && dias <= 2 ? 'Sigues en Ensayo. Cambia al regional antes de capturar.'
                  : 'En Ensayo pueden practicar sin mezclar nada con el regional.'}
            </p>
          </section>
        )}
      </div>
    </>
  )
}
