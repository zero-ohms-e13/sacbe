import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { tamano } from '../datos/almacenamiento'
import { bd } from '../datos/bd'
import { leerMedios, quitarMedio } from '../datos/medios'
import type { Ajustes, Equipo, Medio } from '../datos/tipos'
import { nombrePartido } from '../logica/partidos'
import { usarUrl } from './usarUrl'

export function Galeria({ ajustes, equipo }: { ajustes: Ajustes; equipo: Pick<Equipo, 'id' | 'numero'> }) {
  const lista = useLiveQuery(() => leerMedios(bd, ajustes, equipo), [ajustes, equipo.id])
  const [abierto, setAbierto] = useState<Medio | null>(null)
  if (!lista) return null
  if (lista.length === 0) return <p className="text-lg text-suave">Sin fotos ni videos todavía.</p>
  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {lista.map((m, i) => (
          <li key={m.id}>
            <button className="relative block aspect-square w-full overflow-hidden rounded-[6px] border-2 border-borde bg-superficie"
              aria-label={`Ver ${m.tipo} ${lista.length - i}`} onClick={() => setAbierto(m)}>
              <Miniatura medio={m} />
            </button>
          </li>
        ))}
      </ul>
      {abierto && <Visor medio={abierto} alCerrar={() => setAbierto(null)} />}
    </>
  )
}

function Miniatura({ medio }: { medio: Medio }) {
  const url = usarUrl(medio.blob)
  if (medio.enlace) return <span className="grid size-full place-items-center p-1 text-lg font-semibold">Enlace de video</span>
  if (medio.tipo === 'foto') return url && <img src={url} alt="" className="size-full object-cover" />
  return (
    <>
      {url && <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />}
      <span className="absolute bottom-1 left-1 rounded bg-vino px-2 text-base font-semibold text-crema">▶ Video</span>
    </>
  )
}

function Visor({ medio, alCerrar }: { medio: Medio; alCerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null)
  const [confirmar, setConfirmar] = useState(false)
  const url = usarUrl(medio.blob)
  const partido = useLiveQuery(() => bd.partidos.get(medio.partido_id ?? ''), [medio.partido_id])
  useEffect(() => ventana.current!.showModal(), [])
  return (
    <dialog ref={ventana} onClose={alCerrar} aria-label={medio.tipo === 'foto' ? 'Foto' : 'Video'}
      className="m-auto max-h-dvh w-full max-w-3xl bg-fondo p-4 text-texto backdrop:bg-black/80">
      {medio.enlace && <a href={medio.enlace} target="_blank" rel="noopener noreferrer" className="block py-6 text-xl font-semibold break-all underline">{medio.enlace}</a>}
      {url && medio.tipo === 'foto' && <img src={url} alt="Foto del robot" className="mx-auto max-h-[68dvh] object-contain" />}
      {url && medio.tipo === 'video' && <video src={url} controls playsInline className="mx-auto max-h-[68dvh]" />}
      <p className="mt-3 text-base text-suave">
        {[partido && nombrePartido(partido), medio.autor, new Date(medio.creado_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }), medio.blob && tamano(medio.blob.size)].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-3 flex gap-2">
        {confirmar ? (
          <>
            <button className="boton flex-1 bg-superficie" onClick={() => setConfirmar(false)}>Cancelar</button>
            <button className="boton flex-1 bg-superficie text-error" onClick={() => void quitarMedio(bd, medio.id).then(alCerrar)}>Sí, borrar</button>
          </>
        ) : (
          <>
            <button className="boton flex-1 bg-superficie" onClick={() => setConfirmar(true)}>Borrar</button>
            <button className="boton boton-principal flex-1" onClick={() => ventana.current!.close()}>Cerrar</button>
          </>
        )}
      </div>
    </dialog>
  )
}
