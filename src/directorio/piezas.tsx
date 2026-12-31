import { useEffect, useId, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import type { z } from 'zod'
import { conNube, ErrorClaro } from './datos'
import { erroresDe } from './esquema'

export function usarTitulo(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · Sacbé`
    return () => { document.title = 'Sacbé' }
  }, [titulo])
}

export const SinDatos = () => <p role="alert" className="contenido pt-8 text-lg">No se pudo abrir el directorio. Revisa tu internet y vuelve a intentar.</p>

/** Etiqueta, ayuda y error de un campo, unidos para los lectores de pantalla. */
export function Campo({ etiqueta, ayuda, error, children }: {
  etiqueta: string; ayuda?: string; error?: string
  children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block text-lg font-semibold">{etiqueta}</label>
      {ayuda && <p id={`${id}-ayuda`} className="text-base text-suave">{ayuda}</p>}
      <div className="mt-2">{children({ id, 'aria-invalid': !!error, 'aria-describedby': `${id}-ayuda ${id}-error` })}</div>
      <p id={`${id}-error`} className="mt-1 text-lg font-semibold text-error empty:hidden">{error}</p>
    </div>
  )
}

export function Casilla({ children, valor, alCambiar, error }: { children: ReactNode; valor: boolean; alCambiar: (v: boolean) => void; error?: string }) {
  const id = useId()
  return (
    <div>
      <label className="flex min-h-14 cursor-pointer items-start gap-3 py-2 text-lg">
        <input type="checkbox" checked={valor} aria-invalid={!!error} aria-describedby={id} onChange={(e) => alCambiar(e.target.checked)} className="mt-0.5 size-7 shrink-0 rounded-sm accent-[#590202] ring-2 ring-suave" />
        <span>{children}</span>
      </label>
      <p id={id} className="text-lg font-semibold text-error empty:hidden">{error}</p>
    </div>
  )
}

/** Formulario que revisa, manda y dice qué sigue. Sin `listo`, quien lo usa decide qué pasa después. */
export function Formulario<E extends z.ZodType>({ esquema, valores, enviar: mandar, boton, listo, children }: {
  esquema: E; valores: z.input<E>; enviar: (datos: z.output<E>) => Promise<void>; boton: string; listo?: ReactNode
  children: (errores: Record<string, string>) => ReactNode
}) {
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [estado, setEstado] = useState<'llenando' | 'enviando' | 'listo' | 'fallo'>('llenando')
  const [falla, setFalla] = useState('')
  const forma = useRef<HTMLFormElement>(null)
  const final = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (estado === 'listo') { window.scrollTo(0, 0); final.current?.focus({ preventScroll: true }) } }, [estado])
  // Lleva al primer campo con error, para no buscarlo.
  useEffect(() => { if (Object.keys(errores).length) forma.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus() }, [errores])

  async function enviar(e: SubmitEvent) {
    e.preventDefault()
    const r = esquema.safeParse(valores)
    if (!r.success) return setErrores(erroresDe(r.error))
    setErrores({})
    setEstado('enviando')
    try {
      await mandar(r.data)
      setEstado(listo ? 'listo' : 'llenando')
    } catch (x) {
      setFalla(x instanceof ErrorClaro ? x.message : 'No se pudo enviar. Revisa tu internet y vuelve a intentar; lo que escribiste sigue aquí.')
      setEstado('fallo')
    }
  }
  if (estado === 'listo') {
    return (
      <div className="max-w-prose">
        <h2 ref={final} tabIndex={-1} className="text-3xl outline-none">{conNube ? 'Lo recibimos' : 'Así se vería al enviarlo'}</h2>
        {!conNube && <p className="mt-3 text-lg font-semibold">Esto es una muestra: no se mandó a nadie y se borra al recargar la página.</p>}
        <div className="mt-3 space-y-3 text-lg">{listo}</div>
        <Link to="/directorio" className="boton boton-principal mt-6">Ver el directorio</Link>
      </div>
    )
  }
  const faltan = Object.keys(errores).length
  return (
    <form ref={forma} noValidate onSubmit={(e) => void enviar(e)} className="max-w-2xl space-y-6">
      {children(errores)}
      <p role="alert" className="text-lg font-semibold text-error empty:hidden">
        {estado === 'fallo' ? falla
          : faltan > 0 && (faltan === 1 ? 'Falta revisar 1 respuesta.' : `Falta revisar ${faltan} respuestas.`)}
      </p>
      <button disabled={estado === 'enviando'} className="boton boton-principal min-h-16 w-full text-xl">{estado === 'enviando' ? 'Enviando…' : boton}</button>
    </form>
  )
}
