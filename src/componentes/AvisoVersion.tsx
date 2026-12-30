import { useRegisterSW } from 'virtual:pwa-register/react'

export function AvisoVersion() {
  const { needRefresh: [hayNueva, ocultar], updateServiceWorker } = useRegisterSW()
  if (!hayNueva) return null
  return (
    <div role="status" className="sticky top-0 z-10 border-b-2 border-borde bg-superficie p-4">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3">
        <p className="flex-1 basis-60">
          <strong>Hay una versión nueva.</strong> Tus datos no se borran. Si están en un partido, espera a terminar.
        </p>
        <button className="boton" onClick={() => ocultar(false)}>Después</button>
        <button className="boton boton-principal" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
      </div>
    </div>
  )
}
