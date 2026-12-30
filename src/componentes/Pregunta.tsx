import { useId, useState } from 'react'
import type { Campo } from '../juego/biobuzz/esquemas'
import { alternar, contestado, convertir, leerNumero } from '../logica/ficha'
import { BotonRespuesta } from './BotonRespuesta'
import { ConTerminos } from './Globo'
import { MapaCampo } from './MapaCampo'

/** Sirve para la ficha y para lo que se anota de un partido. */
type CampoPregunta = Omit<Campo, 'nivel' | 'origen' | 'mostrar_si'>
type Responder = (campo: string, cambio: (previo: unknown) => unknown) => void

/** Una pregunta de la ficha, dibujada según su tipo. Guarda con cada toque. */
export function Pregunta({ campo, datos, responder }: { campo: CampoPregunta; datos: Record<string, unknown>; responder: Responder }) {
  const id = useId()
  const valor = datos[campo.id]
  const lista = Array.isArray(valor) ? (valor as string[]) : []
  const varias = campo.tipo === 'varias' || campo.tipo === 'mapa'
  const cambiar = (cambio: (previo: unknown) => unknown) => responder(campo.id, cambio)
  // Tocar otra vez la opción elegida la quita.
  const elegir = (v: unknown) => cambiar((previo) => (previo === v ? undefined : v))
  const marcar = (o: string) => cambiar((p) => alternar(Array.isArray(p) ? p : [], o, campo.exclusiva))
  const conBotones = campo.tipo === 'numero' && campo.max !== undefined && campo.max <= 8 && !campo.unidades
  const escrita = campo.tipo === 'texto_largo' || (campo.tipo === 'numero' && !conBotones)
  const etiquetas = { 'aria-labelledby': `${id}-p`, 'aria-describedby': campo.ayuda ? `${id}-a` : undefined }

  return (
    <div className="border-t-2 border-borde py-6" data-pregunta={campo.id}>
      <h3 id={`${id}-p`} className="flex items-baseline gap-2 text-xl">
        <span aria-hidden="true" className={`w-4 shrink-0 ${contestado(valor) ? 'text-acento' : 'text-borde'}`}>{contestado(valor) ? '✓' : '○'}</span>
        <span><ConTerminos texto={campo.pregunta} /></span>
      </h3>
      {campo.ayuda && <p id={`${id}-a`} className="mt-1 pl-6 text-base text-suave">{campo.ayuda}</p>}
      <div className="mt-3" {...(!escrita && { role: varias ? 'group' : 'radiogroup', ...etiquetas })}>
        {campo.opciones && (
          <div className="flex flex-wrap gap-2">
            {campo.opciones.map((o) => (
              <BotonRespuesta key={o} texto={o} varias={varias} elegida={varias ? lista.includes(o) : valor === o}
                alTocar={() => (varias ? marcar(o) : elegir(o))} />
            ))}
          </div>
        )}
        {campo.tipo === 'si_no' && (
          <div className="flex max-w-md gap-2">
            {[true, false].map((v) => (
              <BotonRespuesta key={String(v)} texto={v ? 'Sí' : 'No'} elegida={valor === v} alTocar={() => elegir(v)} />
            ))}
          </div>
        )}
        {conBotones && (
          <div className="grid max-w-xl grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))] gap-2">
            {Array.from({ length: campo.max! - (campo.min ?? 0) + 1 }, (_, i) => i + (campo.min ?? 0)).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={valor === n} onClick={() => elegir(n)}
                className="boton opcion px-0 text-xl tabular-nums before:hidden">{n}</button>
            ))}
          </div>
        )}
        {campo.tipo === 'mapa' && <MapaCampo elegidos={lista} alTocar={marcar} />}
      </div>
      {campo.tipo === 'numero' && !conBotones && (campo.unidades || campo.teclado
        ? <NumeroEscrito campo={campo} valor={valor} guardar={(v) => cambiar(() => v)} etiquetas={etiquetas} />
        : <Contador campo={campo} valor={valor} cambiar={cambiar} etiquetas={etiquetas} />)}
      {campo.tipo === 'texto_largo' && <Texto valor={valor} guardar={(v) => cambiar(() => v)} etiquetas={etiquetas} largo />}
      {(valor === 'Otro' || lista.includes('Otro')) && (
        <label className="mt-3 block text-lg font-semibold">
          ¿Cuál otro?
          <Texto valor={datos[`${campo.id}_otro`]} guardar={(v) => responder(`${campo.id}_otro`, () => v)} />
        </label>
      )}
    </div>
  )
}

type Etiquetas = Record<string, string | undefined>

function Texto({ valor, guardar, etiquetas, largo }: {
  valor: unknown; guardar: (v: string) => void; etiquetas?: Etiquetas; largo?: boolean
}) {
  const [texto, setTexto] = useState(typeof valor === 'string' ? valor : '')
  const props = {
    value: texto, autoComplete: 'off', ...etiquetas,
    onChange: (e: { target: { value: string } }) => { setTexto(e.target.value); guardar(e.target.value.trim()) },
  }
  return largo
    ? <textarea rows={2} className="entrada field-sizing-content min-h-24 py-3 text-lg" {...props} />
    : <input className="entrada mt-2" {...props} />
}

/** −  número  +. Vacío no es 0: el primer toque en − guarda 0. */
function Contador({ campo, valor, cambiar, etiquetas }: {
  campo: CampoPregunta; valor: unknown; cambiar: (c: (p: unknown) => unknown) => void; etiquetas: Etiquetas
}) {
  const minimo = campo.min ?? 0
  const mover = (paso: number) => cambiar((p) => (typeof p === 'number' ? Math.max(p + paso, minimo) : Math.max(paso, minimo)))
  return (
    <div className="flex max-w-xs gap-2">
      <button type="button" className="boton w-16 shrink-0 bg-superficie text-3xl" aria-label="Uno menos" onClick={() => mover(-1)}>−</button>
      <input inputMode="numeric" autoComplete="off" value={typeof valor === 'number' ? valor : ''} placeholder="–" {...etiquetas}
        onChange={(e) => { const t = e.target.value.replace(/\D/g, '').slice(0, 3); cambiar(() => (t ? Number(t) : undefined)) }}
        className="entrada text-center font-titulo text-3xl font-semibold tabular-nums" />
      <button type="button" className="boton w-16 shrink-0 bg-superficie text-3xl" aria-label="Uno más" onClick={() => mover(1)}>+</button>
    </div>
  )
}

function NumeroEscrito({ campo, valor, guardar, etiquetas }: {
  campo: CampoPregunta; valor: unknown; guardar: (v: number | undefined) => void; etiquetas: Etiquetas
}) {
  const [texto, setTexto] = useState(typeof valor === 'number' ? String(valor) : '')
  const [unidad, setUnidad] = useState(campo.unidades?.[0])
  const [error, setError] = useState<string>()
  function leer(t: string, u: string | undefined) {
    const r = leerNumero(t, campo)
    setError(r.error)
    // Lo que no se entiende no se guarda, y tampoco deja el número anterior como si fuera bueno.
    guardar(r.valor === undefined ? undefined : u ? convertir(r.valor, u) : r.valor)
  }
  return (
    <>
      <div className="flex max-w-lg flex-wrap items-center gap-2">
        <input inputMode="decimal" autoComplete="off" maxLength={8} value={texto} aria-invalid={!!error} {...etiquetas}
          onChange={(e) => { setTexto(e.target.value); leer(e.target.value, unidad) }}
          className="entrada w-36! font-titulo text-2xl font-semibold tabular-nums" />
        {campo.unidades?.length === 1 && <span className="text-xl">{unidad === 's' ? 'segundos' : unidad}</span>}
        {(campo.unidades?.length ?? 0) > 1 && (
          <div role="radiogroup" aria-label="Unidad" className="flex gap-2">
            {campo.unidades!.map((u) => (
              <button key={u} type="button" role="radio" aria-checked={unidad === u} className="boton opcion px-3 before:hidden"
                onClick={() => { setUnidad(u); leer(texto, u) }}>{u}</button>
            ))}
          </div>
        )}
      </div>
      <p role="alert" className="mt-2 text-lg font-semibold text-error empty:hidden">{error}</p>
    </>
  )
}
