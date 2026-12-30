import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Opciones } from '../componentes/Opciones'
import { revisarAlmacen } from '../datos/almacenamiento'
import { bd } from '../datos/bd'
import { leerCatalogo, mismaCiudad, type Catalogo } from '../datos/catalogo'
import { esquemaInicio, iniciar } from '../datos/iniciar'
import { diasPara, rango } from '../logica/fechas'

const NO_SE = 'no-se'

export function Bienvenida() {
  const [catalogo, setCatalogo] = useState<Catalogo>()
  const [numero, setNumero] = useState('')
  const [nombre, setNombre] = useState('')
  const [primera, setPrimera] = useState<boolean>()
  const [codigo, setCodigo] = useState<string>()
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)
  useEffect(() => void leerCatalogo().then(setCatalogo), [])

  const encontrado = catalogo?.equipos.find((e) => e.numero === Number(numero))
  const proximos = useMemo(() => (catalogo?.eventos ?? []).filter((e) => diasPara(e.inicio, e.fin) !== null), [catalogo])
  // Si hay un regional en su ciudad, ya sale elegido.
  const elegido = codigo ?? proximos.find((e) => mismaCiudad(e.ciudad, encontrado?.ciudad ?? null))?.codigo

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const r = esquemaInicio.safeParse({
      ...encontrado,
      numero: numero ? Number(numero) : undefined,
      nombre: encontrado?.nombre ?? nombre,
      primera_temporada: primera,
      evento: proximos.find((x) => x.codigo === elegido) ?? null,
    })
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
    errores[campo] && <p id={`error-${campo}`} className="mt-2 text-lg font-semibold text-error">{errores[campo]}</p>

  return (
    <main>
      <form onSubmit={enviar} noValidate>
        <div className="bg-vino text-crema">
          <div className="mx-auto max-w-lg px-4 pt-10 pb-8">
            <p className="font-titulo text-2xl font-semibold">Sacbé</p>
            <h1 className="mt-6 text-4xl text-crema">¿De qué equipo eres?</h1>
            <label htmlFor="numero" className="mt-5 block text-lg">Número de equipo</label>
            <input id="numero" inputMode="numeric" autoComplete="off" maxLength={5} value={numero}
              aria-invalid={!!errores.numero} aria-describedby="error-numero"
              onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
              className="bisel mt-2 block h-24 w-full bg-crema text-center font-titulo text-6xl font-semibold text-vino tabular-nums outline-offset-4" />
            {errores.numero && <p id="error-numero" className="mt-2 text-lg font-semibold">{errores.numero}</p>}
            <div aria-live="polite" className="mt-4 min-h-14">
              {encontrado && (
                <>
                  <p className="font-titulo text-2xl font-semibold">{encontrado.nombre}</p>
                  <p className="text-lg">{[encontrado.escuela, encontrado.ciudad].filter(Boolean).join(' · ')}</p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-lg space-y-8 px-4 py-8">
          {!encontrado && (
            <div>
              <label htmlFor="nombre" className="text-lg font-semibold">Nombre del equipo</label>
              <input id="nombre" autoComplete="off" value={nombre} aria-invalid={!!errores.nombre}
                aria-describedby="error-nombre" onChange={(e) => setNombre(e.target.value)} className="entrada mt-2" />
              {error('nombre')}
            </div>
          )}
          <div>
            <h2 className="mb-3 text-2xl">¿Es su primera temporada?</h2>
            <Opciones etiqueta="¿Es su primera temporada?" valor={primera} alCambiar={setPrimera}
              opciones={[{ valor: true, texto: 'Sí' }, { valor: false, texto: 'No' }]} />
            {error('primera_temporada')}
          </div>
          {proximos.length > 0 && (
            <div>
              <h2 className="mb-3 text-2xl">¿A qué regional van?</h2>
              <Opciones enLista etiqueta="¿A qué regional van?" valor={elegido ?? NO_SE} alCambiar={setCodigo}
                opciones={[
                  ...proximos.map((e) => ({ valor: e.codigo, texto: `${e.nombre}, ${rango(e.inicio, e.fin)}` })),
                  { valor: NO_SE, texto: 'Todavía no sé' },
                ]} />
            </div>
          )}
          {error('general')}
          <button className="boton boton-principal min-h-16 w-full text-xl" disabled={guardando}>Empezar</button>
        </div>
      </form>
    </main>
  )
}
