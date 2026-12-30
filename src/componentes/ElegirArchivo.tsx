import { useRef } from 'react'

/** Botón para elegir archivos .sacbe. No filtra por tipo: Android no conoce esa terminación y los escondería. */
export function ElegirArchivo({ etiqueta, alElegir, varios, ocupado, principal }: {
  etiqueta: string; alElegir: (archivos: File[]) => void; varios?: boolean; ocupado?: boolean; principal?: boolean
}) {
  const entrada = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={entrada} type="file" multiple={varios} className="sr-only" tabIndex={-1} aria-label="Archivo de Sacbé"
        onChange={(e) => {
          const lista = [...(e.target.files ?? [])]
          e.target.value = '' // deja elegir el mismo archivo otra vez
          if (lista.length) alElegir(lista)
        }} />
      <button type="button" disabled={ocupado} className={`boton w-full ${principal ? 'boton-principal' : 'bg-superficie'}`}
        onClick={() => entrada.current!.click()}>{etiqueta}</button>
    </>
  )
}
