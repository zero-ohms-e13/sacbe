import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CierrePartido } from '../componentes/CierrePartido'
import { ConTerminos } from '../componentes/Globo'
import { Placa } from '../componentes/Placa'
import { usarCatalogo } from '../componentes/usarCatalogo'
import { bd } from '../datos/bd'
import { anotar, asegurarEquipo, leerObservacion } from '../datos/partidos'
import type { Ajustes, Datos } from '../datos/tipos'
import { alternar } from '../logica/ficha'
import { alianzaEn, nombrePartido, reloj, suma, sumarTanda, type Reloj } from '../logica/partidos'

type Fase = 'auto' | 'teleop'
/** La última tanda, para corregir cuántas lanzó. */
interface Tanda { dentro: number; lanzadas: number }
interface Paso { texto: string; antes: Datos; tanda: Tanda | null }
export type Tocar = (texto: string, cambio: (d: Datos) => Datos, tanda?: Tanda | null) => void

const nombresFase = { auto: 'AUTO', transicion: 'Cambio a TeleOp', teleop: 'TeleOp', fin: 'Terminó' }

/** Tablero para seguir a un robot en un partido. Va sin el menú de abajo, para no salirse por error. */
export function Tablero({ ajustes }: { ajustes: Ajustes }) {
  const { id = '', numero: texto } = useParams()
  const numero = Number(texto)
  const ir = useNavigate()
  const catalogo = usarCatalogo(ajustes.pais)
  const [pasos, setPasos] = useState<Paso[]>([])
  const [tanda, setTanda] = useState<Tanda | null>(null)
  const [vista, setVista] = useState<'tablero' | 'cierre'>()
  const [fallo, setFallo] = useState(false)
  const bdDatos = useLiveQuery(async () => {
    const partido = await bd.partidos.get(id)
    const equipo = await bd.equipos.where('numero').equals(Number.isInteger(numero) ? numero : -1).first()
    return { partido, equipo, datos: (partido && equipo && (await leerObservacion(bd, ajustes, id, equipo.id))?.datos) ?? {} }
  }, [id, numero, ajustes])
  const partido = bdDatos?.partido
  const alianza = partido && alianzaEn(partido, numero)
  const falta = !!alianza && !bdDatos?.equipo && catalogo !== undefined
  useEffect(() => {
    if (falta) void asegurarEquipo(bd, ajustes, numero, catalogo?.equipos.find((e) => e.numero === numero)).catch(() => setFallo(true))
  }, [falta]) // eslint-disable-line
  const datos: Datos = bdDatos?.datos ?? {}
  const inicio = datos.inicio as string | undefined
  const tiempo = usarReloj(inicio, !datos.terminada)

  if (!bdDatos) return null
  const { equipo } = bdDatos
  if (!partido || !alianza) {
    return (
      <main className="contenido pt-6">
        <h1 className="text-3xl">Ese robot no está en ese partido</h1>
        <Link to="/partidos" className="boton boton-principal mt-6">Ver partidos</Link>
      </main>
    )
  }
  if (!equipo) return null

  const tocar: Tocar = (texto, cambio, nueva = tanda) => {
    void anotar(bd, ajustes, id, equipo.id, cambio).then((antes) => {
      setPasos((p) => [...p, { texto, antes, tanda }])
      setTanda(nueva)
      setFallo(false)
    }, () => setFallo(true))
  }
  function deshacer() {
    const ultimo = pasos.at(-1)
    if (!ultimo) return
    setPasos(pasos.slice(0, -1))
    setTanda(ultimo.tanda)
    void anotar(bd, ajustes, id, equipo!.id, () => ultimo.antes).catch(() => setFallo(true))
  }
  const empezado = !!inicio || Object.keys(datos).length > 0
  const actual = vista ?? (datos.terminada ? 'cierre' : 'tablero')

  return (
    <main className="pb-28">
      <header className="sticky top-0 z-20 bg-vino pt-[env(safe-area-inset-top)] text-crema">
        <div className="contenido flex items-center gap-3 py-2">
          <Link to="/partidos" aria-label="Volver a partidos" className="grid size-14 shrink-0 place-items-center text-3xl">←</Link>
          <div className="min-w-0 flex-1 bajo:flex bajo:items-center bajo:gap-3">
            <Placa numero={numero} clara />
            <h1 className="mt-1 text-base! leading-tight font-normal! text-crema! bajo:mt-0">{nombrePartido(partido)} · {alianza === 'roja' ? 'Roja' : 'Azul'}</h1>
          </div>
          {inicio && actual === 'tablero' && (
            <div className="shrink-0 text-right bajo:flex bajo:items-center bajo:gap-3">
              <p role="timer" className="font-titulo text-4xl leading-none font-semibold tabular-nums">{minutos(tiempo.resta)}</p>
              <p className="mt-1 text-base leading-tight">{nombresFase[tiempo.fase]}</p>
            </div>
          )}
        </div>
      </header>

      <div className="contenido pt-4 bajo:pt-0">
        {fallo && <p role="alert" className="mb-3 text-lg font-semibold text-error">No se guardó lo último. Revisa el espacio libre del dispositivo.</p>}
        {!empezado ? (
          <div className="mx-auto max-w-xl pt-2">
            <p className="text-xl">Vas a seguir solo al <strong>{numero}</strong>, {equipo.nombre}.</p>
            <button className="boton boton-principal mt-5 min-h-32 w-full text-3xl"
              onClick={() => tocar('Empezar', () => ({ inicio: new Date().toISOString(), se_presento: true }))}>Empezar</button>
            <p className="mt-3 text-lg">Tócalo cuando arranque el partido. El tiempo avanza solo.</p>
            <button className="boton mt-8 w-full bg-superficie"
              onClick={() => { tocar('No se presentó', () => ({ se_presento: false, terminada: true })); setVista('cierre') }}>No se presentó</button>
          </div>
        ) : actual === 'cierre' ? (
          <CierrePartido datos={datos} tocar={tocar} alVolver={() => setVista('tablero')} alGuardar={() => ir('/partidos')}
            camara={`/camara?equipo=${numero}&partido=${id}`} />
        ) : (
          <Botones datos={datos} tiempo={tiempo} conReloj={!!inicio} tanda={tanda} tocar={tocar} />
        )}
      </div>

      {empezado && actual === 'tablero' && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-borde bg-superficie pb-[env(safe-area-inset-bottom)]">
          <div className="contenido flex gap-2 py-2">
            <button className="boton min-w-0 flex-1 bg-fondo px-2 leading-tight" disabled={pasos.length === 0} onClick={deshacer}>
              <span className="line-clamp-2">Deshacer{pasos.length > 0 && `: ${pasos.at(-1)!.texto}`}</span>
            </button>
            <button className={`boton flex-1 px-2 leading-tight ${tiempo.fase === 'fin' ? 'boton-principal' : 'bg-fondo'}`} onClick={() => { setVista('cierre'); scrollTo(0, 0) }}>Terminar partido</button>
          </div>
        </div>
      )}
    </main>
  )
}

function Botones({ datos, tiempo, conReloj, tanda, tocar }: {
  datos: Datos; tiempo: Reloj; conReloj: boolean; tanda: Tanda | null; tocar: Tocar
}) {
  const [aMano, setAMano] = useState<{ en: Fase; fase: Fase }>()
  // Cambia sola con el tiempo. Si la cambian a mano, se respeta hasta la siguiente fase.
  const automatica: Fase = conReloj && (tiempo.fase === 'auto' || tiempo.fase === 'transicion') ? 'auto' : 'teleop'
  const fase = aMano?.en === automatica ? aMano.fase : automatica
  const n = (c: string) => (datos[c] as number | undefined) ?? 0
  const fallas = (datos.fallas as string[] | undefined) ?? []
  const siNo = (campo: string, texto: string) => (
    <Marcar puesto={datos[campo] === true} texto={texto} alTocar={() => tocar(texto, (d) => ({ [campo]: d[campo] === true ? undefined : true }))} />
  )
  const contar = (campo: string, texto: string) => (
    <button key={campo} className="boton min-h-16 justify-between bg-superficie px-3" onClick={() => tocar(`${texto} +1`, (d) => ({ [campo]: suma(d[campo], 1) }))}>
      <span className="text-left leading-tight">+1 {texto}</span>
      <span className="font-titulo text-2xl tabular-nums">{n(campo)}</span>
    </button>
  )

  return (
    <>
      <div role="tablist" aria-label="Parte del partido" className="grid grid-cols-2 gap-2">
        {(['auto', 'teleop'] as const).map((f) => (
          <button key={f} role="tab" aria-selected={fase === f} onClick={() => setAMano({ en: automatica, fase: f })}
            className={`min-h-14 border-b-4 font-titulo text-xl font-semibold ${fase === f ? 'border-acento text-titulo' : 'border-borde text-suave'}`}>
            {f === 'auto' ? 'AUTO' : 'TeleOp'}
          </button>
        ))}
      </div>

      <div className="mt-4 bajo:mt-2 grid gap-x-10 gap-y-6 md:grid-cols-2 md:grid-rows-[auto_1fr] bajo:grid-cols-2">
        <section>
          <h2 className="text-xl">Lanzó: ¿cuántas entraron?</h2>
          <p className="text-lg tabular-nums">Lleva {n(`${fase}_ciclos`)} {n(`${fase}_ciclos`) === 1 ? 'ciclo' : 'ciclos'} en {fase === 'auto' ? 'AUTO' : 'TeleOp'} · {n('pelotas_dentro')} de {n('pelotas_lanzadas')} dentro</p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4].map((d) => (
              <button key={d} aria-label={d === 1 ? 'Entró 1' : `Entraron ${d}`} className="boton boton-principal min-h-20 px-0 font-titulo text-4xl tabular-nums md:min-h-24"
                onClick={() => tocar(`tanda de ${d}`, (x) => sumarTanda(x, fase, d, 4), { dentro: d, lanzadas: 4 })}>{d}</button>
            ))}
          </div>
          <div className="mt-3 flex min-h-14 flex-wrap items-center gap-2">
            <p className="min-w-28 flex-1 text-lg leading-tight">{tanda ? 'De la última, ¿cuántas lanzó?' : 'Cada toque cuenta 1 ciclo y 4 pelotas lanzadas.'}</p>
            {tanda && <span className="flex gap-2">{[1, 2, 3, 4].map((l) => (
              <button key={l} aria-label={`Lanzó ${l}`} aria-pressed={tanda.lanzadas === l} disabled={l < tanda.dentro}
                className={`boton w-12 shrink-0 px-0 text-xl ${tanda.lanzadas === l ? 'boton-principal' : 'bg-superficie'}`}
                onClick={() => l !== tanda.lanzadas && tocar(`lanzó ${l}`, (x) => ({ pelotas_lanzadas: suma(x.pelotas_lanzadas, l - tanda.lanzadas) }), { ...tanda, lanzadas: l })}>{l}</button>
            ))}</span>}
          </div>
        </section>

        <div className="space-y-6 md:row-span-2 bajo:row-span-2">
          {fase === 'auto' && (
            <section>
              <h2 className="mb-2 text-xl">¿Lo hizo en AUTO?</h2>
              <div className="grid grid-cols-2 gap-2">{siNo('auto_leave', 'LEAVE')}{siNo('auto_park', 'PARK')}</div>
            </section>
          )}
          {fase === 'teleop' && (
            <section>
              {/* Siempre en su lugar, para que los botones no se muevan a medio partido. */}
              <h2 className="text-xl">Final del partido</h2>
              <p role="status" className={`mb-2 text-lg ${tiempo.faltaFlower === 0 ? 'font-semibold' : 'text-suave'}`}>
                {!conReloj || tiempo.fase === 'fin' ? 'FLOWER, GARDEN y PARK.' : tiempo.faltaFlower === 0 ? 'Ya se puede la FLOWER.' : `La FLOWER se abre en ${minutos(tiempo.faltaFlower)}.`}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {contar('flower_nectar', 'NECTAR en FLOWER')}
                {contar('flower_pollen', 'POLLEN en FLOWER')}
                {contar('garden', 'GARDEN')}
                {siNo('teleop_park', 'PARK')}
              </div>
            </section>
          )}
          <section>
            <h2 className="mb-2 text-xl">¿Falló?</h2>
            <div className="grid grid-cols-2 gap-2">
              {['Se detuvo', 'Se atoró'].map((f) => (
                <Marcar key={f} texto={f} puesto={fallas.includes(f)}
                  alTocar={() => tocar(f, (d) => ({ fallas: alternar((d.fallas as string[] | undefined) ?? [], f, 'Ninguna') }))} />
              ))}
            </div>
          </section>
          <section>
            <h2 className="mb-2 text-xl"><ConTerminos texto="TIPS de su alianza" /></h2>
            <div className="grid">{contar(`tips_alianza_${fase}`, 'TIP entre los dos robots')}</div>
          </section>
        </div>
        {/* En el celular va al final: durante el partido urgen más los botones de arriba. */}
        <section>
          <h2 className="text-xl">Corregir la cuenta</h2>
          <Cuenta datos={datos} fase={fase} tocar={tocar} />
        </section>
      </div>
    </>
  )
}

function Marcar({ puesto, texto, alTocar }: { puesto: boolean; texto: string; alTocar: () => void }) {
  return <button role="checkbox" aria-checked={puesto} className="boton opcion min-h-16 px-2" onClick={alTocar}>{texto}</button>
}

/** Lo contado, con − y + para corregir. */
function Cuenta({ datos, fase, tocar }: { datos: Datos; fase: Fase; tocar: Tocar }) {
  const filas: [string, ReactNode, string][] = [
    [`${fase}_ciclos`, <ConTerminos key="c" texto="Ciclos" />, 'ciclos'], ['pelotas_lanzadas', 'Lanzadas', 'lanzadas'], ['pelotas_dentro', 'Dentro', 'dentro'],
  ]
  return (
    <dl className="mt-2">
      {filas.map(([campo, texto, corto]) => (
        <div key={campo} className="flex items-center gap-2 border-t-2 border-borde py-1.5">
          <dt className="flex-1 text-lg">{texto}</dt>
          <button aria-label={`Quitar 1 a ${corto}`} className="boton w-14 bg-superficie px-0 text-2xl" onClick={() => tocar(`−1 ${corto}`, (d) => ({ [campo]: suma(d[campo], -1) }))}>−</button>
          <dd data-cuenta={corto} className="w-14 text-center font-titulo text-3xl font-semibold tabular-nums">{(datos[campo] as number | undefined) ?? '–'}</dd>
          <button aria-label={`Sumar 1 a ${corto}`} className="boton w-14 bg-superficie px-0 text-2xl" onClick={() => tocar(`+1 ${corto}`, (d) => ({ [campo]: suma(d[campo], 1) }))}>+</button>
        </div>
      ))}
    </dl>
  )
}

function minutos(segundos: number) {
  const s = Math.ceil(segundos)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** El tiempo sale de la hora de inicio guardada, así que sigue bien aunque se cierre la app. */
function usarReloj(inicio: string | undefined, activo: boolean): Reloj {
  const [ahora, setAhora] = useState(() => Date.now())
  const r = reloj(inicio ? Math.max((ahora - Date.parse(inicio)) / 1000, 0) : 0)
  const corre = !!inicio && activo && r.fase !== 'fin'
  useEffect(() => {
    setAhora(Date.now())
    if (!corre) return
    const t = setInterval(() => setAhora(Date.now()), 200)
    // La pantalla no se apaga mientras corre. Si el dispositivo no puede, no pasa nada.
    let candado: WakeLockSentinel | undefined
    let vigente = true
    navigator.wakeLock?.request('screen').then((c) => { if (vigente) candado = c; else void c.release() }, () => {})
    return () => { vigente = false; clearInterval(t); void candado?.release() }
  }, [corre, inicio])
  const abierta = r.faltaFlower === 0
  useEffect(() => { if (corre && abierta) navigator.vibrate?.(300) }, [corre, abierta])
  return r
}
