import { useState } from 'react'
import { useParams } from 'react-router'
import { Opciones } from '../componentes/Opciones'
import { enviarSolicitud } from './datos'
import { esquemaCambio } from './esquema'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'

export function Cambio() {
  const numero = Number(useParams().numero)
  usarTitulo('Corregir o pedir la baja')
  const [tipo, setTipo] = useState<'corregir' | 'baja'>()
  const [mensaje, setMensaje] = useState('')
  const [correo, setCorreo] = useState('')
  const [adulto, setAdulto] = useState(false)
  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Cambios al equipo {numero}</h1>
      <div className="mt-6">
        {/* El tipo sin elegir también se revisa: por eso puede ir vacío. */}
        <Formulario esquema={esquemaCambio} valores={{ numero, tipo: tipo as 'corregir', mensaje, correo, adulto }} boton="Enviar"
          enviar={({ tipo: t, ...datos }) => enviarSolicitud({ tipo: t, datos })}
          listo={<p>Antes de cambiar algo, escribimos al correo registrado del equipo para confirmar que fueron ustedes.</p>}>
          {(errores) => (
            <>
              <div>
                <h2 className="mb-3 text-2xl">¿Qué necesitan?</h2>
                <Opciones etiqueta="¿Qué necesitan?" valor={tipo} alCambiar={setTipo} opciones={[{ valor: 'corregir', texto: 'Corregir datos' }, { valor: 'baja', texto: 'Quitar al equipo' }]} />
                <p className="mt-2 text-lg font-semibold text-error empty:hidden">{errores.tipo}</p>
              </div>
              <Campo etiqueta={tipo === 'baja' ? '¿Algo que debamos saber? (opcional)' : '¿Qué hay que corregir?'} error={errores.mensaje}>
                {(p) => <textarea {...p} rows={4} className="entrada py-3" value={mensaje} onChange={(e) => setMensaje(e.target.value)} />}
              </Campo>
              <Campo etiqueta="Correo del equipo" ayuda="El mismo con el que se registraron, si lo tienen." error={errores.correo}>
                {(p) => <input {...p} type="email" autoComplete="off" className="entrada" value={correo} onChange={(e) => setCorreo(e.target.value)} />}
              </Campo>
              <Casilla valor={adulto} alCambiar={setAdulto} error={errores.adulto}>Soy coach, mentor o un adulto responsable de este equipo.</Casilla>
            </>
          )}
        </Formulario>
      </div>
    </div>
  )
}
