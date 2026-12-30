import { useEffect, useState } from 'react'
import { leerCatalogo, leerPaises, type Catalogo, type Paises } from '../datos/catalogo'

/** Catálogo de un país: `undefined` mientras carga y `null` si no se pudo traer. */
export function usarCatalogo(pais: string): Catalogo | null | undefined {
  const [estado, setEstado] = useState<{ pais: string; catalogo: Catalogo | null }>()
  useEffect(() => {
    let vigente = true
    leerCatalogo(pais).then((c) => c, () => null).then((catalogo) => vigente && setEstado({ pais, catalogo }))
    return () => { vigente = false }
  }, [pais])
  return estado?.pais === pais ? estado.catalogo : undefined
}

export function usarPaises(): Paises | undefined {
  const [paises, setPaises] = useState<Paises>()
  useEffect(() => void leerPaises().then(setPaises, () => undefined), [])
  return paises
}
