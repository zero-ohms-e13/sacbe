import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Logo, Placa } from '../componentes/Placa'
import { SubirLogo } from '../componentes/SubirLogo'
import { bd } from '../datos/bd'
import type { Ajustes } from '../datos/tipos'

export function PerfilEquipo({ ajustes }: { ajustes: Ajustes }) {
  const numero = Number(useParams().numero)
  const ir = useNavigate()
  const [confirmar, setConfirmar] = useState(false)
  const datos = useLiveQuery(async () => {
    const equipo = Number.isInteger(numero) ? await bd.equipos.where('numero').equals(numero).first() : undefined
    const propio = (await bd.espacios.get(ajustes.espacio_id))?.numero === numero
    return { equipo, propio, enEvento: !!equipo && !!(await bd.evento_equipos.get([ajustes.evento_id, equipo.id])) }
  }, [numero, ajustes.evento_id, ajustes.espacio_id])
  if (!datos) return null
  const { equipo, propio, enEvento } = datos
  if (!equipo) {
    return (
      <div className="contenido pt-6">
        <h1 className="text-3xl">Ese equipo no está en tu lista</h1>
        <Link to="/equipos/agregar" className="boton boton-principal mt-6">Agregar equipos</Link>
      </div>
    )
  }

  async function quitar() {
    await bd.evento_equipos.delete([ajustes.evento_id, equipo!.id])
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
        <h2 className="mt-9 mb-3 text-2xl">Logo</h2>
        <SubirLogo equipo={equipo} />
        <h2 className="mt-9 text-2xl">{propio ? 'Ficha de nuestro robot' : 'Ficha'}</h2>
        <p className="mt-2 text-lg">Sin preguntar todavía. La ficha llega en la siguiente parte de la app.</p>

        {enEvento && !propio && (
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
