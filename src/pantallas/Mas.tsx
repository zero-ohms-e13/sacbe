import { useEffect, useState } from 'react'
import { Opciones } from '../componentes/Opciones'
import { revisarAlmacen, tamano, type EstadoAlmacen } from '../datos/almacenamiento'
import { cambiarTema, useTema, type Tema } from '../tema'

const temas: { valor: Tema; texto: string }[] = [
  { valor: 'auto', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
]

export function Mas() {
  const tema = useTema()
  const [almacen, setAlmacen] = useState<EstadoAlmacen | null>()
  useEffect(() => {
    revisarAlmacen().then(setAlmacen, () => setAlmacen(null))
  }, [])

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Más</h1>

      <h2 className="mt-7 text-2xl">Pantalla</h2>
      <div className="mt-3 max-w-lg">
        <Opciones etiqueta="Pantalla" opciones={temas} valor={tema} alCambiar={cambiarTema} />
      </div>

      <h2 className="mt-9 text-2xl">Datos en este dispositivo</h2>
      {almacen === null && <p className="mt-3 text-lg">Este navegador no dice cuánto espacio queda.</p>}
      {almacen && (
        <>
          <p className="mt-3 text-lg">
            Usas <strong>{tamano(almacen.usado)}</strong>. Quedan {tamano(almacen.disponible)} para la app.
          </p>
          <p className="mt-2 max-w-prose text-lg">
            {almacen.protegido
              ? 'Tus datos están protegidos: el sistema no los borra para liberar espacio.'
              : 'Tus datos todavía no están protegidos y el sistema podría borrarlos si falta espacio. Instala la app en la pantalla de inicio y vuelve a abrir esta sección.'}
          </p>
        </>
      )}

      <h2 className="mt-9 text-2xl">Acerca de Sacbé</h2>
      {/* El logo de FTC va sin cambios y junto al nombre del equipo, como pide la política de FIRST. */}
      <div className="bisel mt-3 max-w-lg border-2 border-borde bg-white p-5 text-vino">
        <img src="/logo-ftc.png" alt="FIRST Tech Challenge" className="w-56" />
        <p className="mt-4 font-titulo text-xl font-semibold">Hecha por Zero-Ohms Robotics, FTC 39538</p>
      </div>
      <p className="mt-4 max-w-prose text-base text-suave">
        Los equipos y regionales vienen de <a className="underline" href="https://ftcscout.org">FTCScout</a> y de la{' '}
        <a className="underline" href="https://ftc-events.firstinspires.org/services/API">FTC Events API</a>.
      </p>
      <p lang="en" className="mt-2 max-w-prose text-base text-suave">
        FIRST® and FIRST® Tech Challenge are registered trademarks of FIRST® (www.firstinspires.org) which is not
        overseeing, involved with, or responsible for this activity, product, or service.
      </p>
      <p className="mt-4 text-base text-suave">Versión {__VERSION__}</p>
    </div>
  )
}
