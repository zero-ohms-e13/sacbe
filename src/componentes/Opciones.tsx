interface Props<T> {
  etiqueta: string
  opciones: { valor: T; texto: string }[]
  valor: T | undefined
  alCambiar: (v: T) => void
  enLista?: boolean
  /** Para 6 textos cortos: 3 por renglón en celular. */
  cortas?: boolean
}

/** Grupo de botones grandes donde se elige uno. */
export function Opciones<T extends string | boolean>({ etiqueta, opciones, valor, alCambiar, enLista, cortas }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={enLista ? 'grid gap-2' : cortas ? 'grid max-w-lg grid-cols-3 gap-2 sm:grid-cols-6' : 'flex flex-wrap gap-2'}>
      {opciones.map((o) => (
        <button key={o.texto} type="button" role="radio" aria-checked={valor === o.valor}
          className={`boton opcion flex-1 py-2 ${enLista ? 'justify-start text-left' : ''}`} onClick={() => alCambiar(o.valor)}>
          {o.texto}
        </button>
      ))}
    </div>
  )
}
