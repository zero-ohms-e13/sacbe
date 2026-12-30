import type { BaseSacbe } from '../datos/bd'
import type { Ajustes, Equipo, Medio, Rastro } from '../datos/tipos'
import { fusionar, type Diferencia, type Version } from '../logica/fusion'
import { esquemaArchivo, type Contenido } from './formato'
import { abrirZip } from './zip'

/** Aviso que se puede enseñar tal cual. */
export class AvisoArchivo extends Error {}

export interface Leido {
  contenido: Contenido
  logos: Map<string, Blob>
  medios: Map<string, Blob>
}

export async function leerArchivo(archivo: Blob): Promise<Leido> {
  let zip: Awaited<ReturnType<typeof abrirZip>>
  try {
    zip = await abrirZip(archivo)
  } catch {
    throw new AvisoArchivo('Ese archivo no es de Sacbé o llegó incompleto. Pide que lo manden otra vez.')
  }
  const leerJson = zip.get('datos.json')
  let crudo: unknown
  try {
    crudo = JSON.parse(new TextDecoder().decode(await leerJson!()))
  } catch {
    throw new AvisoArchivo('Ese archivo no es de Sacbé o llegó incompleto. Pide que lo manden otra vez.')
  }
  if (typeof (crudo as { version?: unknown })?.version === 'number' && (crudo as { version: number }).version > 1) {
    throw new AvisoArchivo('Ese archivo viene de una versión más nueva. Actualiza la app en este dispositivo.')
  }
  const r = esquemaArchivo.safeParse(crudo)
  if (!r.success) throw new AvisoArchivo('Ese archivo tiene datos que la app no entiende. No se cambió nada.')

  const logos = new Map<string, Blob>()
  const medios = new Map<string, Blob>()
  try {
    for (const e of r.data.tablas.equipos) {
      const b = await zip.get(`logos/${e.id}`)?.()
      if (b) logos.set(e.id, new Blob([b], { type: 'image/png' }))
    }
    for (const m of r.data.tablas.medios) {
      const b = await zip.get(`medios/${m.id}`)?.()
      if (b && m.clase?.startsWith(m.tipo === 'foto' ? 'image/' : 'video/')) medios.set(m.id, new Blob([b], { type: m.clase }))
    }
  } catch {
    throw new AvisoArchivo('El archivo llegó dañado. No se cambió nada. Pide que lo manden otra vez.')
  }
  return { contenido: r.data, logos, medios }
}

export interface Resumen {
  equipos: number
  fichasNuevas: number
  fichasActualizadas: number
  puntajes: number
  fotos: number
  videos: number
  partidos: number
  observaciones: number
  contactos: number
  diferencias: (Diferencia & { numero: number })[]
  relojAdelantado: boolean
}

const RASTRO = ['autor', 'dispositivo', 'actualizado_at', 'horas', 'historial'] as const
const rastroDe = (r: Rastro) => Object.fromEntries(RASTRO.map((k) => [k, r[k]])) as unknown as Rastro
const CAMPOS_EQUIPO = ['nombre', 'escuela', 'ciudad', 'estado', 'pais', 'anio_rookie', 'descripcion'] as const
const CAMPOS_PARTIDO = ['rojo1', 'rojo2', 'azul1', 'azul2', 'resultado'] as const
const elegir = (o: object, campos: readonly string[]) => Object.fromEntries(campos.map((c) => [c, (o as Record<string, unknown>)[c]]))
const conRastro = (valores: Record<string, unknown>, r: Rastro): Version => ({ valores, ...rastroDe(r) })
function sinValores({ valores: _, ...r }: Version): Rastro { return r }

/** Junta un archivo con lo que ya hay. Todo o nada: si algo falla, no cambia nada. */
export async function juntar(bd: BaseSacbe, { contenido, logos, medios }: Leido, ahora = new Date()): Promise<Resumen> {
  const t = contenido.tablas
  const resumen: Resumen = {
    equipos: 0, fichasNuevas: 0, fichasActualizadas: 0, puntajes: 0, fotos: 0, videos: 0, partidos: 0, observaciones: 0, contactos: 0, diferencias: [],
    relojAdelantado: new Date(contenido.creado_at).getTime() > ahora.getTime() + 10 * 60_000,
  }
  await bd.transaction('rw', bd.tables, async () => {
    const ajustes = (await bd.ajustes.get('este'))!
    if (contenido.espacio.id !== ajustes.espacio_id) {
      throw new AvisoArchivo(`Ese archivo es del equipo ${contenido.espacio.numero}. El scouting de cada equipo no se junta con el de otro.`)
    }
    const borrados = new Set((await bd.borrados.toArray()).map((b) => `${b.tabla}|${b.id}`))
    const vivo = (tabla: string, id: string) => !borrados.has(`${tabla}|${id}`)

    // 1. Equipos: se emparejan por número, porque dos tabletas pudieron crear el mismo.
    const numeroDe = new Map<string, number>()
    const equipoLocal = new Map<string, string>()
    for (const e of t.equipos) {
      const logo_blob = logos.get(e.id) ?? null
      const previo = await bd.equipos.where('numero').equals(e.numero).first()
      equipoLocal.set(e.id, previo?.id ?? e.id)
      numeroDe.set(e.id, e.numero)
      if (!previo) {
        await bd.equipos.add({ ...e, logo_blob })
        resumen.equipos++
        continue
      }
      const { version } = fusionar(conRastro(elegir(previo, CAMPOS_EQUIPO), previo), conRastro(elegir(e, CAMPOS_EQUIPO), e))
      await bd.equipos.put({ ...previo, ...version.valores, ...sinValores(version), ...logoQueQueda(previo, e, logo_blob, version.horas) })
    }

    // 2. Eventos y quién va a cada uno. Lo que el coach quitó no regresa.
    for (const ev of t.eventos) if (ev.espacio_id === ajustes.espacio_id && !(await bd.eventos.get(ev.id))) await bd.eventos.add(ev)
    const eventos = new Set(await bd.eventos.toCollection().primaryKeys())
    for (const { evento_id, equipo_id } of t.evento_equipos) {
      const local = equipoLocal.get(equipo_id)
      if (local && eventos.has(evento_id) && vivo('evento_equipos', `${evento_id}:${numeroDe.get(equipo_id)}`)) {
        await bd.evento_equipos.put({ evento_id, equipo_id: local })
      }
    }
    /** Cambia las referencias a las de este dispositivo; null si apuntan a algo que no viene. */
    const ubicar = <F extends { equipo_id: string; evento_id?: string | null }>(f: F): F | null => {
      const equipo_id = equipoLocal.get(f.equipo_id)
      if (!equipo_id || (f.evento_id && !eventos.has(f.evento_id))) return null
      return { ...f, equipo_id, ...('espacio_id' in f && { espacio_id: ajustes.espacio_id }) }
    }

    // 3. Fichas, campo por campo.
    for (const cruda of t.fichas) {
      const f = ubicar(cruda)
      if (!f) continue
      const previa = await bd.fichas.where('[espacio_id+evento_id+equipo_id]').equals([f.espacio_id, f.evento_id, f.equipo_id]).first()
      if (!previa) {
        await bd.fichas.add(f)
        if (Object.keys(f.datos).length > 0) resumen.fichasNuevas++
        continue
      }
      const r = fusionar(conRastro(previa.datos, previa), conRastro(f.datos, f))
      await bd.fichas.put({
        ...previa, ...sinValores(r.version), datos: r.version.valores,
        version_ficha: previa.version_ficha > f.version_ficha ? previa.version_ficha : f.version_ficha,
      })
      if (r.cambio) resumen.fichasActualizadas++
      resumen.diferencias.push(...r.diferencias.map((d) => ({ ...d, numero: numeroDe.get(cruda.equipo_id)! })))
    }

    // 4. Partidos por evento, tipo y número; observaciones por partido, robot y dispositivo.
    const partidoLocal = new Map<string, string>()
    for (const p of t.partidos) {
      if (!eventos.has(p.evento_id)) continue
      const previo = await bd.partidos.where('[espacio_id+evento_id+tipo+numero]').equals([ajustes.espacio_id, p.evento_id, p.tipo, p.numero]).first()
        // El mismo partido con el número corregido en uno de los dos dispositivos.
        ?? await bd.partidos.get(p.id)
      partidoLocal.set(p.id, previo?.id ?? p.id)
      if (!previo) {
        await bd.partidos.add({ ...p, espacio_id: ajustes.espacio_id })
        resumen.partidos++
        continue
      }
      const { version } = fusionar(conRastro(elegir(previo, CAMPOS_PARTIDO), previo), conRastro(elegir(p, CAMPOS_PARTIDO), p))
      await bd.partidos.put({ ...previo, ...version.valores, ...sinValores(version) })
    }
    for (const cruda of t.observaciones) {
      const partido_id = partidoLocal.get(cruda.partido_id)
      const o = ubicar(cruda)
      if (!o || !partido_id) continue
      const previa = await bd.observaciones.where('[partido_id+equipo_id+dispositivo]').equals([partido_id, o.equipo_id, o.dispositivo]).first()
      if (!previa) {
        await bd.observaciones.add({ ...o, partido_id })
        resumen.observaciones++
        continue
      }
      const { version, cambio } = fusionar(conRastro(previa.datos, previa), conRastro(o.datos, o))
      if (cambio) resumen.observaciones++
      await bd.observaciones.put({ ...previa, ...sinValores(version), datos: version.valores })
    }

    // 5. Lo que no cambia después de guardarse: entra una sola vez, por id.
    for (const crudo of t.puntajes) {
      const p = ubicar(crudo)
      if (!p || !vivo('puntajes', p.id) || (await bd.puntajes.get(p.id))) continue
      await bd.puntajes.add(p)
      resumen.puntajes++
    }
    for (const { clase: _, ...crudo } of t.medios) {
      const blob = medios.get(crudo.id) ?? null
      const m = ubicar(crudo)
      if (!m || (!blob && !m.enlace) || !vivo('medios', m.id) || (await bd.medios.get(m.id))) continue
      const medio: Medio = { ...m, blob, partido_id: (m.partido_id && partidoLocal.get(m.partido_id)) || null }
      await bd.medios.add(medio)
      if (m.tipo === 'foto') resumen.fotos++
      else resumen.videos++
    }
    for (const crudo of t.contactos) {
      const c = ubicar(crudo)
      if (!c || !vivo('contactos', c.id) || (await bd.contactos.get(c.id))
        || (await bd.contactos.where('[equipo_id+tipo+valor]').equals([c.equipo_id, c.tipo, c.valor]).first())) continue
      await bd.contactos.add(c)
      resumen.contactos++
    }

    // 6. Lo del coach solo entra desde un respaldo y en modo Coach.
    if (contenido.tipo === 'respaldo' && ajustes.modo === 'coach') {
      for (const cruda of t.valoraciones) {
        const v = ubicar(cruda)
        if (!v) continue
        const previa = await bd.valoraciones.get([v.espacio_id, v.evento_id, v.equipo_id])
        if (!previa || v.actualizado_at > previa.actualizado_at) await bd.valoraciones.put(v)
      }
    }
    if (contenido.tipo === 'lista' && ajustes.modo === 'scout' && eventos.has(contenido.ajustes.evento_id)) {
      await bd.ajustes.update('este', { evento_id: contenido.ajustes.evento_id })
    }
    const { diferencias, relojAdelantado: _, ...cuentas } = resumen
    // Lo que llegó tampoco está en el último respaldo.
    if (diferencias.length > 0 || Object.values(cuentas).some((n) => n > 0)) await bd.ajustes.update('este', { ultimo_archivo: undefined })
  })
  return resumen
}

/** El logo gana por hora. Se compara por tamaño: no hace falta guardar el que perdió. */
function logoQueQueda(previo: Equipo, nuevo: Contenido['tablas']['equipos'][number], blob: Blob | null, horas: Record<string, string>) {
  const [hPrevio, hNuevo] = [previo.horas.logo_blob ?? '', nuevo.horas.logo_blob ?? '']
  const gana = blob && (!previo.logo_blob || hNuevo > hPrevio || (hNuevo === hPrevio && blob.size > previo.logo_blob.size))
  const hora = gana ? hNuevo : hPrevio
  return {
    logo_blob: gana ? blob : previo.logo_blob, logo_ruta: previo.logo_ruta ?? nuevo.logo_ruta,
    horas: { ...horas, ...(hora && { logo_blob: hora }) },
  }
}

/** Dispositivo nuevo: empieza con un respaldo del coach, o con la lista que el coach hizo para sus scouts. */
export async function empezarConArchivo(bd: BaseSacbe, leido: Leido): Promise<Resumen> {
  const { contenido: c } = leido
  if (c.tipo === 'para_coach') {
    throw new AvisoArchivo('Ese archivo es lo que capturó un scout. Primero elige tu equipo y después recíbelo en Más, Pasar datos.')
  }
  if (!c.tablas.equipos.some((e) => e.numero === c.espacio.numero) || !c.tablas.eventos.some((e) => e.id === c.ajustes.evento_id)) {
    throw new AvisoArchivo('A ese archivo le falta información. Pide que lo hagan otra vez.')
  }
  const dispositivo = crypto.randomUUID()
  return bd.transaction('rw', bd.tables, async () => {
    if (await bd.ajustes.get('este')) throw new AvisoArchivo('Este dispositivo ya tiene equipo.')
    const ajustes: Ajustes = {
      id: 'este', espacio_id: c.espacio.id, ...c.ajustes, dispositivo, modo: c.tipo === 'respaldo' ? 'coach' : 'scout', scout: 1, pin: null,
    }
    await bd.espacios.add(c.espacio)
    await bd.ajustes.add(ajustes)
    if (c.tipo === 'respaldo') await bd.borrados.bulkPut(c.tablas.borrados)
    const resumen = await juntar(bd, leido)
    // Lo que se acaba de recuperar ya está en ese archivo.
    await bd.ajustes.update('este', { ultimo_archivo: new Date().toISOString() })
    return resumen
  })
}
