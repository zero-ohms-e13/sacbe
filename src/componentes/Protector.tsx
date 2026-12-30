import Dexie from 'dexie'
import { Component, useEffect, useState, type ReactNode } from 'react'

/** Si una pantalla falla, explica qué hacer en vez de dejar la app en blanco. */
export class Protector extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }
  static getDerivedStateFromError() {
    return { fallo: true }
  }
  render() {
    if (!this.state.fallo) return this.props.children
    return (
      <main className="contenido py-10">
        <h1 className="text-4xl">Esta pantalla falló</h1>
        <p className="mt-3 max-w-prose text-lg">Lo que ya guardaste sigue en el dispositivo. Vuelve al inicio e inténtalo otra vez.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {/* Carga la app de nuevo a propósito, para salir del error. */}
          <a href="/" className="boton boton-principal flex-1">Volver al inicio</a>
          <button className="boton flex-1 bg-superficie" onClick={() => location.reload()}>Intentar otra vez</button>
        </div>
      </main>
    )
  }
}

/** Avisa si algo no se guardó, por ejemplo porque se llenó el dispositivo. Por eso los toques no atrapan sus propios errores. */
export function AvisoGuardado() {
  const [aviso, setAviso] = useState(false)
  useEffect(() => {
    const alFallar = (e: PromiseRejectionEvent) => { if (e.reason instanceof Dexie.DexieError) setAviso(true) }
    addEventListener('unhandledrejection', alFallar)
    return () => removeEventListener('unhandledrejection', alFallar)
  }, [])
  if (!aviso) return null
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 border-b-2 border-error bg-superficie p-4 print:hidden">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3">
        <p className="min-w-56 flex-1 text-lg"><strong>Lo último no se guardó.</strong> Revisa el espacio libre del dispositivo y vuelve a hacerlo.</p>
        <button className="boton bg-superficie" onClick={() => setAviso(false)}>Entendido</button>
      </div>
    </div>
  )
}
