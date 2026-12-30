interface Props<T> {
  etiqueta: string
  opciones: { valor: T; texto: string }[]
  valor: T | undefined
  alCambiar: (v: T) => void
}

/** Grupo de botones grandes donde se elige uno. */
export function Opciones<T extends string | boolean>({ etiqueta, opciones, valor, alCambiar }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button key={o.texto} type="button" role="radio" aria-checked={valor === o.valor}
          className="boton opcion flex-1" onClick={() => alCambiar(o.valor)}>
          {o.texto}
        </button>
      ))}
    </div>
  )
}
