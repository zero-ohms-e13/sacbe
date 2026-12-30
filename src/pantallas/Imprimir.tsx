import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { bd } from '../datos/bd'
import { leerRobots } from '../datos/comparar'
import type { Ajustes } from '../datos/tipos'
import { camposPartido, campos, ficha } from '../juego/biobuzz'
import { columnas, filas, puedeEmpezar } from '../juego/biobuzz/campo'
import type { Campo } from '../juego/biobuzz/esquemas'
import { columnas as datosTabla } from '../logica/columnas'
import { temas } from '../logica/valoracion'

/** Hoja tamaño carta. En pantalla se puede leer; al imprimir desaparecen los botones. */
function Hoja({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ir = useNavigate()
  return (
    <main className="min-h-dvh pb-10 print:min-h-0 print:pb-0">
      <div className="contenido flex flex-wrap items-center gap-2 py-4 print:hidden">
        <h1 className="w-full text-3xl">{titulo}</h1>
        <button className="boton flex-1 bg-superficie" onClick={() => void ir(-1)}>Volver</button>
        <button className="boton boton-principal flex-1" onClick={() => print()}>Imprimir</button>
        <p className="w-full text-base text-suave">También puedes elegir "Guardar como PDF". Tamaño carta.</p>
      </div>
      <div className="hoja">{children}</div>
    </main>
  )
}
const Linea = ({ t, ancho = '6rem' }: { t: string; ancho?: string }) => <span className="inline-flex items-end gap-1">{t}<i className="inline-block border-b border-black" style={{ width: ancho }} /></span>
const Casilla = ({ t }: { t: string }) => <span className="mr-2.5 inline-block whitespace-nowrap">☐ {t}</span>

function EnBlanco({ campo }: { campo: Campo }) {
  return (
    <li className="mb-1.5 break-inside-avoid">
      <strong>{campo.pregunta}</strong>{' '}
      {campo.tipo === 'opcion' && <span className="block">{campo.opciones!.map((o) => <Casilla key={o} t={o} />)}</span>}
      {campo.tipo === 'varias' && <span className="block"><em>Varias: </em>{campo.opciones!.map((o) => <Casilla key={o} t={o} />)}</span>}
      {campo.tipo === 'si_no' && <span><Casilla t="Sí" /><Casilla t="No" /></span>}
      {campo.tipo === 'numero' && (campo.max && campo.max <= 5
        ? <span>{Array.from({ length: campo.max + 1 }, (_, i) => <Casilla key={i} t={String(i)} />)}</span> : <i className="inline-block w-16 border-b border-black" />)}
      {campo.tipo === 'texto_largo' && [0, 1, 2].map((i) => <i key={i} className="mt-5 block border-b border-black" />)}
      {campo.tipo === 'mapa' && (
        <table className="mt-1 border-collapse text-center text-[7pt]" aria-label="Campo visto desde el público">
          <tbody>
            {filas.map((f) => (
              <tr key={f}>{columnas.map((c) => <td key={c} className={`h-4 w-9 border border-black ${puedeEmpezar(`${c}${f}`) ? '' : 'bg-neutral-200'}`}>{puedeEmpezar(`${c}${f}`) ? `${c}${f}` : ''}</td>)}</tr>
            ))}
            <tr><td colSpan={3}>Roja</td><td colSpan={3}>Azul</td></tr>
          </tbody>
        </table>
      )}
    </li>
  )
}

/** Plan B si se acaba la pila: la ficha rápida, y por atrás seis partidos. */
export function ImprimirFicha() {
  const rapidas = new Set(campos.filter((c) => c.nivel === 'rapida').map((c) => c.id))
  const campoPartido = (id: string) => camposPartido.find((c) => c.id === id)!
  const cortos = ['auto_leave', 'auto_park', 'flower_nectar', 'flower_pollen', 'garden', 'teleop_park'].map(campoPartido)
  const faltas = ['faltas_minor', 'faltas_major'].map(campoPartido)
  return (
    <Hoja titulo="Ficha en blanco">
      <section>
        <p className="mb-2 flex flex-wrap justify-between gap-x-4 gap-y-1 border-b-2 border-black pb-1.5">
          <strong className="font-titulo text-[13pt]">Ficha rápida · Sacbé</strong><Linea t="Equipo" /><Linea t="Nombre" ancho="11rem" /><Linea t="Scout" ancho="2rem" />
        </p>
        <div className="gap-6 print:columns-2 md:columns-2">
          {ficha.grupos.map((g) => (
            <div key={g.id} className="mb-1.5">
              <h2 className="mb-1 text-[10pt]! text-black!">{g.titulo}</h2>
              <ul>{g.campos.filter((c) => rapidas.has(c.id)).map((c) => <EnBlanco key={c.id} campo={c} />)}</ul>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-8 break-before-page print:mt-0">
        <p className="mb-2 border-b-2 border-black pb-1.5"><strong className="font-titulo text-[13pt]">Observar partidos · un solo robot en cada uno</strong></p>
        <p className="mb-2">Cada vez que lance, marca en un cuadro cuántas entraron y cuántas lanzó. Ejemplo: 3/4. Cada cuadro es 1 ciclo. Si no viste algo, déjalo vacío; si no lo hizo, escribe 0.</p>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="mb-2 break-inside-avoid border border-black p-2">
            <p className="flex flex-wrap gap-x-4 gap-y-1"><Linea t="Partido" ancho="4rem" /><Linea t="Robot" ancho="5rem" /><Linea t="Scout" ancho="2rem" /><Casilla t="Roja" /><Casilla t="Azul" /><Casilla t="No se presentó" /></p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              {([['AUTO', 4], ['TeleOp', 14]] as const).map(([t, n]) => (
                <span key={t} className="flex flex-wrap items-center gap-0.5"><strong className="mr-1">{t}</strong>{Array.from({ length: n }, (_, j) => <i key={j} className="inline-block h-6 w-7 border border-black" />)}</span>
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1">{cortos.map((c) => <Linea key={c.id} t={c.corto} ancho="1.5rem" />)}</p>
            <p className="mt-1.5 flex flex-wrap gap-y-1">
              {campoPartido('fallas').opciones!.map((o) => <Casilla key={o} t={o === 'Ninguna' ? 'Sin fallas' : o} />)}
              {faltas.map((c) => <span key={c.id} className="mr-2"><Linea t={c.corto} ancho="1.2rem" /></span>)}
            </p>
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1"><Linea t="Autónomo: completo, a medias o no se movió" ancho="6rem" /><Linea t="Manejo 1 a 5" ancho="1.5rem" /><Linea t="Notas" ancho="8rem" /></p>
          </div>
        ))}
      </section>
    </Hoja>
  )
}

/** La lista de alianzas en una hoja, para llevarla a la selección. */
export function ImprimirAlianzas({ ajustes }: { ajustes: Ajustes }) {
  const datos = useLiveQuery(() => leerRobots(bd, ajustes), [ajustes])
  if (!datos) return null
  const lista = datos.lista.filter((r) => r.valoracion?.orden).sort((a, b) => a.valoracion!.orden! - b.valoracion!.orden!)
  const cols = ['ciclos', 'punteria', 'auto', 'usa_flower', 'fallas'].map((id) => datosTabla.find((c) => c.id === id)!)
  return (
    <Hoja titulo="Lista para imprimir">
      <p className="mb-2 flex flex-wrap justify-between gap-x-4 border-b-2 border-black pb-1.5">
        <strong className="font-titulo text-[13pt]">Lista de alianzas · {datos.propio.numero}</strong><span>{datos.evento.nombre} · {new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span>
      </p>
      {lista.length === 0 ? <p>La lista está vacía. Agrega equipos en Lista de alianzas.</p> : (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[44rem] border-collapse text-left text-[8pt] leading-tight print:min-w-0">
            <thead><tr className="border-b border-black align-bottom">
              <th className="w-5">#</th><th>Equipo</th>{cols.map((c) => <th key={c.id} className="px-1">{c.titulo.replace(' (menos es mejor)', '')}</th>)}
              <th className="px-1">Estrellas</th><th className="w-[24%] px-1">Etiquetas y notas</th><th>Tachar</th>
            </tr></thead>
            <tbody>
              {lista.map((r, i) => (
                <tr key={r.id} className={`break-inside-avoid border-b border-neutral-400 align-top ${r.valoracion!.estado === 'disponible' ? '' : 'line-through'}`}>
                  <td className="py-0.5">{i + 1}</td>
                  <td className="py-0.5"><strong className="text-[10pt]">{r.numero}</strong> <span className="line-clamp-1">{r.nombre}</span></td>
                  {cols.map((c) => <td key={c.id} className="px-1 py-0.5">{c.texto(r)}</td>)}
                  <td className="px-1 py-0.5">{temas.filter((t) => r.valoracion!.estrellas[t.id]).map((t) => `${t.titulo.slice(0, 4)}. ${r.valoracion!.estrellas[t.id]}`).join(', ')}</td>
                  <td className="px-1 py-0.5"><span className="line-clamp-3">{[...r.valoracion!.etiquetas, r.valoracion!.notas].filter(Boolean).join(' · ')}</span></td>
                  <td className="py-0.5 text-center text-[11pt]">☐</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[8pt]">Estrellas de 1 a 5: {temas.map((t) => `${t.titulo.slice(0, 4)}. = ${t.titulo}`).join('; ')}. Solo para el coach.</p>
    </Hoja>
  )
}
