// Los datos de un equipo: los llena el equipo al registrarse y los corrige un administrador.
import { useRef, useState } from 'react'
import { Logo } from '../componentes/Placa'
import { prepararLogo } from '../datos/logos'
import { canales, listaCanales, reservados, type Canal } from './esquema'
import { estadosMexico } from './estados'
import { Campo, Casilla } from './piezas'

export const valoresVacios = {
  nombre: '', estado: '', ciudad: '', escuela: '', anio_rookie: '', descripcion: '', acepta_mentoria: false,
  correo: '', redes: {} as Partial<Record<Canal, string>>, publicos: [] as Canal[], logo: null as string | null,
}
type Valores = typeof valoresVacios
interface Props { valores: Valores; poner: (c: Partial<Valores>) => void; errores: Record<string, string> }

const enTexto = (b: Blob) => new Promise<string>((bien, mal) => {
  const r = new FileReader()
  r.onload = () => bien(r.result as string)
  r.onerror = () => mal(r.error)
  r.readAsDataURL(b)
})

/** `pais` es el id del catálogo: en México el estado se elige de una lista. */
export function CamposEquipo({ pais, valores: v, poner, errores }: Props & { pais: string }) {
  const [avisoLogo, setAvisoLogo] = useState('')
  const archivo = useRef<HTMLInputElement>(null)
  async function elegirLogo(f: File | undefined) {
    if (!f) return
    try {
      poner({ logo: await enTexto(await prepararLogo(f)) })
      setAvisoLogo('')
    } catch {
      setAvisoLogo('No se pudo abrir esa imagen. Prueba con un PNG, JPG o SVG.')
    }
    archivo.current!.value = ''
  }
  return (
    <>
      <Campo etiqueta="Nombre del equipo" error={errores.nombre}>
        {(p) => <input {...p} autoComplete="off" className="entrada" value={v.nombre} onChange={(e) => poner({ nombre: e.target.value })} />}
      </Campo>
      <div className="grid gap-6 sm:grid-cols-2">
        <Campo etiqueta="Estado" error={errores.estado}>
          {(p) => pais === 'mexico' ? (
            <select {...p} className="entrada" value={v.estado} onChange={(e) => poner({ estado: e.target.value })}>
              <option value="">Sin elegir</option>
              {Object.values(estadosMexico).map((x) => <option key={x}>{x}</option>)}
            </select>
          ) : <input {...p} autoComplete="off" className="entrada" value={v.estado} onChange={(e) => poner({ estado: e.target.value })} />}
        </Campo>
        <Campo etiqueta="Ciudad" error={errores.ciudad}>
          {(p) => <input {...p} autoComplete="off" className="entrada" value={v.ciudad} onChange={(e) => poner({ ciudad: e.target.value })} />}
        </Campo>
        <Campo etiqueta="Escuela (opcional)" error={errores.escuela}>
          {(p) => <input {...p} autoComplete="off" className="entrada" value={v.escuela} onChange={(e) => poner({ escuela: e.target.value })} />}
        </Campo>
        <Campo etiqueta="Año en que empezaron (opcional)" error={errores.anio_rookie}>
          {(p) => <input {...p} inputMode="numeric" maxLength={4} autoComplete="off" className="entrada" value={v.anio_rookie} onChange={(e) => poner({ anio_rookie: e.target.value })} />}
        </Campo>
      </div>
      <Campo etiqueta="Sobre el equipo (opcional)" ayuda="Qué hacen bien y en qué pueden ayudar. Sin nombres ni teléfonos de personas." error={errores.descripcion}>
        {(p) => <textarea {...p} rows={4} className="entrada py-3" value={v.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} />}
      </Campo>
      <div>
        <h3 className="text-lg font-semibold">Logo (opcional)</h3>
        <p className="text-base text-suave">Solo el logo del equipo, sin fotos de personas.</p>
        <input ref={archivo} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Archivo del logo" onChange={(e) => void elegirLogo(e.target.files?.[0])} />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Logo ruta={v.logo} nombre={v.nombre || 'tu equipo'} grande />
          <button type="button" className="boton bg-superficie" onClick={() => archivo.current!.click()}>{v.logo ? 'Cambiar logo' : 'Agregar logo'}</button>
          {v.logo && <button type="button" className="boton bg-superficie" onClick={() => poner({ logo: null })}>Quitar</button>}
        </div>
        <p role="alert" className="mt-1 text-lg font-semibold text-error empty:hidden">{avisoLogo || errores.logo}</p>
      </div>
    </>
  )
}

export function CamposContacto({ valores: v, poner, errores }: Props) {
  const publico = (c: Canal) => v.publicos.includes(c)
  const publicar = (c: Canal, si: boolean) => poner({ publicos: si ? [...v.publicos, c] : v.publicos.filter((x) => x !== c) })
  return (
    <>
      {listaCanales.map((c) => (
        <div key={c}>
          <Campo etiqueta={canales[c] + (c === 'correo' ? '' : ' (opcional)')} ayuda={c === 'correo' ? 'Aquí confirmamos el registro.' : undefined} error={errores[c]}>
            {(p) => <input {...p} type={c === 'correo' ? 'email' : 'text'} autoComplete="off" autoCapitalize="none" className="entrada" value={(c === 'correo' ? v.correo : v.redes[c]) ?? ''}
              onChange={(e) => poner(c === 'correo' ? { correo: e.target.value } : { redes: { ...v.redes, [c]: e.target.value } })} />}
          </Campo>
          {reservados.includes(c) && (
            <Casilla valor={publico(c)} alCambiar={(si) => publicar(c, si)}>Mostrarlo en el directorio. Si no lo marcas, no se publica.</Casilla>
          )}
        </div>
      ))}
    </>
  )
}
