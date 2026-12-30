import { useState } from 'react'
import { buscarEventos, type EventoCatalogo } from '../datos/catalogo'
import { diasPara, rango } from '../logica/fechas'
import { Opciones } from './Opciones'
import { usarCatalogo, usarPaises } from './usarCatalogo'

const MAXIMO = 8

export function SelectorEvento({ pais, estado, valor, alCambiar }: {
  pais: string
  estado?: string | null
  valor: EventoCatalogo | null
  alCambiar: (e: EventoCatalogo) => void
}) {
  const [mundial, setMundial] = useState(false)
  const [texto, setTexto] = useState('')
  const catalogo = usarCatalogo(pais)
  const paises = usarPaises()

  const eventos = ((mundial ? paises?.mundiales : catalogo?.eventos) ?? []).filter((e) => diasPara(e.inicio, e.fin) !== null)
  const encontrados = buscarEventos(eventos, texto, estado)
  const visibles = encontrados.slice(0, MAXIMO)
  // El elegido siempre está a la vista, aunque la búsqueda ya no lo incluya.
  if (valor && !visibles.some((e) => e.codigo === valor.codigo)) visibles.unshift(valor)

  return (
    <div className="space-y-3">
      <Opciones etiqueta="Tipo de evento" valor={mundial} alCambiar={(v) => { setMundial(v); setTexto('') }}
        opciones={[{ valor: false, texto: 'En su país' }, { valor: true, texto: 'Mundiales' }]} />
      {eventos.length > MAXIMO && (
        <input type="search" aria-label="Buscar evento" placeholder="Nombre, ciudad o estado" autoComplete="off"
          value={texto} onChange={(e) => setTexto(e.target.value)} className="entrada" />
      )}
      <Opciones enLista etiqueta="Evento" valor={valor?.codigo}
        alCambiar={(c) => alCambiar(visibles.find((e) => e.codigo === c)!)}
        opciones={visibles.map((e) => ({ valor: e.codigo, texto: `${e.nombre}, ${rango(e.inicio, e.fin)}` }))} />
      {encontrados.length > MAXIMO && (
        <p className="text-lg text-suave">Hay {encontrados.length - MAXIMO} más. Escribe su nombre o ciudad.</p>
      )}
      {encontrados.length === 0 && (mundial ? paises : catalogo !== undefined) && (
        <p className="text-lg text-suave">
          {catalogo === null && !mundial ? 'Para ver los eventos de este país necesitas internet la primera vez.'
            : texto ? 'Ningún evento coincide.' : 'No hay eventos próximos publicados.'}
        </p>
      )}
    </div>
  )
}
