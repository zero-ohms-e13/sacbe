import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Modos } from '../componentes/Modos'
import { Opciones } from '../componentes/Opciones'
import { LogoFTC } from '../componentes/Placa'
import { revisarAlmacen, tamano, type EstadoAlmacen } from '../datos/almacenamiento'
import type { Ajustes } from '../datos/tipos'
import { cambiarTema, useTema, type Tema } from '../tema'

const temas: { valor: Tema; texto: string }[] = [
  { valor: 'auto', texto: 'Automático' },
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
]

export function Mas({ ajustes }: { ajustes: Ajustes }) {
  const tema = useTema()
  const [almacen, setAlmacen] = useState<EstadoAlmacen | null>()
  useEffect(() => {
    revisarAlmacen().then(setAlmacen, () => setAlmacen(null))
  }, [])

  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">Más</h1>

      <h2 className="mt-7 mb-3 text-2xl">¿Quién usa este dispositivo?</h2>
      <Modos ajustes={ajustes} />

      <h2 className="mt-9 text-2xl">Pasar datos y respaldo</h2>
      <p className="mt-2 max-w-prose text-lg">
        {ajustes.modo === 'coach' ? 'Junta lo de tus scouts, guarda un respaldo o haz una hoja para Excel.' : 'Manda lo que capturaste a tu coach.'}
      </p>
      <Link to="/datos" className="boton boton-principal mt-4">Pasar datos</Link>

      {import.meta.env.MODE !== 'production' && (
        <>
          <h2 className="mt-9 text-2xl">Base de datos de equipos</h2>
          <p className="mt-2 max-w-prose text-lg">Equipos que aceptaron publicarse, sus redes y sus consejos. No muestra nada de tu scouting.</p>
          <Link to="/directorio" className="boton mt-4 bg-superficie">Ver el directorio</Link>
        </>
      )}

      <h2 className="mt-9 text-2xl">Por si se acaba la pila</h2>
      <p className="mt-2 max-w-prose text-lg">Una hoja con la ficha rápida y, por atrás, espacio para 6 partidos. Imprime varias antes del evento.</p>
      <Link to="/imprimir/ficha" className="boton mt-4 bg-superficie">Imprimir ficha en blanco</Link>

      <h2 className="mt-9 text-2xl">Pantalla</h2>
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
      <div className="mt-4">
        <LogoFTC />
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
