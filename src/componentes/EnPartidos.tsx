import { useLiveQuery } from 'dexie-react-hooks'
import { bd } from '../datos/bd'
import { elegirPrincipal, vistosDe, type PartidoVisto } from '../datos/partidos'
import type { Ajustes, Observacion } from '../datos/tipos'
import { camposPartido } from '../juego/biobuzz'
import { contestado } from '../logica/ficha'
import { nombrePartido, promedios, type Media, type Veces } from '../logica/partidos'
import { enTexto } from '../logica/texto'
import { ConTerminos } from './Globo'

const en = (n: number) => `en ${n} ${n === 1 ? 'partido' : 'partidos'}`
const uno = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 1 })
const deMedia = (m: Media | null, conMaximo = true) => m && [uno(m.promedio), `promedio ${en(m.partidos)}${conMaximo ? `, máximo ${m.maximo}` : ''}`]
const deVeces = (v: Veces | null) => v && [`${v.si} de ${v.partidos}`, v.partidos === 1 ? 'partido' : 'partidos']

/** Lo que vimos de un robot en la cancha. Cada número dice en cuántos partidos se basa. */
export function EnPartidos({ ajustes, equipoId }: { ajustes: Ajustes; equipoId: string }) {
  const vistos = useLiveQuery(() => vistosDe(bd, ajustes, equipoId), [ajustes, equipoId])
  if (!vistos) return null
  if (vistos.length === 0) return <p className="text-lg text-suave">Todavía nadie lo observa en un partido.</p>
  const p = promedios(vistos.map((v) => v.observaciones[0]!))
  const datos: [string, (string | null)[] | null][] = [
    ['Ciclos por partido', deMedia(p.ciclos)],
    ['Ciclos en TeleOp', deMedia(p.ciclosTeleop)],
    ['Ciclos en AUTO', deMedia(p.ciclosAuto)],
    ['Puntería', p.punteria && [`${Math.round((p.punteria.dentro / p.punteria.lanzadas) * 100)} %`, `${p.punteria.dentro} de ${p.punteria.lanzadas} pelotas ${en(p.punteria.partidos)}`]],
    ['Autónomo completo', deVeces(p.autoCompleto)],
    ['LEAVE en AUTO', deVeces(p.leave)],
    ['PARK en AUTO', deVeces(p.parkAuto)],
    ['Usó la FLOWER', deVeces(p.flower)],
    ['PARK al final', deVeces(p.parkFinal)],
    ['Tuvo alguna falla', deVeces(p.fallas)],
    ['Hizo defensa', deVeces(p.defensa)],
    ['Faltas MINOR', deMedia(p.faltasMinor, false)],
    ['Faltas MAJOR', deMedia(p.faltasMajor, false)],
    ['Manejo, de 1 a 5', deMedia(p.manejo, false)],
  ]
  const aparte = [
    p.noSePresento > 0 && `No se presentó a ${p.noSePresento}.`,
    p.sinTerminar > 0 && `${p.sinTerminar} sin terminar, no ${p.sinTerminar === 1 ? 'cuenta' : 'cuentan'}.`,
  ].filter(Boolean)
  return (
    <div>
      <p className="text-lg"><strong>{p.vistos === 1 ? '1 partido visto' : `${p.vistos} partidos vistos`}.</strong> {aparte.join(' ')}</p>
      {p.vistos > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-x-6 md:grid-cols-3">
          {datos.map(([t, v]) => (
            <div key={t} className="border-t-2 border-borde py-3">
              <dt className="text-base text-suave"><ConTerminos texto={t} /></dt>
              {v ? (
                <dd>
                  <span className="font-titulo text-3xl font-semibold tabular-nums">{v[0]}</span>
                  <span className="block text-base leading-tight">{v[1]}</span>
                </dd>
              ) : <dd className="text-lg text-suave italic">No lo vimos</dd>}
            </div>
          ))}
        </dl>
      )}
      <h3 className="mt-6 text-2xl">Partido por partido</h3>
      <ul className="mt-2">{vistos.map((v) => <Visto key={v.partido.id} visto={v} coach={ajustes.modo === 'coach'} />)}</ul>
    </div>
  )
}

function Visto({ visto: { partido, observaciones }, coach }: { visto: PartidoVisto; coach: boolean }) {
  const principal = observaciones[0]!
  const d = principal.datos
  const varias = observaciones.length > 1
  const resumen = d.se_presento === false ? 'No se presentó' : [
    d.terminada !== true && 'Sin terminar',
    (contestado(d.auto_ciclos) || contestado(d.teleop_ciclos)) && `${Number(d.auto_ciclos ?? 0) + Number(d.teleop_ciclos ?? 0)} ciclos`,
    contestado(d.pelotas_lanzadas) && `${d.pelotas_dentro ?? 0} de ${d.pelotas_lanzadas} dentro`,
  ].filter(Boolean).join(' · ')
  const valor = (o: Observacion, id: string) => {
    const c = camposPartido.find((x) => x.id === id)!
    return contestado(o.datos[id]) ? enTexto(c, o.datos[id]) : 'No lo vio'
  }
  const filas = camposPartido.filter((c) => observaciones.some((o) => contestado(o.datos[c.id])))
  return (
    <li className="border-t-2 border-borde">
      <details>
        <summary className="flex min-h-16 cursor-pointer flex-wrap items-center gap-x-4 py-2">
          <span className="font-titulo text-xl font-semibold underline">{nombrePartido(partido)}</span>
          <span className="text-lg">{resumen}</span>
          {varias && <span className="w-full text-base text-suave">{observaciones.length} observaciones · principal: {principal.autor}</span>}
        </summary>
        <div className="overflow-x-auto pb-4">
          <table className="w-full max-w-3xl text-left">
            <thead>
              <tr className="align-bottom">
                <th><span className="sr-only">Dato</span></th>
                {observaciones.map((o, i) => <th key={o.id} scope="col" className="py-2 pl-3 text-base">{o.autor}{varias && i === 0 && ' (principal)'}</th>)}
              </tr>
            </thead>
            <tbody>
              {filas.map((c) => {
                const distinto = varias && new Set(observaciones.map((o) => JSON.stringify(o.datos[c.id]))).size > 1
                return (
                  <tr key={c.id} className="border-t-2 border-borde align-top">
                    <th scope="row" className="py-2 text-base font-normal text-suave">{c.corto}{distinto && ' (distinto)'}</th>
                    {observaciones.map((o) => <td key={o.id} className={`py-2 pl-3 text-lg break-words ${distinto ? 'font-semibold' : ''}`}>{valor(o, c.id)}</td>)}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {coach && varias && (
            <div className="mt-3 flex flex-wrap gap-2">
              {observaciones.slice(1).map((o) => (
                <button key={o.id} className="boton bg-superficie" onClick={() => void elegirPrincipal(bd, o.id)}>Usar la de {o.autor}</button>
              ))}
            </div>
          )}
        </div>
      </details>
    </li>
  )
}
