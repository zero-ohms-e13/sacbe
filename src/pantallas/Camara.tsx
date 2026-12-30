import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CamaraViva } from '../componentes/CamaraViva'
import { Galeria } from '../componentes/Galeria'
import { Placa } from '../componentes/Placa'
import { bd } from '../datos/bd'
import { equiposDelEvento } from '../datos/equipos'
import { AvisoMedio, guardarArchivo, guardarEnlace, guardarFoto, guardarVideo, SEGUNDOS } from '../datos/medios'
import type { Ajustes } from '../datos/tipos'
import { nombrePartido } from '../logica/partidos'

export function Camara({ ajustes }: { ajustes: Ajustes }) {
  const [busqueda, setBusqueda] = useSearchParams()
  const numero = Number(busqueda.get('equipo'))
  const [abierta, setAbierta] = useState(false)
  const [aviso, setAviso] = useState('')
  const [conEnlace, setConEnlace] = useState(false)
  const [enlace, setEnlace] = useState('')
  const archivos = useRef<HTMLInputElement>(null)
  const datos = useLiveQuery(async () => {
    const espacio = (await bd.espacios.get(ajustes.espacio_id))!
    return { propio: (await bd.equipos.where('numero').equals(espacio.numero).first())!, lista: await equiposDelEvento(bd, ajustes), partido: await bd.partidos.get(busqueda.get('partido') ?? '') }
  }, [ajustes, busqueda])
  if (!datos) return null
  const { partido } = datos
  const encontrado = [datos.propio, ...datos.lista].find((e) => e.numero === numero)
  const equipo = encontrado && { ...encontrado, partido_id: partido?.id ?? null }

  async function guardar(tarea: Promise<void>, bien: string) {
    try {
      await tarea
      setAviso(bien)
    } catch (e) {
      setAviso(e instanceof AvisoMedio ? e.message : 'No se pudo guardar. Revisa el espacio libre del dispositivo.')
    }
  }
  async function subir(lista: File[]) {
    archivos.current!.value = ''
    const fallas: string[] = []
    for (const a of lista) {
      await guardarArchivo(bd, ajustes, equipo!, a).catch((e) => fallas.push(e instanceof AvisoMedio ? e.message : 'No hay espacio para guardar todo.'))
    }
    const bien = lista.length - fallas.length
    setAviso([bien > 0 && (bien === 1 ? 'Se guardó 1 archivo.' : `Se guardaron ${bien} archivos.`), ...new Set(fallas)].filter(Boolean).join(' '))
  }
  async function enviarEnlace(e: FormEvent) {
    e.preventDefault()
    await guardar(guardarEnlace(bd, ajustes, equipo!, enlace).then(() => { setEnlace(''); setConEnlace(false) }), 'Enlace guardado.')
  }

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Cámara</h1>
      <label className="mt-4 block text-lg font-semibold">¿De qué equipo es el robot?
        <select className="entrada mt-2" value={equipo?.numero ?? ''}
          onChange={(e) => { setBusqueda({ equipo: e.target.value }, { replace: true }); setAviso('') }}>
          <option value="" disabled>Elige un equipo</option>
          {datos.lista.map((e) => <option key={e.id} value={e.numero}>{e.numero} · {e.nombre}</option>)}
          <option value={datos.propio.numero}>{datos.propio.numero} · Nuestro robot</option>
        </select>
      </label>

      {equipo && (
        <>
          {partido && (
            <p className="mt-4 text-lg">Se guarda con <strong>{nombrePartido(partido)}</strong>. <Link to={`/partidos/${partido.id}/${equipo.numero}`} className="inline-flex min-h-11 items-center font-semibold underline">Volver al partido</Link></p>
          )}
          <p className="mt-4 max-w-prose text-lg"><strong>Pide permiso y enfoca el robot, no a las personas.</strong> Está prohibido grabar la entrevista con los jueces.</p>
          <div className="mt-4">
            {abierta ? (
              // La llave reinicia la cámara al cambiar de equipo: un video a medias se queda con su equipo.
              <CamaraViva key={equipo.id}
                alFoto={(v) => guardar(guardarFoto(bd, ajustes, equipo, v), 'Foto guardada.')}
                alVideo={(b) => guardar(guardarVideo(bd, ajustes, equipo, b), 'Video guardado.')}
                alFallar={(m) => { setAbierta(false); setAviso(m) }} />
            ) : (
              <button className="boton boton-principal min-h-20 w-full text-xl" onClick={() => { setAviso(''); setAbierta(true) }}>Abrir cámara</button>
            )}
          </div>
          <p role="status" className="mt-3 min-h-7 text-lg font-semibold">{aviso}</p>
          <input ref={archivos} type="file" multiple accept="image/*,video/*" className="sr-only" tabIndex={-1} aria-label="Fotos y videos"
            onChange={(e) => void subir([...(e.target.files ?? [])])} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="boton flex-1 bg-superficie whitespace-nowrap" onClick={() => archivos.current!.click()}>Subir de la galería</button>
            <button className="boton flex-1 bg-superficie whitespace-nowrap" aria-expanded={conEnlace} onClick={() => setConEnlace(!conEnlace)}>Guardar un enlace</button>
          </div>
          <p className="mt-2 text-base text-suave">Videos de hasta {SEGUNDOS} segundos. Los que graba la app van sin sonido.</p>
          {conEnlace && (
            <form onSubmit={(e) => void enviarEnlace(e)} className="mt-3 flex flex-wrap gap-2">
              <input aria-label="Enlace del video" type="url" autoComplete="off" placeholder="https://…" className="entrada min-w-52 flex-1" value={enlace} onChange={(e) => setEnlace(e.target.value)} />
              <button formNoValidate className="boton boton-principal">Guardar enlace</button>
            </form>
          )}
          <div className="mt-9 mb-3 flex items-center gap-3">
            <Link to={`/equipos/${equipo.numero}`} aria-label={`Ver el perfil de ${equipo.nombre}`}><Placa numero={equipo.numero} /></Link>
            <h2 className="text-2xl">Fotos y videos</h2>
          </div>
          <Galeria ajustes={ajustes} equipo={equipo} />
        </>
      )}
      {datos.lista.length === 0 && !equipo && <Link to="/equipos/agregar" className="boton mt-4 bg-superficie">Agregar equipos</Link>}
    </div>
  )
}
