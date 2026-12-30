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
    <>
      <h1 className="text-3xl">Más</h1>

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

      <p className="mt-9 text-suave">Sacbé {__VERSION__}</p>
    </>
  )
}
