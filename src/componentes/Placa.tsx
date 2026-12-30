import { useEffect, useState } from 'react'

/** Número de equipo como la placa que lleva el robot. */
export function Placa({ numero, clara = false, grande = false }: { numero: number; clara?: boolean; grande?: boolean }) {
  return (
    <span className={`bisel inline-grid shrink-0 place-items-center font-titulo font-semibold tabular-nums
      ${clara ? 'bg-crema text-vino' : 'border-2 border-(--placa-borde) bg-vino text-crema'}
      ${grande ? 'min-w-32 px-4 py-1 text-4xl' : 'min-w-[5.25rem] px-2 py-1.5 text-2xl'}`}>
      {numero}
    </span>
  )
}

/** Logo del equipo, siempre sobre blanco para no alterar sus colores. El que se agrega a mano va primero. */
export function Logo({ blob, ruta, nombre, grande = false }: {
  blob?: Blob | null
  ruta?: string | null
  nombre: string
  grande?: boolean
}) {
  const [local, setLocal] = useState<string>()
  const [roto, setRoto] = useState<string>()
  useEffect(() => {
    if (!blob) return setLocal(undefined)
    const u = URL.createObjectURL(blob)
    setLocal(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  const url = blob ? local : ruta
  if (!url || url === roto) return null
  return (
    <img src={url} alt={`Logo de ${nombre}`} loading="lazy" onError={() => setRoto(url)}
      className={`${grande ? 'size-20' : 'size-12'} shrink-0 rounded-[6px] bg-white object-contain p-1`} />
  )
}

/**
 * Logo oficial de FTC, sin cambios y siempre junto al nombre y número de un equipo registrado.
 * FIRST da una versión para fondos oscuros y otra para claros; no se intercambian.
 */
export function LogoFTC({ sobreVino = false }: { sobreVino?: boolean }) {
  if (sobreVino) return <img src="/logo-ftc-oscuro.png" alt="FIRST Tech Challenge" className="w-32 shrink-0 md:w-44" />
  return (
    <>
      <img src="/logo-ftc.png" alt="FIRST Tech Challenge" className="w-56 oscuro:hidden" />
      <img src="/logo-ftc-oscuro.png" alt="FIRST Tech Challenge" className="hidden w-56 oscuro:block" />
    </>
  )
}
