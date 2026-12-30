import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { ElegirArchivo } from '../componentes/ElegirArchivo'
import { LeerQR } from '../componentes/LeerQR'
import { MostrarQR } from '../componentes/MostrarQR'
import { tamano } from '../datos/almacenamiento'
import { bd } from '../datos/bd'
import { anotarRespaldo, mediosSinGuardar } from '../datos/respaldo'
import type { Ajustes } from '../datos/tipos'
import { crearArchivo, pesoVideos } from '../intercambio/exportar'
import type { TipoArchivo } from '../intercambio/formato'
import { crearHoja } from '../intercambio/hoja'
import { AvisoArchivo, juntar, leerArchivo, type Resumen } from '../intercambio/importar'
import { aCodigos, MAX_CODIGOS } from '../intercambio/qr'
import { campos } from '../juego/biobuzz'
import { enTexto } from '../logica/texto'

type Que = TipoArchivo | 'hoja'

export function PasarDatos({ ajustes }: { ajustes: Ajustes }) {
  const coach = ajustes.modo === 'coach'
  const [recibidos, setRecibidos] = useState<{ nombre: string; resumen?: Resumen; error?: string }[]>([])
  const [leyendo, setLeyendo] = useState(false)

  async function recibir(archivos: File[]) {
    setLeyendo(true)
    const salida: typeof recibidos = []
    for (const a of archivos) {
      try {
        salida.push({ nombre: a.name, resumen: await juntar(bd, await leerArchivo(a)) })
      } catch (e) {
        salida.push({ nombre: a.name, error: e instanceof AvisoArchivo ? e.message : 'No se pudo guardar y no se cambió nada. Revisa el espacio libre del dispositivo.' })
      }
    }
    setRecibidos(salida)
    setLeyendo(false)
  }

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Pasar datos</h1>
      <div className="mt-7 grid gap-x-10 gap-y-10 md:grid-cols-2">
        <section>
          <h2 className="text-2xl">Recibir</h2>
          <p className="mt-2 mb-4 text-lg">
            {coach ? 'Elige los archivos de tus scouts, o un respaldo. Puedes elegir varios.' : 'Elige el archivo que te mandó tu coach.'} Se juntan con lo que ya tienes, sin borrar nada.
          </p>
          <ElegirArchivo etiqueta={leyendo ? 'Juntando…' : 'Elegir archivos'} ocupado={leyendo} varios principal={coach} alElegir={(a) => void recibir(a)} />
          <LeerQR ocupado={leyendo} alLeer={(a) => void recibir([a])} />
          <div role="status" className="space-y-6">
            {recibidos.map((r, i) => <Recibido key={i} {...r} />)}
          </div>
        </section>

        {coach ? (
          <>
            <Hacer ajustes={ajustes} que="respaldo" titulo="Respaldo completo" boton="Preparar respaldo"
              texto="Guarda todo, también las notas del coach. Sirve si se daña el dispositivo o cambias de tableta. No se lo mandes a los scouts." />
            <Hacer ajustes={ajustes} que="lista" titulo="Lista para scouts" boton="Preparar lista"
              texto="Los equipos y partidos, para que tus scouts empiecen con la misma lista. No lleva fichas ni notas." />
            <Hacer ajustes={ajustes} que="hoja" titulo="Hoja para Excel" boton="Preparar hoja"
              texto="Un renglón por equipo, con su ficha y sus puntajes. No sirve como respaldo." />
          </>
        ) : (
          <Hacer ajustes={ajustes} que="para_coach" titulo="Enviar al coach" boton="Preparar archivo" principal
            texto="Lleva las fichas, puntajes y fotos de este dispositivo. Si lo mandas dos veces, no se repite nada." />
        )}
      </div>

      <section className="mt-10 max-w-prose border-t-2 border-borde pt-6 text-lg">
        <h2 className="mb-2 text-2xl">Con códigos QR</h2>
        <p className="mb-6">Lo más rápido si están juntos. Un dispositivo muestra los códigos y el otro los lee con la cámara. No llevan fotos, videos ni logos.</p>
        <h2 className="mb-2 text-2xl">Con un archivo</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Prepara el archivo y guárdalo. Queda en Descargas.</li>
          <li>Abre la app Archivos, tócalo y elige Compartir → Quick Share. También sirve un cable o una memoria.</li>
          <li>En el otro dispositivo, abre Sacbé y elígelo en Recibir.</li>
        </ol>
      </section>
    </div>
  )
}

function Hacer({ ajustes, que, titulo, texto, boton, principal }: {
  ajustes: Ajustes; que: Que; titulo: string; texto: string; boton: string; principal?: boolean
}) {
  const llevaMedios = que === 'respaldo' || que === 'para_coach'
  const videos = useLiveQuery(() => (llevaMedios ? pesoVideos(bd) : { cuantos: 0, peso: 0 }), [llevaMedios])
  const [conVideos, setConVideos] = useState(true)
  const [listo, setListo] = useState<{ archivo: File; hora: string; guardado?: boolean }>()
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [qr, setQr] = useState<{ codigos: string[]; hora: string; faltan: number }>()
  const [enviado, setEnviado] = useState('')

  async function preparar() {
    setOcupado(true)
    setAviso('')
    try {
      // La hora se toma antes de leer: lo que se capture mientras tanto sigue contando como pendiente.
      const hora = new Date().toISOString()
      const { archivo, nombre } = que === 'hoja'
        ? { archivo: await crearHoja(bd, ajustes), nombre: `sacbe-equipos-${new Date().toLocaleDateString('sv')}.csv` }
        : await crearArchivo(bd, ajustes, que, conVideos)
      setListo({ archivo: new File([archivo], nombre, { type: archivo.type }), hora })
    } catch {
      setAviso('No se pudo hacer el archivo. Revisa el espacio libre o hazlo sin videos.')
    }
    setOcupado(false)
  }
  async function mostrar() {
    setOcupado(true)
    setAviso('')
    setEnviado('')
    try {
      const hora = new Date().toISOString()
      const codigos = await aCodigos((await crearArchivo(bd, ajustes, que as TipoArchivo, false, true)).archivo)
      if (codigos.length > MAX_CODIGOS) setAviso('Es demasiado para códigos QR. Usa el archivo.')
      else setQr({ codigos, hora, faltan: llevaMedios ? await mediosSinGuardar(bd, ajustes) : 0 })
    } catch {
      setAviso('No se pudieron hacer los códigos. Usa el archivo.')
    }
    setOcupado(false)
  }
  async function recibido() {
    // Con fotos o videos pendientes, el aviso de "falta enviar" se queda.
    if (llevaMedios && qr!.faltan === 0) await anotarRespaldo(bd, qr!.hora)
    setEnviado(qr!.faltan > 0 ? 'Listo. Falta mandar las fotos y videos con el archivo.' : 'Listo.')
  }
  async function anotar() {
    if (llevaMedios) await anotarRespaldo(bd, listo!.hora)
    setListo({ ...listo!, guardado: true })
  }
  function guardar() {
    const url = URL.createObjectURL(listo!.archivo)
    Object.assign(document.createElement('a'), { href: url, download: listo!.archivo.name }).click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    void anotar()
  }
  async function compartir() {
    try {
      await navigator.share({ files: [listo!.archivo] })
      await anotar()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setAviso('No se pudo compartir. Guárdalo y mándalo desde Archivos.')
    }
  }
  // Chrome en Android solo deja compartir algunos tipos de archivo; si no, queda guardarlo.
  const sePuedeCompartir = listo && navigator.canShare?.({ files: [listo.archivo] })

  return (
    <section>
      <h2 className="text-2xl">{titulo}</h2>
      <p className="mt-2 text-lg">{texto}</p>
      {!!videos?.cuantos && (
        <button type="button" role="checkbox" aria-checked={conVideos} className="boton opcion mt-4 w-full justify-start text-left"
          onClick={() => { setConVideos(!conVideos); setListo(undefined) }}>
          Incluir {videos.cuantos === 1 ? '1 video' : `${videos.cuantos} videos`} ({tamano(videos.peso)})
        </button>
      )}
      {!listo ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={`boton ${principal ? 'boton-principal' : 'bg-superficie'}`} disabled={ocupado} onClick={() => void preparar()}>
            {ocupado ? 'Preparando…' : boton}
          </button>
          {(que === 'para_coach' || que === 'lista') && <button className="boton bg-superficie" disabled={ocupado} onClick={() => void mostrar()}>Mostrar códigos QR</button>}
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-lg font-semibold break-all">{listo.archivo.name}</p>
          <p className="text-base text-suave">{tamano(listo.archivo.size)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="boton boton-principal flex-1 whitespace-nowrap" onClick={guardar}>Guardar en Descargas</button>
            {sePuedeCompartir && <button className="boton flex-1 bg-superficie" onClick={() => void compartir()}>Compartir</button>}
            <button className="boton flex-1 bg-superficie" onClick={() => setListo(undefined)}>Cerrar</button>
          </div>
          <p role="status" className="mt-3 text-lg font-semibold empty:hidden">{listo.guardado && 'Listo. Revisa que esté en Descargas.'}</p>
        </div>
      )}
      {qr && (
        <MostrarQR codigos={qr.codigos} alRecibido={() => void recibido()} alCerrar={() => setQr(undefined)}
          nota={qr.faltan > 0 ? 'Las fotos y videos no van aquí. Mándalos después con el archivo.' : undefined} />
      )}
      <p role="status" className="mt-3 text-lg font-semibold empty:hidden">{enviado}</p>
      <p role="alert" className="mt-3 text-lg font-semibold text-error empty:hidden">{aviso}</p>
    </section>
  )
}

const cuantos = (n: number, uno: string, varios: string) => (n === 0 ? null : `${n} ${n === 1 ? uno : varios}`)

function Recibido({ nombre, resumen: r, error }: { nombre: string; resumen?: Resumen; error?: string }) {
  const cambios = r && [
    cuantos(r.equipos, 'equipo nuevo', 'equipos nuevos'),
    cuantos(r.fichasNuevas, 'ficha nueva', 'fichas nuevas'),
    cuantos(r.fichasActualizadas, 'ficha actualizada', 'fichas actualizadas'),
    cuantos(r.puntajes, 'puntaje', 'puntajes'),
    cuantos(r.partidos, 'partido', 'partidos'),
    cuantos(r.observaciones, 'robot visto en partido', 'robots vistos en partidos'),
    cuantos(r.fotos, 'foto', 'fotos'),
    cuantos(r.videos, 'video', 'videos'),
    cuantos(r.contactos, 'contacto', 'contactos'),
  ].filter(Boolean)
  return (
    <div className="mt-6 border-t-2 border-borde pt-4">
      <p className="text-base break-all text-suave">{nombre}</p>
      {error && <p className="text-lg font-semibold text-error">{error}</p>}
      {r && cambios && (
        <>
          <p className="font-titulo text-xl font-semibold">{cambios.length > 0 ? cambios.join(', ') : 'Ya tenías todo. No cambió nada.'}</p>
          {r.relojAdelantado && (
            <p className="mt-2 text-lg text-error">El reloj del otro dispositivo está adelantado y sus respuestas pueden ganar por error. Activa ahí la hora automática.</p>
          )}
          {r.diferencias.length > 0 && (
            <>
              <h3 className="mt-4 text-xl">{r.diferencias.length === 1 ? '1 diferencia' : `${r.diferencias.length} diferencias`}</h3>
              <p className="text-lg">Quedó la respuesta más reciente. La otra se ve en el perfil del equipo.</p>
              <ul className="mt-2">
                {r.diferencias.map((d, i) => {
                  const campo = campos.find((c) => c.id === d.campo)
                  const texto = (v: unknown) => (campo ? enTexto(campo, v) : String(v))
                  return (
                    <li key={i} className="border-b-2 border-borde py-3 text-lg">
                      <Link to={`/equipos/${d.numero}`} className="inline-flex min-h-11 items-center font-titulo text-xl font-semibold underline">{d.numero}</Link>
                      <p className="text-base text-suave">{campo?.pregunta ?? 'Otro'}</p>
                      <p>Quedó: <strong>{texto(d.queda)}</strong></p>
                      <p>Otra respuesta: {texto(d.otra)}</p>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  )
}
