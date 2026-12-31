import { useState } from 'react'
import { Link } from 'react-router'
import { SelectorPais } from '../componentes/SelectorPais'
import { usarCatalogo, usarPaises } from '../componentes/usarCatalogo'
import { CamposContacto, CamposEquipo, valoresVacios } from './campos'
import { enviarSolicitud, usarDirectorio } from './datos'
import { esquemaRegistro } from './esquema'
import { nombreEstado } from './estados'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'

export function Registro() {
  usarTitulo('Registrar equipo')
  const [pais, setPais] = useState('mexico')
  const [v, setV] = useState({ ...valoresVacios, numero: '', adulto: false, autoriza: false })
  const poner = (c: Partial<typeof v>) => setV((x) => ({ ...x, ...c }))
  const nombrePais = usarPaises()?.paises.find((p) => p.id === pais)?.nombre ?? (pais === 'mexico' ? 'México' : '')
  const deCatalogo = usarCatalogo(pais)?.equipos.find((e) => e.numero === Number(v.numero))
  const yaEsta = usarDirectorio()?.equipos.find((e) => e.numero === Number(v.numero))
  const valores = { ...v, pais: nombrePais }
  const usado = deCatalogo && v.nombre === deCatalogo.nombre

  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Registrar equipo</h1>
      <p className="mt-2 max-w-prose text-lg">Lo llena un adulto del equipo. Un administrador lo revisa antes de publicarlo, y pueden pedir la baja cuando quieran.</p>
      <div className="mt-8">
        <Formulario esquema={esquemaRegistro} valores={valores} boton="Enviar registro" enviar={() => enviarSolicitud('registro', valores)}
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
                <CamposEquipo pais={pais} valores={v} poner={poner} errores={errores} />
              </fieldset>

              <fieldset className="space-y-6 border-t-2 border-borde pt-6">
                <legend className="sr-only">Contacto</legend>
                <div>
                  <h2 className="text-2xl">Contacto</h2>
                  <p className="mt-1 text-lg">Solo cuentas del equipo, nunca de alumnos.</p>
                </div>
                <CamposContacto valores={v} poner={poner} errores={errores} />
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
