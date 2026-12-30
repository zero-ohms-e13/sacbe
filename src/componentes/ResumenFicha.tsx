import { campos, ficha } from '../juego/biobuzz'
import { alianzaDe } from '../juego/biobuzz/campo'
import type { Campo } from '../juego/biobuzz/esquemas'
import { contestado, velocidadTeorica, visible } from '../logica/ficha'

type Datos = Record<string, unknown>

function enTexto(campo: Campo, datos: Datos): string {
  const v = datos[campo.id]
  const otro = (o: string) => (o === 'Otro' && datos[`${campo.id}_otro`] ? `Otro: ${datos[`${campo.id}_otro`]}` : o)
  if (campo.tipo === 'mapa') {
    const de = (a: 'roja' | 'azul') => (v as string[]).filter((c) => alianzaDe(c) === a).sort().join(', ')
    return [de('roja') && `Roja: ${de('roja')}`, de('azul') && `Azul: ${de('azul')}`].filter(Boolean).join(' · ')
  }
  if (Array.isArray(v)) return v.map(otro).join(', ')
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (typeof v === 'number') return `${Number(v.toFixed(2))}${campo.guardar_en ? ` ${campo.guardar_en}` : ''}`
  return otro(String(v))
}

/** Lo que se sabe del robot. Lo vacío dice "Sin preguntar", nunca "No" ni 0. */
export function ResumenFicha({ datos }: { datos: Datos }) {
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
                    {contestado(datos[c.id]) ? enTexto(c, datos) : 'Sin preguntar'}
                  </dd>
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
