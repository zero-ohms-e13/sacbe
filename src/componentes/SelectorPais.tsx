import { useState } from 'react'
import { Opciones } from './Opciones'
import { usarPaises } from './usarCatalogo'

const PRINCIPALES = [
  { valor: 'mexico', texto: 'México' },
  { valor: 'usa', texto: 'Estados Unidos' },
  { valor: 'romania', texto: 'Rumania' },
]
const OTRO = 'otro'

/** México primero; los países con más equipos a la mano y el resto en una lista. */
export function SelectorPais({ valor, alCambiar }: { valor: string; alCambiar: (pais: string) => void }) {
  const paises = usarPaises()
  const principal = PRINCIPALES.some((p) => p.valor === valor)
  const [abierto, setAbierto] = useState(!principal)

  return (
    <div>
      <Opciones etiqueta="País" valor={abierto ? OTRO : valor}
        opciones={[...PRINCIPALES, { valor: OTRO, texto: 'Otro país' }]}
        alCambiar={(v) => { setAbierto(v === OTRO); if (v !== OTRO) alCambiar(v) }} />
      {abierto && (
        <select aria-label="Otro país" className="entrada mt-2" value={principal ? '' : valor}
          onChange={(e) => alCambiar(e.target.value)}>
          <option value="" disabled>Elige un país</option>
          {paises?.paises.filter((p) => !PRINCIPALES.some((x) => x.valor === p.id)).map((p) => (
            <option key={p.id} value={p.id}>{p.nombre} ({p.equipos})</option>
          ))}
        </select>
      )}
    </div>
  )
}
