import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { Opciones } from '../componentes/Opciones'
import { Logo, Placa } from '../componentes/Placa'
import { usarCatalogo, usarPaises } from '../componentes/usarCatalogo'
import { CamposContacto, CamposEquipo } from './campos'
import { TarjetaConsejo } from './Consejos'
import { aprobar, ErrorClaro, leerLogo, lugarDe, reabrir, rechazar, usarLectura, usarPanel, type Panel } from './datos'
import { canales, esquemaEdicion, reservados, type Canal, type EquipoGuardado, type SolicitudGuardada } from './esquema'
import { Campo, Casilla, Formulario, usarTitulo } from './piezas'
import { correoParaConfirmar, revisar, titulos, type Aviso } from './revision'

const fecha = (t: string) => new Date(t).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const estados = { pendiente: 'Pendientes', aprobada: 'Aprobadas', rechazada: 'Rechazadas' } as const
type Estado = keyof typeof estados
const nombreDe = (s: SolicitudGuardada, equipos: EquipoGuardado[]) =>
  s.tipo === 'publicar' || s.tipo === 'scouting' ? s.datos.nombre : equipos.find((e) => e.numero === s.datos.numero)?.nombre ?? ''
const SinPanel = () => <p role="alert" className="contenido pt-8 text-lg">No se pudieron abrir las solicitudes. Revisa tu internet y vuelve a intentar.</p>

export function Solicitudes() {
  usarTitulo('Solicitudes')
  const panel = usarPanel()
  const [params, setParams] = useSearchParams()
  const hecho = (useLocation().state as { hecho?: string } | null)?.hecho
  if (panel === undefined) return null
  if (panel === null) return <SinPanel />
  const estado = (Object.keys(estados) as Estado[]).find((e) => e === params.get('ver')) ?? 'pendiente'
  const cuantas = (e: Estado) => panel.solicitudes.filter((s) => s.estado === e).length
  // Las pendientes van de la más antigua a la más nueva: así nadie se queda esperando.
  const lista = panel.solicitudes.filter((s) => s.estado === estado)
    .sort((a, b) => a.creado_at.localeCompare(b.creado_at) * (estado === 'pendiente' ? 1 : -1))

  return (
    <div className="contenido pt-8">
      <h1 className="text-4xl">Solicitudes</h1>
      <p role="status" className="mt-3 text-lg font-semibold empty:hidden">{hecho && `✓ ${hecho}`}</p>
      <div className="mt-6 max-w-2xl">
        <Opciones etiqueta="Ver" valor={estado} alCambiar={(e) => setParams(e === 'pendiente' ? {} : { ver: e }, { replace: true })}
          opciones={(Object.keys(estados) as Estado[]).map((e) => ({ valor: e, texto: `${estados[e]} (${cuantas(e)})` }))} />
      </div>
      <ul className="mt-5">
        {lista.map((s) => (
          <li key={s.id} className="border-b-2 border-borde">
            <Link to={`/admin/${s.id}`} className="flex min-h-20 items-center gap-3 py-3">
              <Placa numero={s.datos.numero} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-semibold">{titulos[s.tipo]}</span>
                <span className="block text-base break-words text-suave">{[nombreDe(s, panel.equipos), fecha(s.creado_at)].filter(Boolean).join(' · ')}</span>
              </span>
              <span aria-hidden="true" className="text-2xl text-suave">›</span>
            </Link>
          </li>
        ))}
      </ul>
      {lista.length === 0 && <p className="mt-2 text-lg">{estado === 'pendiente' ? 'No hay nada por revisar.' : 'Todavía no hay ninguna.'}</p>}
    </div>
  )
}

export function Solicitud() {
  const { id } = useParams()
  const panel = usarPanel()
  const s = panel?.solicitudes.find((x) => x.id === id)
  usarTitulo(s ? `${titulos[s.tipo]} ${s.datos.numero}` : 'Solicitud')
  if (panel === undefined) return null
  if (panel === null) return <SinPanel />
  if (!s) {
    return (
      <div className="contenido pt-8">
        <h1 className="text-3xl">Esa solicitud ya no está</h1>
        <Link to="/admin" className="boton boton-principal mt-6">Ver solicitudes</Link>
      </div>
    )
  }
  return <Revision key={s.id} s={s} panel={panel} />
}

const marcas = { bien: ['✓', ''], cuidado: ['!', 'font-semibold'], alto: ['✕', 'font-semibold text-error'] } as const
const Avisos = ({ lista }: { lista: Aviso[] }) => (
  <ul className="mt-3 max-w-prose space-y-2">
    {lista.map((a) => (
      <li key={a.texto} className={`flex gap-3 text-lg ${marcas[a.tipo][1]}`}>
        <span aria-hidden="true" className="bisel grid size-7 shrink-0 place-items-center border-2 border-current text-base font-semibold">{marcas[a.tipo][0]}</span>{a.texto}
      </li>
    ))}
  </ul>
)

function Revision({ s, panel }: { s: SolicitudGuardada; panel: Panel }) {
  const ir = useNavigate()
  const paises = usarPaises()
  const actual = panel.equipos.find((e) => e.numero === s.datos.numero)
  const pais = s.tipo === 'publicar' || s.tipo === 'scouting' ? s.datos.pais : actual?.pais
  const idPais = pais === 'México' ? 'mexico' : paises?.paises.find((p) => p.nombre === pais)?.id
  const catalogo = usarCatalogo(idPais ?? 'mexico')
  const deCatalogo = idPais && catalogo ? catalogo.equipos.find((e) => e.numero === s.datos.numero) ?? null : undefined
  // Mientras llega el catálogo no se avisa nada, para que la lista no cambie sola.
  const cargando = catalogo === undefined || (!idPais && !paises)
  const avisos = cargando ? [] : revisar(s, panel.equipos, panel.solicitudes, deCatalogo)
  const bloqueada = avisos.some((a) => a.tipo === 'alto')
  const correo = correoParaConfirmar(s, panel.equipos)

  const [confirmado, setConfirmado] = useState(false)
  const [error, setError] = useState('')
  const [falla, setFalla] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const zona = useRef<HTMLDivElement>(null)
  useEffect(() => { if (error) zona.current?.querySelector('input')?.focus() }, [error])

  async function resolver(accion: () => Promise<string | void>, hecho: string) {
    if (ocupado) return
    setFalla('')
    setOcupado(true)
    let aviso: string | void
    try {
      aviso = await accion()
    } catch (x) {
      setOcupado(false)
      return setFalla(x instanceof ErrorClaro ? x.message : 'No se pudo guardar. Quizá alguien más ya la resolvió. Vuelve a abrir las solicitudes.')
    }
    await ir('/admin', { state: { hecho: [hecho, aviso].filter(Boolean).join(' ') } })
  }
  async function aceptar(equipo?: EquipoGuardado) {
    if (!confirmado) return setError('Primero confirma con el equipo')
    const n = s.datos.numero
    await resolver(() => aprobar(s.id, equipo), {
      publicar: `El ${n} ya está en el directorio.`, corregir: `Se corrigieron los datos del ${n}.`, baja: `El ${n} ya no está en el directorio.`, consejo: `Se publicó el consejo del ${n}.`, scouting: `El ${n} ya puede entrar a Scouting.`,
    }[s.tipo])
  }
  const confirmar = (
    <div ref={zona} className="max-w-prose">
      <h2 className="text-2xl">Confirma con el equipo</h2>
      <p className="mt-2 text-lg">Cualquiera puede llenar el formulario. Escribe al correo {actual && s.tipo !== 'publicar' ? 'registrado' : 'del equipo'} y espera su respuesta.</p>
      {correo && (
        <a className="boton mt-3 bg-superficie py-2 wrap-anywhere" href={`mailto:${correo}?subject=${encodeURIComponent(`Sacbé: ${titulos[s.tipo].toLowerCase()} (${s.datos.numero})`)}`}><span className="min-w-0">Escribir a {correo}</span></a>
      )}
      <div className="mt-2"><Casilla valor={confirmado} alCambiar={(v) => { setConfirmado(v); setError('') }} error={error}>El equipo confirmó que mandó esta solicitud.</Casilla></div>
    </div>
  )

  return (
    <div className="contenido pt-6">
      <Link to="/admin" className="inline-flex min-h-11 items-center text-lg font-semibold underline">‹ Solicitudes</Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Placa numero={s.datos.numero} grande />
        <h1 className="text-4xl">{titulos[s.tipo]}</h1>
      </div>
      <p className="mt-2 text-lg text-suave">{[s.tipo !== 'publicar' && s.tipo !== 'scouting' && actual?.nombre, `Llegó el ${fecha(s.creado_at)}`].filter(Boolean).join(' · ')}</p>

      {s.estado === 'pendiente' && avisos.length > 0 && (
        <section className="mt-6"><h2 className="text-2xl">Lo que revisó la app</h2><Avisos lista={avisos} /></section>
      )}
      {s.estado !== 'pendiente' && (
        <p className="mt-6 max-w-prose text-lg"><strong>{s.estado === 'aprobada' ? 'Aprobada.' : 'Rechazada.'}</strong> {s.motivo}</p>
      )}

      <section className="mt-8">
        <h2 className="text-2xl">{s.tipo === 'corregir' || s.tipo === 'baja' ? 'Lo que piden' : 'Lo que mandaron'}</h2>
        <div className="bisel mt-3 max-w-2xl border-2 border-borde bg-superficie p-4 sm:p-6"><Contenido s={s} /></div>
      </section>

      {s.estado === 'pendiente' && (
        <>
          {!bloqueada && <div className="mt-10">{confirmar}</div>}
          {!bloqueada && !cargando && (s.tipo === 'corregir' && actual
            ? <div className="mt-10"><Correccion equipo={actual} idPais={idPais ?? ''} alGuardar={aceptar} /></div>
            : (
              <button className="boton boton-principal mt-4 min-h-16 w-full max-w-2xl text-xl" onClick={() => void aceptar()}>
                {{ baja: 'Quitar del directorio', scouting: 'Aprobar cuenta' }[s.tipo as string] ?? 'Aprobar y publicar'}
              </button>
            ))}
          <p role="alert" className="mt-3 text-lg font-semibold text-error empty:hidden">{falla}</p>
          <Rechazo alRechazar={(motivo) => resolver(() => rechazar(s.id, motivo), `Se rechazó la solicitud del ${s.datos.numero}.`)} />
        </>
      )}
      {s.estado === 'rechazada' && (
        <button className="boton mt-6 bg-superficie" onClick={() => void resolver(() => reabrir(s.id), `La solicitud del ${s.datos.numero} volvió a pendientes.`)}>Volver a revisar</button>
      )}
    </div>
  )
}

const Dato = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="min-w-0"><dt className="text-base text-suave">{titulo}</dt><dd className="text-lg font-semibold break-words">{children}</dd></div>
)

function Contenido({ s }: { s: SolicitudGuardada }) {
  if (s.tipo === 'consejo') return <TarjetaConsejo consejo={{ id: s.id, ...s.datos }} />
  if (s.tipo === 'scouting') {
    return (
      <>
        <p className="text-lg">Un adulto del equipo pide entrar a Scouting. Al aprobar, queda como coach y solo ve lo de su equipo.</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <Dato titulo="Equipo">{s.datos.nombre}</Dato><Dato titulo="País">{s.datos.pais}</Dato><Dato titulo="Correo con el que entra">{s.datos.correo}</Dato>
        </dl>
      </>
    )
  }
  if (s.tipo !== 'publicar') {
    return <p className="text-lg whitespace-pre-line">{s.datos.mensaje || 'Piden quitar al equipo. No dejaron mensaje.'}</p>
  }
  return <Registro id={s.id} e={s.datos} />
}

function Registro({ id, e }: { id: string; e: EquipoGuardado }) {
  const logo = usarLectura(useCallback(() => leerLogo(id), [id]))
  return (
    <>
      <div className="flex items-start gap-4">
        <Logo ruta={logo?.logo} nombre={e.nombre} grande />
        <div className="min-w-0">
          <p className="font-titulo text-2xl font-semibold break-words">{e.nombre}</p>
          <p className="text-lg">{lugarDe(e)}</p>
        </div>
      </div>
      {logo === null && <p role="alert" className="mt-4 text-lg font-semibold text-error">No se pudo abrir su logo. Recarga la página antes de aprobar.</p>}
      {e.descripcion && <p className="mt-4 text-lg">{e.descripcion}</p>}
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {e.escuela && <Dato titulo="Escuela">{e.escuela}</Dato>}
        {e.anio_rookie && <Dato titulo="Empezaron en">{e.anio_rookie}</Dato>}
        <Dato titulo="Responden dudas">{e.acepta_mentoria ? 'Sí' : 'No'}</Dato>
        {e.contactos.map((c) => (
          <Dato key={c.tipo} titulo={canales[c.tipo]}>{c.valor}<span className="block text-base font-normal">{c.publico ? 'Se publica' : 'No se publica'}</span></Dato>
        ))}
      </dl>
      <p className="mt-5 border-t-2 border-borde pt-4 text-base">Un adulto lo envió y autorizó la publicación. Revisa que no haya nombres, teléfonos ni fotos de personas.</p>
    </>
  )
}

function Correccion({ equipo, idPais, alGuardar }: { equipo: EquipoGuardado; idPais: string; alGuardar: (e: EquipoGuardado) => Promise<void> }) {
  const valorDe = (c: Canal) => equipo.contactos.find((x) => x.tipo === c)?.valor
  const [v, setV] = useState({
    nombre: equipo.nombre, estado: equipo.estado ?? '', ciudad: equipo.ciudad ?? '', escuela: equipo.escuela ?? '', anio_rookie: String(equipo.anio_rookie ?? ''),
    descripcion: equipo.descripcion ?? '', acepta_mentoria: equipo.acepta_mentoria, logo: equipo.logo, correo: valorDe('correo') ?? '',
    redes: Object.fromEntries(equipo.contactos.filter((c) => c.tipo !== 'correo').map((c) => [c.tipo, c.valor])) as Partial<Record<Canal, string>>,
    publicos: equipo.contactos.filter((c) => c.publico && reservados.includes(c.tipo)).map((c) => c.tipo),
  })
  const poner = (c: Partial<typeof v>) => setV((x) => ({ ...x, ...c }))
  return (
    <>
      <h2 className="text-2xl">Haz los cambios</h2>
      <p className="mt-2 mb-5 max-w-prose text-lg">Estos son los datos de hoy. Cambia solo lo que pidieron.</p>
      <Formulario esquema={esquemaEdicion} valores={{ ...v, numero: String(equipo.numero), pais: equipo.pais }} enviar={alGuardar} boton="Guardar y aprobar">
        {(errores) => (
          <>
            <CamposEquipo pais={idPais} valores={v} poner={poner} errores={errores} />
            <CamposContacto valores={v} poner={poner} errores={errores} />
            <Casilla valor={v.acepta_mentoria} alCambiar={(acepta_mentoria) => poner({ acepta_mentoria })}>Otros equipos pueden escribirles con dudas.</Casilla>
          </>
        )}
      </Formulario>
    </>
  )
}

function Rechazo({ alRechazar }: { alRechazar: (motivo: string) => Promise<void> }) {
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const zona = useId()
  if (!abierto) return <button className="boton mt-4 w-full max-w-2xl bg-superficie" onClick={() => setAbierto(true)}>Rechazar</button>
  return (
    <section aria-labelledby={zona} className="mt-8 max-w-2xl border-t-2 border-borde pt-6">
      <h2 id={zona} className="mb-3 text-2xl">Rechazar la solicitud</h2>
      <Campo etiqueta="¿Por qué?" ayuda="Se guarda con la solicitud. La app no le avisa al equipo: escríbeles tú." error={error}>
        {(p) => <textarea {...p} autoFocus rows={3} maxLength={1000} className="entrada py-3" value={motivo} onChange={(e) => { setMotivo(e.target.value); setError('') }} />}
      </Campo>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="boton flex-1 bg-superficie" onClick={() => setAbierto(false)}>Cancelar</button>
        <button className="boton flex-1 bg-superficie text-error" onClick={() => (motivo.trim() ? void alRechazar(motivo.trim()) : setError('Escribe el motivo'))}>Sí, rechazar</button>
      </div>
    </section>
  )
}
