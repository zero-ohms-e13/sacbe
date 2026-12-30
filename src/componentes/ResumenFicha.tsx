import { campos, ficha } from '../juego/biobuzz'
import type { Rastro } from '../datos/tipos'
import { contestado, velocidadTeorica, visible } from '../logica/ficha'
import { enTexto } from '../logica/texto'

type Datos = Record<string, unknown>

/** Lo que se sabe del robot. Lo vacío dice "Sin preguntar", nunca "No" ni 0. */
export function ResumenFicha({ datos, historial }: { datos: Datos; historial: Rastro['historial'] }) {
  const velocidad = velocidadTeorica(datos)
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      {ficha.grupos.map((g) => {
        const vivos = g.campos.filter((c) => visible(c, datos, campos))
        const muestra = vivos.filter((c) => c.nivel === 'rapida' || contestado(datos[c.id]))
        const faltan = vivos.length - muestra.length
        return (
          <section key={g.id}>
            <h3 className="border-b-2 border-borde pb-2 text-xl">{g.titulo}</h3>
            <dl>
              {muestra.map((c) => (
                <div key={c.id} className="mt-3">
                  <dt className="text-base text-suave">{c.pregunta}</dt>
                  <dd className={`text-lg break-words whitespace-pre-line ${contestado(datos[c.id]) ? 'font-semibold' : 'text-suave italic'}`}>
                    {contestado(datos[c.id]) ? enTexto(c, datos[c.id], datos) : 'Sin preguntar'}
                  </dd>
                  {historial.filter((h) => h.campo === c.id).map((h, i) => (
                    <dd key={i} className="text-base break-words text-suave">Otra respuesta: {enTexto(c, h.valor)} ({h.autor})</dd>
                  ))}
                </div>
              ))}
              {g.id === 'robot' && velocidad !== null && (
                <div className="mt-3">
                  <dt className="text-base text-suave">Velocidad teórica (calculada, sin contar el peso)</dt>
                  <dd className="text-lg font-semibold">{velocidad.toFixed(2)} m/s</dd>
                </div>
              )}
            </dl>
            {faltan > 0 && <p className="mt-3 text-base text-suave">{faltan} de detalle sin preguntar</p>}
          </section>
        )
      })}
    </div>
  )
}
