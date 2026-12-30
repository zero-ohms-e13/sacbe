import { useRef, useState } from 'react'
import { bd } from '../datos/bd'
import { prepararLogo } from '../datos/logos'
import type { Equipo } from '../datos/tipos'

export function SubirLogo({ equipo }: { equipo: Equipo }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState('')

  async function elegir(archivo: File | undefined) {
    if (!archivo) return
    try {
      const logo_blob = await prepararLogo(archivo)
      const ahora = new Date().toISOString()
      await bd.equipos.update(equipo.id, { logo_blob, 'horas.logo_blob': ahora, actualizado_at: ahora })
      setAviso('Logo guardado.')
    } catch {
      setAviso('No se pudo abrir esa imagen. Prueba con un PNG, JPG o SVG.')
    }
    entrada.current!.value = '' // permite elegir el mismo archivo otra vez
  }

  return (
    <div>
      <input ref={entrada} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Archivo del logo"
        onChange={(e) => void elegir(e.target.files?.[0])} />
      <button className="boton bg-superficie" onClick={() => entrada.current!.click()}>
        {equipo.logo_blob || equipo.logo_ruta ? 'Cambiar logo' : 'Agregar logo'}
      </button>
      <p className="mt-2 text-base text-suave">Solo el logo del equipo, sin fotos de personas.</p>
      <p role="status" className="mt-1 text-lg font-semibold empty:hidden">{aviso}</p>
    </div>
  )
}
