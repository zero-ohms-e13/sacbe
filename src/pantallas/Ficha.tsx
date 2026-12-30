import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Placa } from '../componentes/Placa'
import { Pregunta } from '../componentes/Pregunta'
import { bd } from '../datos/bd'
import { leerFicha, responder } from '../datos/fichas'
import { autorDe } from '../datos/modo'
import type { Ajustes } from '../datos/tipos'
import { campos, ficha } from '../juego/biobuzz'
import { avance, visible } from '../logica/ficha'
import { SinEquipo } from './SinEquipo'

const rapidas = campos.filter((c) => c.nivel === 'rapida')

export function Ficha({ ajustes }: { ajustes: Ajustes }) {
  const numero = Number(useParams().numero)
  const [conDetalle, setConDetalle] = useState<string[]>([])
  const [fallo, setFallo] = useState(false)
  const datosBd = useLiveQuery(async () => {
    const equipo = await bd.equipos.where('numero').equals(Number.isInteger(numero) ? numero : -1).first()
    const propio = (await bd.espacios.get(ajustes.espacio_id))?.numero === numero
    return { equipo, propio, datos: (equipo && (await leerFicha(bd, ajustes, equipo))?.datos) ?? {} }
  }, [numero, ajustes])
  if (!datosBd) return null
  const { equipo, propio, datos } = datosBd
  if (!equipo) return <SinEquipo />
  const total = avance(rapidas, datos, campos)

  return (
    <div>
      <div className="sticky top-0 z-20 bajo:static border-b-2 border-borde bg-fondo pt-[env(safe-area-inset-top)]">
        <div className="contenido py-3">
          <div className="flex items-center gap-3">
            <Link to={`/equipos/${numero}`} aria-label={`Volver a ${equipo.nombre}`} className="shrink-0"><Placa numero={numero} /></Link>
            <h1 className="min-w-0 flex-1 truncate text-xl">{propio ? 'Nuestro robot' : equipo.nombre}</h1>
            <p className="shrink-0 font-titulo text-xl font-semibold tabular-nums">{total.hechas} de {total.total}</p>
          </div>
          <div role="progressbar" aria-label="Preguntas rápidas contestadas" aria-valuemin={0} aria-valuemax={total.total} aria-valuenow={total.hechas}
            className="mt-2 flex gap-[3px]">
            {Array.from({ length: total.total }, (_, i) => (
              <i key={i} className={`h-3 flex-1 rounded-[3px] border-2 [corner-shape:bevel] ${i < total.hechas ? 'border-acento bg-acento' : 'border-borde'}`} />
            ))}
          </div>
        </div>
      </div>

      <div className="contenido pt-5 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-10">
        <nav aria-label="Temas de la ficha" className="hidden lg:block">
          <ul className="sticky top-28">
            {ficha.grupos.map((g) => {
              const a = avance(g.campos.filter((c) => c.nivel === 'rapida'), datos, campos)
              return (
                <li key={g.id}>
                  <button className="flex min-h-14 w-full items-center justify-between gap-2 border-b-2 border-borde text-left text-lg"
                    onClick={() => document.getElementById(g.id)!.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
                    {g.titulo}<span className="text-base whitespace-nowrap text-suave tabular-nums">{a.hechas}/{a.total}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="max-w-3xl min-w-0">
          <p className="text-lg text-suave">Se guarda solo con cada toque. Anota: <strong>{autorDe(ajustes)}</strong>.</p>
          {ajustes.primera_temporada && (
            <p className="mt-2 text-lg">Las palabras <span className="underline decoration-acento decoration-dotted decoration-[3px] underline-offset-4">con puntitos</span> tienen explicación: tócalas. En las respuestas, toca el «?».</p>
          )}
          {fallo && <p role="alert" className="mt-3 text-lg font-semibold text-error">No se pudo guardar. Revisa el espacio libre del dispositivo.</p>}
          {ficha.grupos.map((g) => {
            const abierto = conDetalle.includes(g.id)
            const detalle = g.campos.filter((c) => c.nivel === 'completa' && visible(c, datos, campos))
            const preguntas = [
              ...g.campos.filter((c) => c.nivel === 'rapida' && visible(c, datos, campos)), ...(abierto ? detalle : []),
            ]
            return (
              <section key={g.id} id={g.id} className="scroll-mt-28 pt-6">
                <h2 className="mb-3 text-3xl">{g.titulo}</h2>
                {preguntas.map((c) => (
                  <Pregunta key={`${equipo.id}-${c.id}`} campo={c} datos={datos}
                    responder={(campo, cambio) => void responder(bd, ajustes, equipo, campo, cambio).then(() => setFallo(false), () => setFallo(true))} />
                ))}
                {(abierto || detalle.length > 0) && (
                  <button aria-expanded={abierto} className="boton w-full bg-superficie"
                    onClick={() => setConDetalle(abierto ? conDetalle.filter((x) => x !== g.id) : [...conDetalle, g.id])}>
                    {abierto ? 'Ocultar detalle' : `Agregar detalle (${detalle.length})`}
                  </button>
                )}
              </section>
            )
          })}
          <Link to={`/equipos/${numero}`} className="boton boton-principal mt-10 min-h-16 w-full text-xl">Listo</Link>
        </div>
      </div>
    </div>
  )
}
