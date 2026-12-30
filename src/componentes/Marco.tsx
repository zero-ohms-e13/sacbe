import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'

const trazo = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const secciones = [
  { a: '/', nombre: 'Inicio', icono: trazo(<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" />) },
  { a: '/equipos', nombre: 'Equipos', icono: trazo(<path d="M4 6h16M4 12h16M4 18h10" />) },
  { a: '/camara', nombre: 'Cámara', icono: trazo(<><path d="M4 8h4l2-3h4l2 3h4v11H4z" /><circle cx="12" cy="13" r="3.5" /></>) },
  { a: '/partidos', nombre: 'Partidos', icono: trazo(<><circle cx="12" cy="13" r="7.5" /><path d="M12 9v4l3 2M9.5 2.5h5" /></>) },
  { a: '/mas', nombre: 'Más', icono: trazo(<path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="4" />) },
]

export function Marco() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col">
      <main className="flex-1 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28">
        <Outlet />
      </main>
      <nav aria-label="Principal"
        className="fixed inset-x-0 bottom-0 border-t-2 border-borde bg-superficie pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid max-w-4xl grid-cols-5">
          {secciones.map((s) => (
            <li key={s.a}>
              <NavLink to={s.a} end={s.a === '/'}
                className="flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-4 border-transparent text-base text-suave aria-[current=page]:border-acento aria-[current=page]:font-semibold aria-[current=page]:text-titulo">
                {s.icono}
                {s.nombre}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
