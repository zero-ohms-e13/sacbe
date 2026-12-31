import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Solicitud, Solicitudes } from './Admin'
import { Buscador } from './Buscador'
import { Cambio } from './Cambio'
import { Consejos } from './Consejos'
import { EnviarConsejo } from './EnviarConsejo'
import { Perfil } from './Perfil'
import { Registro } from './Registro'

const secciones = [
  { a: '/directorio', nombre: 'Equipos' },
  { a: '/directorio/consejos', nombre: 'Consejos' },
  { a: '/directorio/registro', nombre: 'Registrar equipo' },
]

const deAdmin = [{ a: '/admin', nombre: 'Solicitudes' }, { a: '/directorio', nombre: 'Ver directorio' }]

function Marco({ admin = false }: { admin?: boolean }) {
  const { pathname } = useLocation()
  const tipo = useNavigationType()
  // Al abrir otra página se empieza arriba; al regresar, el navegador recuerda dónde ibas.
  useEffect(() => { if (tipo !== 'POP') window.scrollTo(0, 0) }, [pathname, tipo])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-vino text-crema">
        <p className="bg-crema px-4 py-1.5 text-center text-base font-semibold text-vino">Muestra con equipos inventados</p>
        <div className="contenido flex flex-wrap items-center justify-between gap-x-6 pt-3">
          <Link to={admin ? '/admin' : '/directorio'} className="flex min-h-11 items-center font-titulo text-2xl font-semibold">{admin ? 'Sacbé · Administrar' : 'Sacbé'}</Link>
          <nav aria-label={admin ? 'Administrar' : 'Directorio'} className="-mx-2 max-w-[calc(100%+1rem)]">
            <ul className="flex">
              {(admin ? deAdmin : secciones).map((s) => (
                <li key={s.a}>
                  <NavLink to={s.a} end={s.a === '/directorio'}
                    className="flex min-h-14 items-center border-b-4 border-transparent px-2 text-base whitespace-nowrap aria-[current=page]:border-crema aria-[current=page]:font-semibold sm:px-3 sm:text-lg">{s.nombre}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main className="flex-1 pb-16"><Outlet /></main>
      <footer className="border-t-2 border-borde">
        <div className="contenido flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 text-base text-suave">
          <p className="max-w-prose">Solo aparecen equipos que autorizaron publicarse. Hecho por Zero-Ohms Robotics, FTC 39538.</p>
          <div className="flex flex-wrap gap-x-6">
            <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-texto underline">Ir a la app de scouting</Link>
            {!admin && <Link to="/admin" className="inline-flex min-h-11 items-center font-semibold text-texto underline">Administrar</Link>}
          </div>
          <p lang="en" className="w-full max-w-prose">
            FIRST® and FIRST® Tech Challenge are registered trademarks of FIRST® (www.firstinspires.org) which is not
            overseeing, involved with, or responsible for this activity, product, or service.
          </p>
        </div>
      </footer>
    </div>
  )
}

/** Parte pública. No lee ni muestra nada del scouting. */
export default function Directorio() {
  return (
    <Routes>
      <Route path="directorio" element={<Marco />}>
        <Route index element={<Buscador />} />
        <Route path="consejos" element={<Consejos />} />
        <Route path="consejos/enviar" element={<EnviarConsejo />} />
        <Route path="registro" element={<Registro />} />
        <Route path=":numero" element={<Perfil />} />
        <Route path=":numero/cambio" element={<Cambio />} />
        <Route path="*" element={<Navigate to="/directorio" replace />} />
      </Route>
      {/* En la muestra cualquiera entra. Con la base en la nube pedirá una cuenta de administrador. */}
      <Route path="admin" element={<Marco admin />}>
        <Route index element={<Solicitudes />} />
        <Route path=":id" element={<Solicitud />} />
      </Route>
    </Routes>
  )
}
