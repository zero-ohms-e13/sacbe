import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ficha } from '../juego/biobuzz'
import type { Termino } from '../juego/biobuzz/esquemas'
import { separarTerminos } from '../logica/ficha'

interface Abierto { termino: Termino; x: number; y: number; arriba: boolean }
const Contexto = createContext<{ abrir: (t: Termino, el: Element) => void; cerrar: () => void }>(null!)
export const useGlobo = () => use(Contexto)

/** Globo que explica un término. Se cierra al tocar fuera, con Escape o al mover la página. */
export function ProveedorGlobo({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState<Abierto | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const cerrar = useCallback(() => setAbierto(null), [])
  const abrir = useCallback((termino: Termino, el: Element) => {
    const r = el.getBoundingClientRect()
    const ancho = Math.min(352, innerWidth - 32)
    const arriba = r.bottom + 190 > innerHeight && r.top > 190
    setAbierto({
      termino, arriba, x: Math.min(Math.max(r.left, 16), innerWidth - ancho - 16), y: arriba ? innerHeight - r.top + 8 : r.bottom + 8,
    })
  }, [])
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: Event) => { if (!caja.current?.contains(e.target as Node)) cerrar() }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar() }
    // Un movimiento chico de la página no lo cierra.
    const inicio = scrollY
    const mover = () => { if (Math.abs(scrollY - inicio) > 40) cerrar() }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    addEventListener('scroll', mover, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
      removeEventListener('scroll', mover)
    }
  }, [abierto, cerrar])
  const valor = useMemo(() => ({ abrir, cerrar }), [abrir, cerrar])

  return (
    <Contexto value={valor}>
      {children}
      <div role="status">
        {abierto && (
          <div ref={caja} data-globo style={{ left: abierto.x, [abierto.arriba ? 'bottom' : 'top']: abierto.y }}
            className="fixed z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border-2 border-crema bg-vino p-4 text-crema shadow-xl">
            <p className="font-titulo text-xl font-semibold">{abierto.termino.formas[0]}</p>
            <p className="mt-1 text-lg leading-snug">{abierto.termino.explicacion}</p>
          </div>
        )}
      </div>
    </Contexto>
  )
}

/** Texto con sus términos subrayados con puntos. Al tocarlos se abre la explicación. */
export function ConTerminos({ texto }: { texto: string }) {
  const { abrir, cerrar } = useGlobo()
  return separarTerminos(texto, ficha.terminos).map((p, i) =>
    p.termino ? (
      <button key={i} type="button" data-termino aria-label={`${p.texto}: qué significa`}
        className="-my-2 cursor-help py-2 underline decoration-acento decoration-dotted decoration-[3px] underline-offset-4"
        onClick={(e) => abrir(p.termino!, e.currentTarget)}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') abrir(p.termino!, e.currentTarget) }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') cerrar() }}>
        {p.texto}
      </button>
    ) : p.texto)
}
