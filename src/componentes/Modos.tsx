import { useState, type FormEvent } from 'react'
import { bd } from '../datos/bd'
import { borrarLoDelCoach, crearPin, entrarComoCoach, pinValido } from '../datos/modo'
import type { Ajustes } from '../datos/tipos'
import { Opciones } from './Opciones'

type Paso = 'nada' | 'crear' | 'entrar' | 'olvide'

/** Coach ve todo; Scout captura. Volver a Coach pide el PIN. */
export function Modos({ ajustes }: { ajustes: Ajustes }) {
  const [paso, setPaso] = useState<Paso>('nada')
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  const coach = ajustes.modo === 'coach'
  const ir = (p: Paso) => { setPaso(p); setTexto(''); setAviso('') }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (paso === 'olvide') {
      if (texto.trim().toUpperCase() !== 'BORRAR') return setAviso('Escribe BORRAR para confirmar.')
      await borrarLoDelCoach(bd)
      return ir('nada')
    }
    if (!pinValido(texto)) return setAviso('El PIN lleva 4 números.')
    if (paso === 'crear') await crearPin(bd, texto, coach ? 'scout' : 'coach')
    else if (!(await entrarComoCoach(bd, texto))) { setTexto(''); return setAviso('Ese no es el PIN.') }
    ir('nada')
  }

  return (
    <div className="max-w-lg">
      <p className="text-lg">
        {coach ? <><strong>Modo Coach.</strong> Ves todo.</> : <><strong>Modo Scout {ajustes.scout}.</strong> Para capturar equipos y partidos.</>}
      </p>
      {!coach && (
        <div className="mt-4">
          <p className="mb-2 text-lg font-semibold">¿Qué scout eres?</p>
          <Opciones cortas etiqueta="¿Qué scout eres?" valor={String(ajustes.scout)} alCambiar={(v) => void bd.ajustes.update('este', { scout: Number(v) })}
            opciones={['1', '2', '3', '4', '5', '6'].map((n) => ({ valor: n, texto: n }))} />
          <p className="mt-2 text-base text-suave">Usamos números para no guardar nombres.</p>
        </div>
      )}
      {paso === 'nada' ? (
        <button className="boton mt-4 bg-superficie" onClick={() => {
          if (coach && ajustes.pin) void bd.ajustes.update('este', { modo: 'scout' })
          else ir(ajustes.pin ? 'entrar' : 'crear')
        }}>{coach ? 'Cambiar a Scout' : 'Entrar como Coach'}</button>
      ) : (
        <form onSubmit={enviar} className="mt-4">
          <label htmlFor="pin" className="block text-lg font-semibold">
            {paso === 'crear' ? 'Crea un PIN de 4 números para el coach' : paso === 'entrar' ? 'PIN del coach' : 'Escribe BORRAR'}
          </label>
          {paso === 'olvide' && (
            <p className="mt-1 text-lg">Sin internet no se puede recuperar. Se borran las estrellas, etiquetas, notas y lista de alianzas del coach. El scouting se queda.</p>
          )}
          <input id="pin" autoFocus autoComplete="off" value={texto} type={paso === 'entrar' ? 'password' : 'text'}
            inputMode={paso === 'olvide' ? 'text' : 'numeric'} maxLength={paso === 'olvide' ? 10 : 4}
            onChange={(e) => { setTexto(paso === 'olvide' ? e.target.value : e.target.value.replace(/\D/g, '')); setAviso('') }}
            className="entrada mt-2 max-w-48 text-center font-titulo text-3xl font-semibold" />
          <p role="alert" className="mt-2 text-lg font-semibold text-error empty:hidden">{aviso}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="boton flex-1 bg-superficie" onClick={() => ir('nada')}>Cancelar</button>
            <button className="boton boton-principal flex-1">{paso === 'crear' ? 'Crear PIN' : paso === 'entrar' ? 'Entrar' : 'Borrar'}</button>
            {paso === 'entrar' && <button type="button" className="boton w-full bg-superficie" onClick={() => ir('olvide')}>Olvidé mi PIN</button>}
          </div>
        </form>
      )}
    </div>
  )
}
