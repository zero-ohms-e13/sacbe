import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { SelectorEvento } from '../componentes/SelectorEvento'
import { SelectorPais } from '../componentes/SelectorPais'
import { bd } from '../datos/bd'
import type { EventoCatalogo } from '../datos/catalogo'
import { agregarEvento } from '../datos/iniciar'
import type { Ajustes } from '../datos/tipos'

export function AgregarEvento({ ajustes }: { ajustes: Ajustes }) {
  const ir = useNavigate()
  const [pais, setPais] = useState(ajustes.pais)
  const [evento, setEvento] = useState<EventoCatalogo | null>(null)
  const estado = useLiveQuery(async () => {
    const numero = (await bd.espacios.get(ajustes.espacio_id))!.numero
    return (await bd.equipos.where('numero').equals(numero).first())?.estado
  }, [ajustes.espacio_id])

  return (
    <div className="contenido max-w-xl space-y-6 pt-6">
      <h1 className="text-3xl">Agregar evento</h1>
      <SelectorPais valor={pais} alCambiar={(p) => { setPais(p); setEvento(null) }} />
      <SelectorEvento key={pais} pais={pais} estado={estado} valor={evento} alCambiar={setEvento} />
      <button className="boton boton-principal w-full" disabled={!evento}
        onClick={() => void agregarEvento(bd, ajustes, evento!).then(() => ir('/'))}>
        Agregar evento
      </button>
    </div>
  )
}
