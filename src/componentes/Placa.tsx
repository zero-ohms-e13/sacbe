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

/** Logo público del equipo. Siempre sobre blanco, para no alterar sus colores. */
export function Logo({ blob, nombre, grande = false }: { blob: Blob | null; nombre: string; grande?: boolean }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  const lado = grande ? 'size-20' : 'size-12'
  if (!url) return null
  return <img src={url} alt={`Logo de ${nombre}`} className={`rounded-[6px] ${lado} shrink-0 bg-white object-contain p-1`} />
}
