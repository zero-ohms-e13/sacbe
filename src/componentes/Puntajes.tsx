import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { bd } from '../datos/bd'
import { agregarPuntaje, leerPuntajes, quitarPuntaje } from '../datos/puntajes'
import type { Ajustes, Equipo } from '../datos/tipos'
import { contextos, fuentes, maximos, revisarPuntaje, type Contexto, type Fuente } from '../logica/puntajes'
import { Opciones } from './Opciones'

const cuadros = [
  ['puntos_sin_fouls', 'Total sin fouls'], ['puntos_con_fouls', 'Total con fouls'], ['puntos_auto', 'Autónomo'], ['puntos_teleop', 'TeleOp'],
] as const
const corto: Record<Contexto, string> = { practica_solo: 'solo', practica_con_aliado: 'alianza, práctica', partido_oficial: 'alianza, partido' }

export function Puntajes({ ajustes, equipo }: { ajustes: Ajustes; equipo: Pick<Equipo, 'id' | 'numero'> }) {
  const lista = useLiveQuery(() => leerPuntajes(bd, ajustes, equipo), [ajustes, equipo.id])
  const [abierto, setAbierto] = useState(false)
  if (!lista) return null
  return (
    <div>
      {lista.length === 0 && <p className="text-lg text-suave">Sin puntajes todavía.</p>}
      {lista.length > 0 && (
        <>
          <table className="w-full max-w-3xl table-fixed text-left">
            <caption className="mb-2 text-left text-lg">Lo más alto de cada uno</caption>
            <thead>
              <tr className="border-b-2 border-borde align-bottom">
                <th className="w-[31%] py-2"><span className="sr-only">Puntaje</span></th>
                {fuentes.map((f) => <th key={f.id} scope="col" className="py-2 pr-1 text-base leading-tight">{f.texto}</th>)}
              </tr>
            </thead>
            <tbody>
              {maximos(lista).map((r) => (
                <tr key={r.texto} className="border-b-2 border-borde">
                  <th scope="row" className="py-3 pr-2 text-base leading-tight font-normal">{r.texto}</th>
                  {fuentes.map((f) => {
                    const m = r.por[f.id]
                    return (
                      <td key={f.id} className="py-2 pr-1 align-top">
                        {m ? (
                          <>
                            <span className="font-titulo text-2xl font-semibold tabular-nums">{m.puntos}</span>
                            <span className="block text-base leading-tight text-suave">{corto[m.contexto]}</span>
                          </>
                        ) : <span className="text-base text-suave">Sin dato</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 max-w-prose text-base text-suave">Con fouls incluye puntos regalados por el rival. Si dice "alianza", los hicieron entre dos robots.</p>
          <details className="mt-3 max-w-3xl">
            <summary className="flex min-h-14 cursor-pointer items-center text-lg font-semibold underline">{lista.length === 1 ? 'Ver el que está guardado' : `Ver los ${lista.length} guardados`}</summary>
            <ul>
              {lista.map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b-2 border-borde py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold">{cuadros.filter(([c]) => p[c] !== null).map(([c, t]) => `${t}: ${p[c]}`).join(' · ')}</span>
                    <span className="block text-base text-suave">
                      {[fuentes.find((f) => f.id === p.fuente)!.texto, contextos.find((c) => c.id === p.contexto)!.texto, p.autor].join(' · ')}
                    </span>
                  </span>
                  <button className="boton bg-superficie px-3" onClick={() => void quitarPuntaje(bd, p.id)}>Quitar</button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      {abierto
        ? <Formulario ajustes={ajustes} equipo={equipo} alCerrar={() => setAbierto(false)} />
        : <button className="boton mt-4 bg-superficie" onClick={() => setAbierto(true)}>Agregar puntaje</button>}
    </div>
  )
}

function Formulario({ ajustes, equipo, alCerrar }: { ajustes: Ajustes; equipo: Pick<Equipo, 'id' | 'numero'>; alCerrar: () => void }) {
  const [fuente, setFuente] = useState<Fuente>()
  const [contexto, setContexto] = useState<Contexto>()
  const [puntos, setPuntos] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!fuente) return setAviso('Elige de dónde salió el puntaje.')
    if (!contexto) return setAviso('Elige si fue solo o con aliado.')
    const n = (c: string) => (puntos[c] ? Number(puntos[c]) : null)
    const nuevo = {
      fuente, contexto, puntos_sin_fouls: n('puntos_sin_fouls'), puntos_con_fouls: n('puntos_con_fouls'),
      puntos_auto: n('puntos_auto'), puntos_teleop: n('puntos_teleop'),
    }
    const mal = revisarPuntaje(nuevo)
    if (mal) return setAviso(mal)
    try {
      await agregarPuntaje(bd, ajustes, equipo, nuevo)
      alCerrar()
    } catch {
      setAviso('No se pudo guardar. Revisa el espacio libre del dispositivo.')
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="mt-5 max-w-3xl space-y-5 border-t-2 border-borde pt-5">
      <div>
        <h3 className="mb-2 text-xl">¿De dónde salió?</h3>
        {/* Lo oficial solo existe en partidos oficiales. */}
        <Opciones etiqueta="¿De dónde salió?" valor={fuente} opciones={fuentes.map((f) => ({ valor: f.id, texto: f.texto }))}
          alCambiar={(f) => { setFuente(f); if (f === 'oficial') setContexto('partido_oficial'); setAviso('') }} />
      </div>
      <div>
        <h3 className="mb-2 text-xl">¿Cómo lo hicieron?</h3>
        <Opciones etiqueta="¿Cómo lo hicieron?" valor={contexto} opciones={contextos.map((c) => ({ valor: c.id, texto: c.texto }))}
          alCambiar={(c) => { setContexto(c); setAviso('') }} />
        {contexto && contexto !== 'practica_solo' && <p className="mt-2 text-lg">Escribe los puntos de toda la alianza.</p>}
      </div>
      <div>
        <h3 className="text-xl">Puntos</h3>
        <p className="mb-2 text-base text-suave">Llena solo los que sepas. Los fouls son puntos que regaló el rival.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {cuadros.map(([c, t]) => (
            <label key={c} className="text-lg font-semibold">{t}
              <input inputMode="numeric" autoComplete="off" value={puntos[c] ?? ''}
                onChange={(e) => { setPuntos({ ...puntos, [c]: e.target.value.replace(/\D/g, '').slice(0, 4) }); setAviso('') }}
                className="entrada mt-1 text-center font-titulo text-3xl font-semibold tabular-nums" />
            </label>
          ))}
        </div>
      </div>
      <p role="alert" className="text-lg font-semibold text-error empty:hidden">{aviso}</p>
      <div className="flex gap-2">
        <button type="button" className="boton flex-1 bg-superficie" onClick={alCerrar}>Cancelar</button>
        <button className="boton boton-principal flex-1">Guardar puntaje</button>
      </div>
    </form>
  )
}
