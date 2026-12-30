import { Link } from 'react-router'

export function SinEquipo() {
  return (
    <div className="contenido pt-6">
      <h1 className="text-3xl">Ese equipo no está en tu lista</h1>
      <Link to="/equipos/agregar" className="boton boton-principal mt-6">Agregar equipos</Link>
    </div>
  )
}
