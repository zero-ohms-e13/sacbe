// Lo que ve un dispositivo nuevo: elegir a qué viene y, para Scouting, entrar con su cuenta.
// Solo se usa antes de empezar. Después el scouting funciona sin internet y no vuelve a pedir nada.
import { useCallback, useEffect, useState, type ReactNode, type SubmitEvent } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { LogoFTC } from '../componentes/Placa'
import { SelectorPais } from '../componentes/SelectorPais'
import { usarCatalogo, usarPaises } from '../componentes/usarCatalogo'
import { Bienvenida } from '../pantallas/Bienvenida'
import { conNube, entrarCuenta, enviarSolicitud, miCuenta, salirCuenta, type Cuenta } from './datos'
import { esquemaCuenta } from './esquema'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'

export default function Entrada() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <Routes>
      <Route index element={<Menu />} />
      <Route path="entrar" element={<Entrar />} />
      <Route path="registrarse" element={<Registrarse />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const caminos = [
  { a: '/directorio', nombre: 'Base de datos', texto: 'Busca y conoce a los equipos' },
  { a: '/entrar', nombre: 'Scouting', texto: 'Para competencia' },
]
function Menu() {
  return (
    <main className="flex min-h-dvh flex-col bg-vino text-crema">
      <div className="contenido flex max-w-3xl flex-1 flex-col py-8 sm:justify-center">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-titulo text-3xl leading-none font-semibold">Sacbé</p>
            <p className="mt-1.5 text-base leading-tight">De Zero-Ohms Robotics,<br />FTC 39538</p>
          </div>
          <LogoFTC sobreVino />
        </div>
        <h1 className="mt-8 text-4xl text-crema">¿Qué quieres hacer?</h1>
        <nav aria-label="Menú" className="mt-5 grid flex-1 auto-rows-fr gap-4 sm:flex-none sm:grid-cols-2">
          {caminos.map((c, i) => (
            <Link key={c.a} to={c.a} style={{ animationDelay: `${i * 70}ms` }}
              className="piedra bisel flex min-h-36 flex-col justify-end bg-crema p-5 text-vino outline-offset-4 focus-visible:outline-crema sm:min-h-64">
              <span className="font-titulo text-4xl leading-none font-semibold">{c.nombre}</span>
              <span className="mt-2 flex items-end justify-between gap-3 text-xl leading-tight">{c.texto}<span aria-hidden="true" className="text-3xl leading-none">›</span></span>
            </Link>
          ))}
        </nav>
      </div>
    </main>
  )
}

function Hoja({ titulo, regreso = ['/', 'Menú'], children }: { titulo: string; regreso?: [string, string]; children: ReactNode }) {
  usarTitulo(titulo)
  return (
    <div className="min-h-dvh pb-16">
      <header className="bg-vino text-crema">
        {!conNube && <p className="bg-crema px-4 py-1.5 text-center text-base font-semibold text-vino">Muestra con equipos inventados</p>}
        <div className="mx-auto max-w-lg px-4 py-2">
          <Link to={regreso[0]} className="inline-flex min-h-11 items-center text-lg font-semibold">‹ {regreso[1]}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 pt-8">
        <h1 className="text-4xl">{titulo}</h1>
        {children}
      </main>
    </div>
  )
}

function Clave({ etiqueta, nueva = false, valor, alCambiar, error }: { etiqueta: string; nueva?: boolean; valor: string; alCambiar: (v: string) => void; error?: string }) {
  const [ver, setVer] = useState(false)
  return (
    <div>
      <Campo etiqueta={etiqueta} ayuda={nueva ? 'De 8 letras o números, o más. No uses la de tu correo.' : undefined} error={error}>
        {(p) => <input {...p} type={ver ? 'text' : 'password'} autoComplete={nueva ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} className="entrada" value={valor} onChange={(e) => alCambiar(e.target.value)} />}
      </Campo>
      <Casilla valor={ver} alCambiar={setVer}>Ver la contraseña</Casilla>
    </div>
  )
}

function Entrar() {
  // undefined = revisando; null = nadie ha entrado; 'fallo' = no hubo cómo revisar
  const [cuenta, setCuenta] = useState<Cuenta | null | 'fallo'>()
  const revisar = useCallback(() => miCuenta().then(setCuenta, () => setCuenta('fallo')), [])
  useEffect(() => { void revisar() }, [revisar])
  if (cuenta === undefined) return null
  if (cuenta === null) return <IniciarSesion alEntrar={revisar} />
  if (cuenta !== 'fallo' && cuenta.estado === 'lista') return <Bienvenida cuenta={cuenta} />
  return <Espera estado={cuenta === 'fallo' ? 'fallo' : cuenta.estado} alRevisar={revisar} alSalir={() => void salirCuenta().finally(() => setCuenta(null))} />
}

function IniciarSesion({ alEntrar }: { alEntrar: () => Promise<void> }) {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function mandar(e: SubmitEvent) {
    e.preventDefault()
    if (!correo.trim() || !clave) return setError('Escribe el correo y la contraseña.')
    setError('')
    setOcupado(true)
    const r = await entrarCuenta(correo.trim(), clave).catch(() => 'fallo' as const)
    if (r === 'ok') return alEntrar()
    setOcupado(false)
    setError(r === 'mal' ? 'El correo o la contraseña no coinciden.' : 'No se pudo entrar. La primera vez se necesita internet; después ya no.')
  }
  return (
    <Hoja titulo="Inicia sesión">
      <p className="mt-2 text-lg">Entra con la cuenta de tu equipo para hacer scouting.</p>
      {!conNube && <p className="mt-2 text-lg font-semibold">Para probar: coach@equipo.example y cualquier contraseña.</p>}
      <form noValidate onSubmit={(e) => void mandar(e)} className="mt-6 space-y-5">
        <Campo etiqueta="Correo">
          {(p) => <input {...p} type="email" autoComplete="username" className="entrada" value={correo} onChange={(e) => setCorreo(e.target.value)} />}
        </Campo>
        <Clave etiqueta="Contraseña" valor={clave} alCambiar={setClave} />
        <p role="alert" className="text-lg font-semibold text-error empty:hidden">{error}</p>
        <button disabled={ocupado} className="boton boton-principal min-h-16 w-full text-xl">{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <section className="mt-10 border-t-2 border-borde pt-6">
        <h2 className="text-2xl">¿Tu equipo no tiene cuenta?</h2>
        <p className="mt-1 text-lg">La pide un adulto del equipo.</p>
        <Link to="/registrarse" className="boton mt-4 min-h-16 w-full bg-superficie text-xl">Regístrate</Link>
      </section>
    </Hoja>
  )
}

const esperas: Record<Exclude<Cuenta['estado'], 'lista'> | 'fallo', [string, string]> = {
  pendiente: ['Tu cuenta está en revisión', 'Vamos a escribir al correo del equipo para confirmar que la pidieron ustedes. Cuando se apruebe, entra aquí otra vez.'],
  rechazada: ['No se aprobó tu cuenta', 'No pudimos confirmar que la pidió tu equipo. Si es un error, pregúntale a Zero-Ohms Robotics, FTC 39538.'],
  pausa: ['La cuenta de tu equipo está en pausa', 'Pregúntale a Zero-Ohms Robotics, FTC 39538. Lo que ya tienes en otros dispositivos no se borra.'],
  sin_equipo: ['Esta cuenta no tiene equipo', 'Entraste bien, pero la cuenta no está ligada a ningún equipo. Usa otra o regístrate.'],
  fallo: ['No se pudo revisar tu cuenta', 'Revisa tu internet y vuelve a intentar. Solo hace falta la primera vez.'],
}
function Espera({ estado, alRevisar, alSalir }: { estado: keyof typeof esperas; alRevisar: () => Promise<void>; alSalir: () => void }) {
  const [revisado, setRevisado] = useState(false)
  const [titulo, texto] = esperas[estado]
  return (
    <Hoja titulo={titulo}>
      <p className="mt-3 text-lg">{texto}</p>
      <div className="mt-6 space-y-3">
        {(estado === 'pendiente' || estado === 'fallo') && (
          <button className="boton boton-principal w-full" onClick={() => void alRevisar().then(() => setRevisado(true))}>Revisar otra vez</button>
        )}
        <p role="status" className="text-lg font-semibold empty:hidden">{revisado && (estado === 'pendiente' ? 'Todavía no se aprueba.' : 'Sigue igual.')}</p>
        <Link to="/directorio" className="boton w-full bg-superficie">Ver la base de datos</Link>
        <button className="boton w-full bg-superficie" onClick={alSalir}>Usar otra cuenta</button>
      </div>
    </Hoja>
  )
}

function Registrarse() {
  const ir = useNavigate()
  const [pais, setPais] = useState('mexico')
  const [v, setV] = useState({ numero: '', correo: '', clave: '', adulto: false })
  // undefined = no lo ha escrito: se usa el de los datos públicos de FTC
  const [nombre, setNombre] = useState<string>()
  const poner = (c: Partial<typeof v>) => setV((x) => ({ ...x, ...c }))
  const nombrePais = usarPaises()?.paises.find((p) => p.id === pais)?.nombre ?? (pais === 'mexico' ? 'México' : '')
  const deCatalogo = usarCatalogo(pais)?.equipos.find((e) => e.numero === Number(v.numero))
  const valores = { ...v, nombre: nombre ?? deCatalogo?.nombre ?? '', pais: nombrePais }
  async function enviar() {
    await enviarSolicitud('cuenta', valores)
    // Si esto falla la cuenta ya existe: en la pantalla de entrar puede volver a intentar.
    await entrarCuenta(v.correo.trim(), v.clave).catch(() => null)
    await ir('/entrar', { replace: true })
  }
  return (
    <Hoja titulo="Regístrate" regreso={['/entrar', 'Iniciar sesión']}>
      <p className="mt-2 mb-7 text-lg">Una cuenta por equipo, para hacer scouting. La revisamos antes de activarla. Tu scouting solo lo ve tu equipo.</p>
      <Formulario esquema={esquemaCuenta} valores={valores} enviar={enviar} boton="Crear cuenta">
        {(errores) => (
          <>
            <Campo etiqueta="Número de equipo" error={errores.numero}>
              {(p) => <input {...p} inputMode="numeric" maxLength={5} autoComplete="off" className="entrada max-w-48 text-center font-titulo text-3xl font-semibold tabular-nums" value={v.numero} onChange={(e) => poner({ numero: e.target.value.replace(/\D/g, '') })} />}
            </Campo>
            <div>
              <h2 className="mb-2 font-sans text-lg text-texto">País</h2>
              <SelectorPais valor={pais} alCambiar={setPais} />
            </div>
            <Campo etiqueta="Nombre del equipo" error={errores.nombre}>
              {(p) => <input {...p} autoComplete="off" className="entrada" value={valores.nombre} onChange={(e) => setNombre(e.target.value)} />}
            </Campo>
            <Campo etiqueta="Correo del equipo" ayuda="Con este entras, y ahí confirmamos la cuenta." error={errores.correo}>
              {(p) => <input {...p} type="email" autoComplete="username" className="entrada" value={v.correo} onChange={(e) => poner({ correo: e.target.value })} />}
            </Campo>
            <Clave nueva etiqueta="Crea una contraseña" valor={v.clave} alCambiar={(clave) => poner({ clave })} error={errores.clave} />
            <Casilla valor={v.adulto} alCambiar={(adulto) => poner({ adulto })} error={errores.adulto}>Soy coach, mentor o un adulto responsable de este equipo.</Casilla>
          </>
        )}
      </Formulario>
    </Hoja>
  )
}
