import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Logo } from '../componentes/Placa'
import { SelectorPais } from '../componentes/SelectorPais'
import { usarCatalogo, usarPaises } from '../componentes/usarCatalogo'
import { prepararLogo } from '../datos/logos'
import { usarDirectorio } from './datos'
import { canales, esquemaRegistro, listaCanales, reservados, type Canal } from './esquema'
import { estadosMexico, nombreEstado } from './estados'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'

const enTexto = (b: Blob) => new Promise<string>((bien, mal) => {
  const r = new FileReader()
  r.onload = () => bien(r.result as string)
  r.onerror = () => mal(r.error)
  r.readAsDataURL(b)
})

export function Registro() {
  usarTitulo('Registrar equipo')
  const [pais, setPais] = useState('mexico')
  const [v, setV] = useState({
    numero: '', nombre: '', estado: '', ciudad: '', escuela: '', anio_rookie: '', descripcion: '', acepta_mentoria: false,
    correo: '', redes: {} as Partial<Record<Canal, string>>, publicos: [] as Canal[], logo: null as string | null, adulto: false, autoriza: false,
  })
  const poner = (c: Partial<typeof v>) => setV((x) => ({ ...x, ...c }))
  const [avisoLogo, setAvisoLogo] = useState('')
  const archivo = useRef<HTMLInputElement>(null)
  const nombrePais = usarPaises()?.paises.find((p) => p.id === pais)?.nombre ?? (pais === 'mexico' ? 'México' : '')
  const deCatalogo = usarCatalogo(pais)?.equipos.find((e) => e.numero === Number(v.numero))
  const yaEsta = usarDirectorio()?.equipos.find((e) => e.numero === Number(v.numero))
  const usado = deCatalogo && v.nombre === deCatalogo.nombre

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
  const publico = (c: Canal) => v.publicos.includes(c)
  const publicar = (c: Canal, si: boolean) => poner({ publicos: si ? [...v.publicos, c] : v.publicos.filter((x) => x !== c) })

  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Registrar equipo</h1>
      <p className="mt-2 max-w-prose text-lg">Lo llena un adulto del equipo. Un administrador lo revisa antes de publicarlo, y pueden pedir la baja cuando quieran.</p>
      <div className="mt-8">
        <Formulario esquema={esquemaRegistro} valores={{ ...v, pais: nombrePais }} boton="Enviar registro" solicitud={(datos) => ({ tipo: 'publicar', datos })}
          listo={<ol className="list-decimal space-y-2 pl-6"><li>Escribimos al correo del equipo para confirmar.</li><li>Un administrador revisa los datos.</li><li>El equipo aparece en el directorio.</li></ol>}>
          {(errores) => (
            <>
              <fieldset className="space-y-6">
                <legend className="mb-3 font-titulo text-2xl font-semibold text-titulo">El equipo</legend>
                <Campo etiqueta="Número de equipo" error={errores.numero}>
                  {(p) => <input {...p} inputMode="numeric" maxLength={5} autoComplete="off" className="entrada max-w-48 text-center font-titulo text-3xl font-semibold tabular-nums" value={v.numero} onChange={(e) => poner({ numero: e.target.value.replace(/\D/g, '') })} />}
                </Campo>
                <div>
                  <h3 className="mb-2 text-lg font-semibold">País</h3>
                  <SelectorPais valor={pais} alCambiar={(x) => { setPais(x); poner({ estado: '' }) }} />
                </div>
                <div role="status" className="empty:hidden">
                  {yaEsta ? (
                    <p className="text-lg font-semibold">El {yaEsta.numero} ya está en el directorio. <Link className="underline" to={`/directorio/${yaEsta.numero}/cambio`}>Corregir sus datos</Link></p>
                  ) : deCatalogo && !usado && (
                    <div className="bisel border-2 border-borde bg-superficie p-4">
                      <p className="text-lg">En los datos públicos de FTC aparece <strong>{deCatalogo.nombre}</strong>{deCatalogo.ciudad && `, de ${deCatalogo.ciudad}`}.</p>
                      <button type="button" className="boton mt-3 bg-superficie" onClick={() => poner({
                        nombre: deCatalogo.nombre, ciudad: deCatalogo.ciudad ?? '', escuela: deCatalogo.escuela ?? '',
                        estado: pais === 'mexico' ? nombreEstado(deCatalogo.estado) : deCatalogo.estado ?? '', anio_rookie: String(deCatalogo.anio_rookie ?? ''),
                      })}>Usar estos datos</button>
                    </div>
                  )}
                </div>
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
              </fieldset>

              <fieldset className="space-y-6 border-t-2 border-borde pt-6">
                <legend className="sr-only">Contacto</legend>
                <div>
                  <h2 className="text-2xl">Contacto</h2>
                  <p className="mt-1 text-lg">Solo cuentas del equipo, nunca de alumnos.</p>
                </div>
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
              </fieldset>

              <fieldset className="space-y-2 border-t-2 border-borde pt-6">
                <legend className="sr-only">Autorización</legend>
                <h2 className="text-2xl">Antes de enviar</h2>
                <Casilla valor={v.acepta_mentoria} alCambiar={(acepta_mentoria) => poner({ acepta_mentoria })}>Otros equipos pueden escribirnos con dudas (opcional).</Casilla>
                <Casilla valor={v.adulto} alCambiar={(adulto) => poner({ adulto })} error={errores.adulto}>Soy coach, mentor o un adulto responsable de este equipo.</Casilla>
                <Casilla valor={v.autoriza} alCambiar={(autoriza) => poner({ autoriza })} error={errores.autoriza}>El equipo autoriza publicar estos datos y su logo en el directorio.</Casilla>
              </fieldset>
            </>
          )}
        </Formulario>
      </div>
    </div>
  )
}
