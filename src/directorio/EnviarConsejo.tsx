import { useState } from 'react'
import { enviarSolicitud } from './datos'
import { esquemaConsejo, temas, type Tema } from './esquema'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'

export function EnviarConsejo() {
  usarTitulo('Compartir un consejo')
  const [v, setV] = useState({ numero: '', tema: '' as Tema, titulo: '', texto: '', correo: '', adulto: false })
  const poner = (c: Partial<typeof v>) => setV({ ...v, ...c })
  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Compartir un consejo</h1>
      <p className="mt-2 max-w-prose text-lg">Se publica con el nombre del equipo, después de revisarlo. No escribas nombres ni teléfonos de personas.</p>
      <div className="mt-6">
        <Formulario esquema={esquemaConsejo} valores={v} boton="Enviar consejo" enviar={(datos) => enviarSolicitud({ tipo: 'consejo', datos })}
          listo={<p>Un administrador lo revisa. Si falta algo, escribimos al correo del equipo.</p>}>
          {(errores) => (
            <>
              <Campo etiqueta="Número de equipo" ayuda="El equipo debe estar en el directorio." error={errores.numero}>
                {(p) => <input {...p} inputMode="numeric" maxLength={5} autoComplete="off" className="entrada" value={v.numero} onChange={(e) => poner({ numero: e.target.value.replace(/\D/g, '') })} />}
              </Campo>
              <Campo etiqueta="Tema" error={errores.tema}>
                {(p) => (
                  <select {...p} className="entrada" value={v.tema} onChange={(e) => poner({ tema: e.target.value as Tema })}>
                    <option value="" disabled>Elige un tema</option>
                    {Object.entries(temas).map(([t, n]) => <option key={t} value={t}>{n}</option>)}
                  </select>
                )}
              </Campo>
              <Campo etiqueta="Título" ayuda="La idea en una frase corta." error={errores.titulo}>
                {(p) => <input {...p} autoComplete="off" className="entrada" value={v.titulo} onChange={(e) => poner({ titulo: e.target.value })} />}
              </Campo>
              <Campo etiqueta="Consejo" ayuda="Qué hicieron y qué les pasó." error={errores.texto}>
                {(p) => <textarea {...p} rows={7} className="entrada py-3" value={v.texto} onChange={(e) => poner({ texto: e.target.value })} />}
              </Campo>
              <Campo etiqueta="Correo del equipo" ayuda="Para confirmar que es de ustedes. No se publica." error={errores.correo}>
                {(p) => <input {...p} type="email" autoComplete="off" className="entrada" value={v.correo} onChange={(e) => poner({ correo: e.target.value })} />}
              </Campo>
              <Casilla valor={v.adulto} alCambiar={(adulto) => poner({ adulto })} error={errores.adulto}>Soy coach, mentor o un adulto responsable, y el equipo está de acuerdo en publicarlo.</Casilla>
            </>
          )}
        </Formulario>
      </div>
    </div>
  )
}
