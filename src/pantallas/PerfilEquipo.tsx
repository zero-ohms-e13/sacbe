import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Logo, Placa } from '../componentes/Placa'
import { Contactos } from '../componentes/Contactos'
import { EnPartidos } from '../componentes/EnPartidos'
import { Galeria } from '../componentes/Galeria'
import { Puntajes } from '../componentes/Puntajes'
import { ResumenFicha } from '../componentes/ResumenFicha'
import { SoloCoach } from '../componentes/SoloCoach'
import { SubirLogo } from '../componentes/SubirLogo'
import { bd } from '../datos/bd'
import { quitarDelEvento } from '../datos/equipos'
import { leerFicha } from '../datos/fichas'
import type { Ajustes } from '../datos/tipos'
import { SinEquipo } from './SinEquipo'

export function PerfilEquipo({ ajustes }: { ajustes: Ajustes }) {
  const numero = Number(useParams().numero)
  const ir = useNavigate()
  const [confirmar, setConfirmar] = useState(false)
  const datos = useLiveQuery(async () => {
    const equipo = Number.isInteger(numero) ? await bd.equipos.where('numero').equals(numero).first() : undefined
    const propio = (await bd.espacios.get(ajustes.espacio_id))?.numero === numero
    const ficha = equipo && (await leerFicha(bd, ajustes, equipo))
    return { equipo, propio, ficha: ficha && Object.keys(ficha.datos).length > 0 ? ficha : null, enEvento: !!equipo && !!(await bd.evento_equipos.get([ajustes.evento_id, equipo.id])) }
  }, [numero, ajustes])
  if (!datos) return null
  const { equipo, propio, enEvento, ficha: respuestas } = datos
  if (!equipo) {
    return <SinEquipo />
  }

  async function quitar() {
    await quitarDelEvento(bd, ajustes, equipo!)
    ir('/equipos')
  }
  const renglones = [
    ['Escuela', equipo.escuela],
    ['Ciudad', [equipo.ciudad, equipo.estado, equipo.pais].filter(Boolean).join(', ')],
    ['Primera temporada', equipo.anio_rookie && `${equipo.anio_rookie}-${equipo.anio_rookie + 1}`],
  ].filter(([, v]) => v)

  return (
    <>
      <header className="bg-vino text-crema">
        <div className="contenido flex items-center gap-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6">
          <Logo blob={equipo.logo_blob} ruta={equipo.logo_ruta} nombre={equipo.nombre} grande />
          <div className="min-w-0">
            <Placa numero={equipo.numero} clara grande />
            <h1 className="mt-2 text-3xl break-words text-crema">{equipo.nombre}</h1>
          </div>
        </div>
      </header>
      <div className="contenido pt-6">
        <dl className="grid gap-4 md:grid-cols-3">
          {renglones.map(([t, v]) => (
            <div key={t}>
              <dt className="text-base text-suave">{t}</dt>
              <dd className="text-lg font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
          <h2 className="text-3xl">{propio ? 'Ficha de nuestro robot' : 'Ficha'}</h2>
          <Link to={`/equipos/${equipo.numero}/ficha`} className="boton boton-principal flex-1 sm:flex-none">
            {respuestas ? 'Seguir con la ficha' : 'Llenar ficha'}
          </Link>
        </div>
        {respuestas ? <div className="mt-6"><ResumenFicha datos={respuestas.datos} historial={respuestas.historial} /></div> : <p className="mt-3 text-lg text-suave">Sin preguntar todavía.</p>}

        <h2 className="mt-12 mb-3 text-3xl">Lo que vimos en partidos</h2>
        <EnPartidos ajustes={ajustes} equipoId={equipo.id} />

        {ajustes.modo === 'coach' && enEvento && !propio && <SoloCoach ajustes={ajustes} equipoId={equipo.id} />}

        <h2 className="mt-12 mb-3 text-3xl">Puntajes</h2>
        <Puntajes ajustes={ajustes} equipo={equipo} />

        <div className="mt-12 mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <h2 className="text-3xl">Fotos y videos</h2>
          {(enEvento || propio) && <Link to={`/camara?equipo=${equipo.numero}`} className="boton flex-1 bg-superficie sm:flex-none">Tomar o subir</Link>}
        </div>
        <Galeria ajustes={ajustes} equipo={equipo} />

        <div className="mt-12 grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="mb-3 text-2xl">Contacto y redes</h2>
            <Contactos equipoId={equipo.id} />
          </section>
          <section>
            <h2 className="mb-3 text-2xl">Logo</h2>
            <SubirLogo equipo={equipo} />
          </section>
        </div>

        {enEvento && !propio && ajustes.modo === 'coach' && (
          <div className="mt-12 border-t-2 border-borde pt-6">
            {confirmar ? (
              <>
                <p className="text-lg font-semibold">¿Quitar al {equipo.numero} de este evento? Lo que hayas capturado se conserva.</p>
                <div className="mt-3 flex gap-2">
                  <button className="boton flex-1 bg-superficie" onClick={() => setConfirmar(false)}>Cancelar</button>
                  <button className="boton flex-1 text-error" onClick={() => void quitar()}>Quitar</button>
                </div>
              </>
            ) : (
              <button className="boton bg-superficie" onClick={() => setConfirmar(true)}>Quitar del evento</button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
