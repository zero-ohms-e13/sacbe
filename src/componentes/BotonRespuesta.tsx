import { useRef } from 'react'
import { ficha } from '../juego/biobuzz'
import { separarTerminos } from '../logica/ficha'
import { useGlobo } from './Globo'

/** Opción de respuesta. Un toque la elige; dejar presionado o tocar "?" explica su término. */
export function BotonRespuesta({ texto, elegida, varias, alTocar }: {
  texto: string
  elegida: boolean
  varias?: boolean
  alTocar: () => void
}) {
  const { abrir } = useGlobo()
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const explico = useRef(false)
  const termino = separarTerminos(texto, ficha.terminos).find((p) => p.termino)?.termino
  const soltar = () => clearTimeout(espera.current)

  return (
    <span className="flex max-w-full flex-auto">
      <button type="button" role={varias ? 'checkbox' : 'radio'} aria-checked={elegida}
        className={`boton opcion flex-1 px-4 py-2 select-none [-webkit-touch-callout:none] ${termino ? 'rounded-r-none border-r-0' : ''}`}
        onPointerDown={(e) => {
          explico.current = false
          if (!termino) return
          const el = e.currentTarget
          espera.current = setTimeout(() => { explico.current = true; abrir(termino, el) }, 450)
        }}
        onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar}
        onContextMenu={(e) => { if (termino) e.preventDefault() }}
        onClick={() => { if (!explico.current) alTocar(); explico.current = false }}>
        {texto}
      </button>
      {termino && (
        <button type="button" aria-label={`Qué es ${termino.formas[0]}`} onClick={(e) => abrir(termino, e.currentTarget)}
          className="boton shrink-0 rounded-l-none bg-superficie px-3.5 text-acento">?</button>
      )}
    </span>
  )
}
