import { useEffect, useState, type SubmitEvent } from 'react'
import { Outlet } from 'react-router'
import { conNube, entrar, esAdmin, salir } from './datos'
import { Campo, usarTitulo } from './piezas'

/** Pide la cuenta de administrador. En la muestra deja pasar a cualquiera. */
export function Puerta() {
  const [dentro, setDentro] = useState<boolean>()
  useEffect(() => { esAdmin().then(setDentro, () => setDentro(false)) }, [])
  if (dentro === undefined) return null
  if (!dentro) return <Entrar alEntrar={() => setDentro(true)} />
  return (
    <>
      <Outlet />
      {conNube && <div className="contenido mt-12"><button className="boton bg-superficie" onClick={() => void salir().finally(() => setDentro(false))}>Cerrar sesión</button></div>}
    </>
  )
}

function Entrar({ alEntrar }: { alEntrar: () => void }) {
  usarTitulo('Entrar')
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function mandar(e: SubmitEvent) {
    e.preventDefault()
    if (!correo.trim() || !clave) return setError('Escribe el correo y la contraseña.')
    setError('')
    setOcupado(true)
    const r = await entrar(correo.trim(), clave).catch(() => 'fallo' as const)
    setOcupado(false)
    if (r === 'ok') return alEntrar()
    setClave('')
    setError({ mal: 'El correo o la contraseña no coinciden.', no_admin: 'Esa cuenta no administra el directorio.', fallo: 'No se pudo entrar. Revisa tu internet y vuelve a intentar.' }[r])
  }
  return (
    <form noValidate onSubmit={(e) => void mandar(e)} className="contenido max-w-lg space-y-6 pt-8">
      <h1 className="text-4xl">Entrar como administrador</h1>
      <Campo etiqueta="Correo">
        {(p) => <input {...p} type="email" autoComplete="username" className="entrada" value={correo} onChange={(e) => setCorreo(e.target.value)} />}
      </Campo>
      <Campo etiqueta="Contraseña">
        {(p) => <input {...p} type="password" autoComplete="current-password" className="entrada" value={clave} onChange={(e) => setClave(e.target.value)} />}
      </Campo>
      <p role="alert" className="text-lg font-semibold text-error empty:hidden">{error}</p>
      <button disabled={ocupado} className="boton boton-principal min-h-16 w-full text-xl">{ocupado ? 'Entrando…' : 'Entrar'}</button>
    </form>
  )
}
