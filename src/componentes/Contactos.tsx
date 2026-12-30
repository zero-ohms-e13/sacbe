import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { bd } from '../datos/bd'
import { agregarContacto, enlaceDe, quitarContacto, tiposContacto, type TipoContacto } from '../datos/contactos'

export function Contactos({ equipoId }: { equipoId: string }) {
  const lista = useLiveQuery(() => bd.contactos.where('equipo_id').equals(equipoId).toArray(), [equipoId])
  const [abierto, setAbierto] = useState(false)
  const [tipo, setTipo] = useState<TipoContacto>('instagram')
  const [valor, setValor] = useState('')
  const [aviso, setAviso] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!valor.trim()) return setAviso('Escribe la cuenta o la dirección.')
    if (tipo === 'correo' && !enlaceDe({ tipo, valor: valor.trim() })) return setAviso('Ese correo no está completo.')
    if ((await agregarContacto(bd, equipoId, tipo, valor)) === 'ya_estaba') return setAviso('Ese contacto ya estaba.')
    setAviso('')
    setValor('')
    setAbierto(false)
  }

  return (
    <div>
      {lista?.length === 0 && !abierto && <p className="mb-3 text-lg text-suave">Sin contacto todavía.</p>}
      <ul>
        {lista?.map((c) => {
          const enlace = enlaceDe(c)
          return (
            <li key={c.id} className="flex min-h-16 items-center gap-3 border-b-2 border-borde">
              <span className="min-w-0 flex-1 py-2">
                <span className="block text-base text-suave">{tiposContacto[c.tipo as TipoContacto] ?? c.tipo}</span>
                {enlace
                  ? <a href={enlace} target="_blank" rel="noopener noreferrer" className="text-lg font-semibold break-words underline">{c.valor}</a>
                  : <span className="text-lg font-semibold break-words">{c.valor}</span>}
              </span>
              <button className="boton bg-superficie px-3" aria-label={`Quitar ${c.valor}`} onClick={() => void quitarContacto(bd, c.id)}>Quitar</button>
            </li>
          )
        })}
      </ul>
      {abierto ? (
        <form onSubmit={enviar} className="mt-4 space-y-3">
          <label className="block text-lg font-semibold">Tipo
            <select className="entrada mt-1" value={tipo} onChange={(e) => { setTipo(e.target.value as TipoContacto); setAviso('') }}>
              {Object.entries(tiposContacto).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <label className="block text-lg font-semibold">Cuenta o dirección
            <input className="entrada mt-1" autoComplete="off" autoCapitalize="none" value={valor} onChange={(e) => setValor(e.target.value)} />
          </label>
          <p className="text-base text-suave">Solo cuentas del equipo. No guardes teléfonos ni cuentas de alumnos.</p>
          <p role="alert" className="text-lg font-semibold text-error empty:hidden">{aviso}</p>
          <div className="flex gap-2">
            <button type="button" className="boton flex-1 bg-superficie" onClick={() => { setAbierto(false); setAviso('') }}>Cancelar</button>
            <button className="boton boton-principal flex-1">Guardar</button>
          </div>
        </form>
      ) : (
        <button className="boton mt-3 bg-superficie" onClick={() => setAbierto(true)}>Agregar contacto</button>
      )}
    </div>
  )
}
