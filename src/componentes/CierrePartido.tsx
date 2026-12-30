import { useState } from 'react'
import { Link } from 'react-router'
import type { Datos } from '../datos/tipos'
import { camposPartido } from '../juego/biobuzz'
import type { CampoPartido } from '../juego/biobuzz/esquemas'
import { ninguno, pendientes } from '../logica/partidos'
import type { Tocar } from '../pantallas/Tablero'
import { Pregunta } from './Pregunta'

const deCierre = ['auto_funciono', 'defensa', 'fallas', 'faltas_minor', 'faltas_major', 'manejo', 'notas']
const contados = camposPartido.filter((c) => c.id !== 'se_presento' && !deCierre.includes(c.id))
const preguntas = deCierre.map((id) => camposPartido.find((c) => c.id === id)!)

/** Al terminar: lo que no urgía y lo que quedó sin tocar. */
export function CierrePartido({ datos, tocar, alVolver, alGuardar, camara }: {
  datos: Datos; tocar: Tocar; alVolver: () => void; alGuardar: () => void; camara: string
}) {
  const [aviso, setAviso] = useState(false)
  const faltan = pendientes(datos)
  const responder = (campo: string, cambio: (previo: unknown) => unknown) => tocar('respuesta', (d) => ({ [campo]: cambio(d[campo]) }))
  const noVi = (c: CampoPartido) => tocar(c.corto, (d) => ({ no_vi: [...((d.no_vi as string[] | undefined) ?? []), c.id] }))

  if (datos.se_presento === false) {
    return (
      <div className="mx-auto max-w-xl">
        <h2 className="text-3xl">No se presentó</h2>
        <p className="mt-2 text-lg">Este partido no cuenta en sus promedios. Se muestra aparte.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="boton flex-1 bg-superficie" onClick={() => { tocar('Sí jugó', () => ({ se_presento: undefined, terminada: undefined })); alVolver() }}>Sí jugó</button>
          <button className="boton boton-principal flex-1" onClick={alGuardar}>Listo</button>
        </div>
      </div>
    )
  }

  function guardar() {
    if (faltan.length > 0) {
      setAviso(true)
      document.getElementById('faltan')?.scrollIntoView({ block: 'center' })
      return
    }
    tocar('Terminar', () => ({ terminada: true, se_presento: true }))
    alGuardar()
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="text-3xl">¿Cómo le fue?</h2>
      <p className="mt-1 mb-4 text-lg text-suave">Se guarda solo con cada toque.</p>
      {preguntas.map((c) => <Pregunta key={c.id} campo={c} datos={datos} responder={responder} />)}

      <details className="border-t-2 border-borde">
        <summary className="flex min-h-16 cursor-pointer items-center font-titulo text-xl font-semibold text-titulo underline">Corregir lo que contaste</summary>
        {contados.map((c) => <Pregunta key={c.id} campo={c} datos={datos} responder={responder} />)}
      </details>

      <section id="faltan" aria-label="Lo que no tocaste" className="border-t-2 border-borde pt-6">
        {faltan.length > 0 && (
          <>
            <h2 className="text-2xl">Esto no lo tocaste</h2>
            <p className="mt-1 text-lg">Si no lo hizo, dilo. Si no lo viste, no cuenta en su promedio.</p>
            <ul className="mt-3">
              {faltan.map((c) => (
                <li key={c.id} data-falta={c.id} className="flex flex-wrap items-center gap-2 border-t-2 border-borde py-2">
                  <span className="min-w-40 flex-1 text-lg font-semibold">{c.corto}</span>
                  <span className="flex flex-auto gap-2 sm:flex-none">
                    <button className="boton flex-1 bg-superficie px-3 whitespace-nowrap" onClick={() => tocar(c.corto, () => ({ [c.id]: ninguno(c) }))}>{c.al_cerrar}</button>
                    <button className="boton flex-1 bg-superficie px-3 whitespace-nowrap" onClick={() => noVi(c)}>No lo vi</button>
                  </span>
                </li>
              ))}
            </ul>
            <button className="boton mt-3 w-full bg-superficie"
              onClick={() => tocar('Todo lo demás', (d) => Object.fromEntries(pendientes(d).map((c) => [c.id, ninguno(c)])))}>Todo lo demás: ninguno</button>
          </>
        )}
        <p role="alert" className="mt-3 text-lg font-semibold text-error empty:hidden">
          {aviso && faltan.length > 0 && (faltan.length === 1 ? 'Falta contestar 1 cosa.' : `Falta contestar ${faltan.length} cosas.`)}
        </p>
      </section>

      <button className="boton boton-principal mt-6 min-h-16 w-full text-xl" onClick={guardar}>Guardar y terminar</button>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="boton flex-1 bg-superficie whitespace-nowrap" onClick={alVolver}>Volver al tablero</button>
        <Link to={camara} className="boton flex-1 bg-superficie whitespace-nowrap">Foto o video</Link>
      </div>
    </div>
  )
}
