import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { bd } from '../datos/bd'
import { leerRobots, type Robot } from '../datos/comparar'
import type { Ajustes, Valoracion } from '../datos/tipos'
import { ordenarLista, valorar } from '../datos/valoraciones'
import { columnas } from '../logica/columnas'
import { gruposEtiquetas, marcarEtiqueta, significado, temas } from '../logica/valoracion'
import { Avisos, DichoVisto } from './DichoVisto'

/** Qué datos ayudan a poner cada estrella. */
const apoyo: Record<string, string[]> = {
  anotacion: ['ciclos', 'punteria', 'usa_flower'], autonomo: ['auto', 'auto_adaptar'], confiabilidad: ['fallas'], manejo: [], encaje: [],
}

/** Lo que solo ve el coach en el perfil de un equipo. */
export function SoloCoach({ ajustes, equipoId }: { ajustes: Ajustes; equipoId: string }) {
  const datos = useLiveQuery(() => leerRobots(bd, ajustes), [ajustes])
  const robot = datos?.lista.find((r) => r.id === equipoId)
  if (!datos || !robot) return null
  const v = robot.valoracion
  const enLista = datos.lista.filter((r) => r.valoracion?.orden).sort((a, b) => a.valoracion!.orden! - b.valoracion!.orden!).map((r) => r.id)
  const guardar = (cambio: Parameters<typeof valorar>[3]) => void valorar(bd, ajustes, equipoId, cambio)

  return (
    <>
      <h2 className="mt-12 text-3xl">Lo dicho y lo visto</h2>
      <p className="mt-1 mb-3 text-lg text-suave">Se compara desde 2 partidos vistos.</p>
      <DichoVisto temas={robot.temas} />

      <h2 className="mt-12 mb-3 text-3xl">Con nuestro robot</h2>
      <Avisos avisos={robot.avisos} conFicha={Object.keys(datos.propio.datos).length > 0} propio={datos.propio.numero} />

      <section aria-label="Mi opinión" className="mt-12">
        <h2 className="text-3xl">Mi opinión</h2>
        <p className="mt-1 text-lg text-suave">Solo se ve en modo Coach. Nunca sale en los archivos de los scouts.</p>
        {robot.visto.vistos < 2 && <p className="mt-2 text-lg font-semibold">Con poca información: {robot.visto.vistos === 1 ? '1 partido visto' : 'ningún partido visto'}.</p>}
        <div className="mt-3 grid gap-x-10 md:grid-cols-2">
          {temas.map((t) => <Estrellas key={t.id} tema={t} robot={robot} valoracion={v} guardar={guardar} />)}
        </div>
        {gruposEtiquetas.map((g) => (
          <div key={g.grupo} role="group" aria-label={g.grupo} className="mt-6">
            <h3 className="mb-2 text-xl">{g.grupo}</h3>
            <div className="flex flex-wrap gap-2">
              {g.opciones.map((o) => (
                <button key={o} role="checkbox" aria-checked={!!v?.etiquetas.includes(o)} className="boton opcion px-4"
                  onClick={() => guardar((p) => ({ etiquetas: marcarEtiqueta(p.etiquetas, o) }))}>{o}</button>
              ))}
            </div>
          </div>
        ))}
        <Notas key={equipoId} valor={v?.notas ?? ''} guardar={(notas) => guardar(() => ({ notas: notas || null }))} />
        <button className={`boton mt-5 w-full sm:w-auto ${v?.orden ? 'bg-superficie' : 'boton-principal'}`}
          onClick={() => void ordenarLista(bd, ajustes, v?.orden ? enLista.filter((x) => x !== equipoId) : [...enLista, equipoId])}>
          {v?.orden ? `Quitar de la lista de alianzas (lugar ${enLista.indexOf(equipoId) + 1})` : 'Agregar a la lista de alianzas'}
        </button>
      </section>
    </>
  )
}

function Estrellas({ tema, robot, valoracion, guardar }: {
  tema: (typeof temas)[number]; robot: Robot; valoracion?: Valoracion; guardar: (c: Parameters<typeof valorar>[3]) => void
}) {
  const n = valoracion?.estrellas[tema.id]
  const manejo = robot.visto.manejo
  const datos = tema.id === 'manejo'
    ? [manejo ? `Los scouts le pusieron ${manejo.promedio.toLocaleString('es-MX', { maximumFractionDigits: 1 })} de 5` : 'Los scouts no lo han calificado']
    : apoyo[tema.id]!.map((id) => columnas.find((c) => c.id === id)!).map((c) => `${c.titulo}: ${c.texto(robot)}`)
  return (
    <div className="border-t-2 border-borde py-4">
      <h3 className="text-xl">{tema.titulo}</h3>
      {datos.length > 0 && <p className="text-base text-suave">{datos.join(' · ')}</p>}
      <div role="radiogroup" aria-label={tema.titulo} className="mt-2 grid max-w-sm grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} role="radio" aria-checked={n === i} aria-label={`${i} ${i === 1 ? 'estrella' : 'estrellas'}`}
            className={`boton px-0 text-3xl ${n && i <= n ? 'boton-principal' : 'bg-superficie text-suave'}`}
            onClick={() => guardar((p) => {
              const { [tema.id]: previa, ...otras } = p.estrellas
              return { estrellas: previa === i ? otras : { ...otras, [tema.id]: i } }
            })}>{n && i <= n ? '★' : '☆'}</button>
        ))}
      </div>
      <p className="mt-2 text-lg">{significado(tema, n)}</p>
    </div>
  )
}

function Notas({ valor, guardar }: { valor: string; guardar: (t: string) => void }) {
  const [texto, setTexto] = useState(valor)
  return (
    <label className="mt-6 block text-xl font-semibold">Mis notas
      <textarea rows={3} maxLength={2000} value={texto} onChange={(e) => { setTexto(e.target.value); guardar(e.target.value.trim()) }}
        className="entrada mt-2 field-sizing-content min-h-24 py-3 text-lg font-normal" />
      <span className="mt-1 block text-base font-normal text-suave">Describe el robot, no a las personas.</span>
    </label>
  )
}
