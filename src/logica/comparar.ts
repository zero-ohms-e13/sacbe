import type { Datos } from '../datos/tipos'
import { puntuacion } from '../juego/biobuzz'
import { alianzaDe } from '../juego/biobuzz/campo'
import { contestado } from './ficha'
import type { Media, Promedios, Veces } from './partidos'
import { maximos, type NuevoPuntaje } from './puntajes'

export type Estado = 'Coincide' | 'Diferente' | 'Falta ver' | 'Sin preguntar'
export interface Tema { tema: string; estado: Estado; dicho: string | null; visto: string | null }

const MINIMO = 2 // con menos partidos no se compara
const uno = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 1 })
export const partidosTexto = (n: number) => `${n} ${n === 1 ? 'partido' : 'partidos'}`
const enCuantos = (v: Veces, si: string, no: string) => (v.si === 0 ? `${no} en ${partidosTexto(v.partidos)}` : `${si} en ${v.si} de ${partidosTexto(v.partidos)}`)

function estado(dicho: string | null, base: number, igual: () => boolean): Estado {
  if (dicho === null) return 'Sin preguntar'
  return base < MINIMO ? 'Falta ver' : igual() ? 'Coincide' : 'Diferente'
}

/** Compara lo que dijo un equipo con lo que se vio. Da los números y no opina. */
export function dichoVisto(f: Datos, p: Promedios, puntajes: NuevoPuntaje[]): Tema[] {
  const veces = (tema: string, dicho: string | null, v: Veces | null, si: string, no: string, igual: (v: Veces) => boolean): Tema =>
    ({ tema, dicho, visto: v && enCuantos(v, si, no), estado: estado(dicho, v?.partidos ?? 0, () => igual(v!)) })
  const texto = (campo: string) => (contestado(f[campo]) ? String(f[campo]) : null)
  const media = (m: Media | null) => (m ? uno(m.promedio) : 'sin dato')

  const ciclos = contestado(f.ciclos_partido) ? Number(f.ciclos_partido) : null
  // Quien no tiene autónomo tampoco hace LEAVE ni PARK con él.
  const acciones = contestado(f.auto_acciones) ? (f.auto_acciones as string[]) : f.tiene_auto === 'No' ? [] : null
  const accion = (cual: string) => acciones && (acciones.includes(cual) ? 'Sí lo hace' : 'No lo hace')
  // Si lo hace, basta con verlo en la mitad de sus partidos.
  const alMenosMitad = (cual: string) => (v: Veces) => (acciones!.includes(cual) ? v.si * 2 >= v.partidos : v.si === 0)
  const auto = texto('tiene_auto')
  const flower = texto('flower')
  const park = texto('teleop_park')
  const falla = contestado(f.mecanismo_problema) ? (f.mecanismo_problema as string[]) : null

  const conAliado = maximos(puntajes).find((r) => r.texto === 'Con aliado, sin fouls')!.por
  const vistos = puntajes.filter((x) => x.fuente !== 'lo_dijo_el_equipo' && x.contexto !== 'practica_solo' && x.puntos_sin_fouls !== null)
  const maxDicho = conAliado.lo_dijo_el_equipo?.puntos ?? null
  const maxVisto = vistos.length ? Math.max(...vistos.map((x) => x.puntos_sin_fouls!)) : null

  return [
    {
      tema: 'Ciclos por partido', dicho: ciclos === null ? null : `${ciclos} ciclos`,
      visto: p.ciclos && `${uno(p.ciclos.promedio)} en promedio, ${partidosTexto(p.ciclos.partidos)} (AUTO ${media(p.ciclosAuto)}, TeleOp ${media(p.ciclosTeleop)})`,
      estado: estado(ciclos === null ? null : '', p.ciclos?.partidos ?? 0, () => Math.abs(ciclos! - p.ciclos!.promedio) < 2),
    },
    veces('Autónomo', auto, p.autoCompleto, 'Completo', 'No salió completo', (v) =>
      auto === 'Sí, confiable' ? v.si * 3 >= v.partidos * 2 : auto === 'Sí, a veces falla' ? v.si > 0 : v.si === 0),
    veces('LEAVE en AUTO', accion('LEAVE'), p.leave, 'Lo hizo', 'No lo hizo', alMenosMitad('LEAVE')),
    veces('PARK en AUTO', accion('PARK'), p.parkAuto, 'Lo hizo', 'No lo hizo', alMenosMitad('PARK')),
    veces('FLOWER', flower, p.flower, 'La usó', 'No la usó', (v) => (flower === 'Sí, funciona' ? v.si > 0 : flower === 'Sí, pero falla' || v.si === 0)),
    veces('PARK al final', park, p.parkFinal, 'Lo hizo', 'No lo hizo', (v) => (park === 'Siempre' ? v.si === v.partidos : park === 'A veces' ? v.si > 0 : v.si === 0)),
    veces('Fallas', falla && (falla.includes('Ninguno') ? 'Nada les falla' : `Les falla: ${falla.join(', ')}`), p.fallas, 'Tuvo fallas', 'Sin fallas',
      (v) => !falla!.includes('Ninguno') || v.si === 0),
    {
      tema: 'Puntaje más alto con aliado, sin fouls', dicho: maxDicho === null ? null : `${maxDicho} puntos`,
      visto: maxVisto === null ? null : `${maxVisto} puntos, de ${vistos.length} ${vistos.length === 1 ? 'puntaje' : 'puntajes'}`,
      // La diferencia que cuenta es lo que vale un TIP.
      estado: estado(maxDicho === null ? null : '', vistos.length, () => Math.abs(maxDicho! - maxVisto!) < puntuacion.puntos.teleop.tip),
    },
  ]
}

export interface Aviso { bueno: boolean; texto: string }

/** Avisos al juntar su robot con el nuestro. Cada uno dice la razón; no hay calificación única. */
export function avisos(nuestro: Datos, suyo: Datos): Aviso[] {
  const lista: Aviso[] = []
  const poner = (bueno: boolean, texto: string) => lista.push({ bueno, texto })
  const arreglo = (d: Datos, c: string) => (Array.isArray(d[c]) ? (d[c] as string[]) : [])
  const conAuto = (d: Datos) => contestado(d.tiene_auto) && d.tiene_auto !== 'No'

  if (nuestro.tiene_auto === 'No' && suyo.tiene_auto === 'No') poner(false, 'Ninguno de los dos tiene autónomo.')
  else if (nuestro.tiene_auto === 'No' && suyo.tiene_auto === 'Sí, confiable') poner(true, 'Tienen autónomo confiable y nosotros no.')
  if (conAuto(suyo)) {
    const en = (d: Datos, a: 'roja' | 'azul') => arreglo(d, 'auto_posiciones').filter((c) => alianzaDe(c) === a)
    if (conAuto(nuestro)) {
      let libres = 0
      for (const a of ['roja', 'azul'] as const) {
        const [n, s] = [en(nuestro, a), en(suyo, a)]
        if (n.length === 0 || s.length === 0) continue
        if (n.length === 1 && s.length === 1 && n[0] === s[0]) poner(false, `En la alianza ${a}, los dos autónomos arrancan solo de ${n[0]}.`)
        else libres++
      }
      if (libres === 2) poner(true, 'Los dos autónomos pueden arrancar de lugares distintos en las dos alianzas.')
    }
    const lados = arreglo(suyo, 'auto_lados')
    const [roja, azul] = [lados.includes('Alianza roja'), lados.includes('Alianza azul')]
    if (roja !== azul) poner(false, `Su autónomo solo funciona en la alianza ${roja ? 'roja' : 'azul'}.`)
    if (arreglo(suyo, 'auto_adaptar_detalle').includes('Retraso al inicio')) poner(true, 'Pueden retrasar su autónomo para no estorbarnos.')
    if (String(suyo.auto_adaptar ?? '').startsWith('Muy fácil')) poner(true, 'Cambian su autónomo al iniciar, sin subir código.')
    if (suyo.auto_adaptar === 'No pueden') poner(false, 'No pueden cambiar su autónomo.')
  }

  const hace = (d: Datos) => d.flower === 'Sí, funciona'
  if (contestado(suyo.flower) && contestado(nuestro.flower)) {
    if (hace(suyo) && hace(nuestro)) poner(false, 'Los dos hacen FLOWER: hay que acordar quién va a cuál.')
    else if (hace(suyo)) poner(true, nuestro.flower === 'No' ? 'Hacen FLOWER y nosotros no.' : 'Su FLOWER ya funciona y la nuestra todavía no.')
    else if (!hace(nuestro)) poner(false, 'Ninguno de los dos tiene lista la FLOWER.')
  }

  const [n, s] = [nuestro.elementos, suyo.elementos]
  if (contestado(n) && contestado(s) && n !== 'Los dos' && s !== 'Los dos') {
    if (n === s) poner(false, `Los dos robots agarran ${String(n).toLowerCase().replace(/pollen|nectar/, (x) => x.toUpperCase())}.`)
    else poner(true, 'Uno agarra POLLEN y el otro NECTAR.')
  }
  const pegado = (d: Datos) => arreglo(d, 'zonas_tiro').length === 1 && arreglo(d, 'zonas_tiro')[0] === 'Pegado a la HIVE'
  if (pegado(nuestro) && pegado(suyo)) poner(false, 'Los dos lanzan solo pegados a la HIVE y se pueden estorbar.')
  const enfoque = arreglo(suyo, 'teleop_enfoque')
  if (enfoque.includes('Pasarle elementos al aliado')) poner(true, 'Le pasan elementos a su aliado.')
  if (enfoque.includes('Defensa')) poner(true, 'Hacen defensa.')
  return lista
}
