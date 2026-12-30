import { useState, type FormEvent } from 'react'
import { Opciones } from '../componentes/Opciones'
import { revisarAlmacen } from '../datos/almacenamiento'
import { bd } from '../datos/bd'
import { esquemaInicio, iniciar } from '../datos/iniciar'

export function Bienvenida() {
  const [numero, setNumero] = useState('')
  const [nombre, setNombre] = useState('')
  const [primera, setPrimera] = useState<boolean>()
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const r = esquemaInicio.safeParse({ numero: numero ? Number(numero) : undefined, nombre, primera_temporada: primera })
    if (!r.success) {
      // Se muestra el primer error de cada campo.
      setErrores(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()))
      return
    }
    setErrores({})
    setGuardando(true)
    try {
      await iniciar(bd, r.data)
      void revisarAlmacen().catch(() => null) // pide protección desde el primer dato
    } catch {
      setErrores({ general: 'No se pudo guardar. Revisa que haya espacio libre en el dispositivo e inténtalo otra vez.' })
      setGuardando(false)
    }
  }

  const error = (campo: string) =>
    errores[campo] && <p id={`error-${campo}`} className="mt-2 font-semibold text-error">{errores[campo]}</p>
  const entrada = 'mt-2 block min-h-14 w-full rounded-[10px] border-2 border-borde bg-superficie px-4 text-xl'

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-4xl">Sacbé</h1>
      <p className="mt-2 text-lg text-suave">Scouting para equipos de FTC. Funciona sin internet.</p>

      <form onSubmit={enviar} noValidate className="mt-8 space-y-7">
        <h2 className="text-2xl">¿De qué equipo eres?</h2>
        <div>
          <label htmlFor="numero" className="text-lg font-semibold">Número de equipo</label>
          <input id="numero" inputMode="numeric" autoComplete="off" maxLength={5} value={numero}
            aria-invalid={!!errores.numero} aria-describedby="error-numero"
            onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
            className={`${entrada} font-titulo tabular-nums`} />
          {error('numero')}
        </div>
        <div>
          <label htmlFor="nombre" className="text-lg font-semibold">Nombre del equipo</label>
          <input id="nombre" autoComplete="off" value={nombre} aria-invalid={!!errores.nombre}
            aria-describedby="error-nombre" onChange={(e) => setNombre(e.target.value)} className={entrada} />
          {error('nombre')}
        </div>
        <div>
          <p className="mb-2 text-lg font-semibold">¿Es su primera temporada?</p>
          <Opciones etiqueta="¿Es su primera temporada?" valor={primera} alCambiar={setPrimera}
            opciones={[{ valor: true, texto: 'Sí' }, { valor: false, texto: 'No' }]} />
          {error('primera_temporada')}
        </div>
        {error('general')}
        <button className="boton boton-principal w-full" disabled={guardando}>Empezar</button>
      </form>
    </main>
  )
}
