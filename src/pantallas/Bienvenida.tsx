import { useState, type FormEvent } from 'react'
import { ElegirArchivo } from '../componentes/ElegirArchivo'
import { LeerQR } from '../componentes/LeerQR'
import { Opciones } from '../componentes/Opciones'
import { LogoFTC } from '../componentes/Placa'
import { SelectorEvento } from '../componentes/SelectorEvento'
import { SelectorPais } from '../componentes/SelectorPais'
import { usarCatalogo, usarPaises } from '../componentes/usarCatalogo'
import { revisarAlmacen } from '../datos/almacenamiento'
import { bd } from '../datos/bd'
import { mismaCiudad, type EventoCatalogo } from '../datos/catalogo'
import { esquemaInicio, iniciar } from '../datos/iniciar'
import { AvisoArchivo, empezarConArchivo, leerArchivo } from '../intercambio/importar'
import { diasPara } from '../logica/fechas'

/** `cuenta`: el equipo con el que se inició sesión. Su número ya no se pregunta. */
export function Bienvenida({ cuenta }: { cuenta?: { numero: number; nombre: string } }) {
  const [pais, setPais] = useState('mexico')
  const catalogo = usarCatalogo(pais)
  const paises = usarPaises()
  const [numero, setNumero] = useState(cuenta ? String(cuenta.numero) : '')
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [primera, setPrimera] = useState<boolean>()
  // undefined = no ha elegido; null = todavía no sabe
  const [evento, setEvento] = useState<EventoCatalogo | null>()
  const [modo, setModo] = useState<'coach' | 'scout'>('coach')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  const encontrado = catalogo?.equipos.find((e) => e.numero === Number(numero))
  // Si hay un evento próximo en su ciudad, ya sale elegido.
  const elegido = evento !== undefined ? evento
    : catalogo?.eventos.find((e) => diasPara(e.inicio, e.fin) !== null && mismaCiudad(e.ciudad, encontrado?.ciudad)) ?? null

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const r = esquemaInicio.safeParse({
      ...encontrado,
      numero: numero ? Number(numero) : undefined,
      nombre: encontrado?.nombre ?? nombre,
      primera_temporada: primera,
      pais: { id: pais, nombre: paises?.paises.find((p) => p.id === pais)?.nombre ?? 'México' },
      evento: elegido,
      modo,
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

  async function conArchivo(archivo: File) {
    setErrores({})
    setGuardando(true)
    try {
      const leido = await leerArchivo(archivo)
      if (cuenta && leido.contenido.espacio.numero !== cuenta.numero) throw new AvisoArchivo(`Ese archivo es del equipo ${leido.contenido.espacio.numero} y entraste con la cuenta del ${cuenta.numero}.`)
      await empezarConArchivo(bd, leido)
      void revisarAlmacen().catch(() => null)
    } catch (e) {
      setErrores({ archivo: e instanceof AvisoArchivo ? e.message : 'No se pudo guardar. Revisa que haya espacio libre en el dispositivo.' })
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
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-titulo text-3xl leading-none font-semibold">Sacbé</p>
                <p className="mt-1.5 text-base leading-tight">De Zero-Ohms Robotics,<br />FTC 39538</p>
              </div>
              <LogoFTC sobreVino />
            </div>
            <h1 className="mt-6 text-4xl text-crema">{cuenta ? 'Prepara este dispositivo' : '¿De qué equipo eres?'}</h1>
            <label htmlFor="numero" className="mt-5 block text-lg">Número de equipo</label>
            <input id="numero" inputMode="numeric" autoComplete="off" maxLength={5} value={numero} readOnly={!!cuenta}
              aria-invalid={!!errores.numero} aria-describedby="error-numero"
              onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
              className="bisel mt-2 block h-24 w-full bg-crema text-center font-titulo text-6xl font-semibold text-vino tabular-nums outline-offset-4" />
            {errores.numero && <p id="error-numero" className="mt-2 text-lg font-semibold">{errores.numero}</p>}
            <div aria-live="polite" className="mt-4 min-h-14">
              {!encontrado && cuenta && <p className="font-titulo text-2xl font-semibold">{cuenta.nombre}</p>}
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
          <div>
            <h2 className="mb-3 text-2xl">¿De qué país son?</h2>
            <SelectorPais valor={pais} alCambiar={(p) => { setPais(p); setEvento(undefined) }} />
            {catalogo === null && !cuenta && <p className="mt-2 text-lg">Sin internet no se puede buscar en ese país. Escribe el nombre de tu equipo.</p>}
          </div>
          {!encontrado && !cuenta && (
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
          <div>
            <h2 className="mb-3 text-2xl">¿A qué evento van?</h2>
            <SelectorEvento key={pais} pais={pais} estado={encontrado?.estado} valor={elegido} alCambiar={setEvento} />
            <button type="button" aria-pressed={elegido === null} onClick={() => setEvento(null)}
              className={`boton mt-2 w-full justify-start ${elegido === null ? 'boton-principal' : 'bg-superficie'}`}>
              {elegido === null && '✓ '}Todavía no sé
            </button>
          </div>
          <div>
            <h2 className="mb-3 text-2xl">¿Quién usa este dispositivo?</h2>
            <Opciones etiqueta="¿Quién usa este dispositivo?" valor={modo} alCambiar={setModo}
              opciones={[{ valor: 'coach', texto: 'El coach' }, { valor: 'scout', texto: 'Los scouts' }]} />
            <p className="mt-2 text-lg text-suave">Se puede cambiar después en Más.</p>
          </div>
          {error('general')}
          <button className="boton boton-principal min-h-16 w-full text-xl" disabled={guardando}>Empezar</button>
          <div className="border-t-2 border-borde pt-6">
            <h2 className="text-2xl">¿Tu equipo ya usa Sacbé?</h2>
            <p className="mt-2 mb-4 text-lg">Empieza con un archivo (tu respaldo o la lista de tu coach), o lee los códigos QR de otro dispositivo.</p>
            <ElegirArchivo etiqueta="Elegir archivo" ocupado={guardando} alElegir={([a]) => void conArchivo(a!)} />
            <LeerQR ocupado={guardando} alLeer={(a) => void conArchivo(a)} />
            <div role="alert">{error('archivo')}</div>
          </div>
        </div>
      </form>
    </main>
  )
}
