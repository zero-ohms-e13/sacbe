import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { agregarContacto } from '../../src/datos/contactos'
import { agregarAlEvento, equiposDelEvento, quitarDelEvento } from '../../src/datos/equipos'
import { leerFicha, responder } from '../../src/datos/fichas'
import { guardarEnlace, guardarVideo, quitarMedio } from '../../src/datos/medios'
import { iniciar } from '../../src/datos/iniciar'
import { agregarPuntaje } from '../../src/datos/puntajes'
import type { Ajustes } from '../../src/datos/tipos'
import { crearArchivo } from '../../src/intercambio/exportar'
import { crearHoja } from '../../src/intercambio/hoja'
import { empezarConArchivo, juntar, leerArchivo } from '../../src/intercambio/importar'
import { abrirZip, crearZip } from '../../src/intercambio/zip'
import { celda, leerCsv } from '../../src/logica/csv'
import { fusionar, type Version } from '../../src/logica/fusion'

let n = 0
async function dispositivo(modo: Ajustes['modo'], numero = 90001) {
  const bd = new BaseSacbe(`intercambio-${n++}`)
  await iniciar(bd, { numero, nombre: 'Nosotros', primera_temporada: true, evento: null, modo, pais: { id: 'mexico', nombre: 'México' } })
  const ajustes = async () => (await bd.ajustes.get('este'))!
  const equipo = async (num: number) => (await bd.equipos.where('numero').equals(num).first())!
  return {
    bd, ajustes, equipo,
    alta: async (num: number) => { await agregarAlEvento(bd, await ajustes(), { numero: num, nombre: `Equipo ${num}` }) },
    contesta: async (num: number, campo: string, v: unknown) => responder(bd, await ajustes(), await equipo(num), campo, () => v),
    dato: async (num: number, campo: string) => (await leerFicha(bd, await ajustes(), await equipo(num)))?.datos[campo],
    archivo: async (tipo: Parameters<typeof crearArchivo>[2], videos = true) => (await crearArchivo(bd, await ajustes(), tipo, videos)).archivo,
    recibe: async (a: Blob) => juntar(bd, await leerArchivo(a)),
  }
}
/** Todo lo guardado, para comprobar que nada cambia. */
const foto = async (bd: BaseSacbe) => JSON.stringify(await Promise.all(bd.tables.map(async (t) => [t.name, await t.toArray()])))
/** Lo mismo pero sin ids ni autores: dos dispositivos deben quedar con el mismo contenido. */
async function contenido(bd: BaseSacbe) {
  const numeros = new Map((await bd.equipos.toArray()).map((e) => [e.id, e.numero]))
  const fichas = await bd.fichas.toArray()
  return {
    equipos: [...numeros.values()].sort(),
    fichas: fichas.map((f) => [numeros.get(f.equipo_id), Object.entries(f.datos).sort(), Object.entries(f.horas).sort(), f.historial.map((h) => [h.campo, h.valor, h.hora])]).sort(),
    puntajes: (await bd.puntajes.toArray()).map((p) => p.id).sort(),
  }
}
const pausa = () => new Promise((r) => setTimeout(r, 3))

test('criterio 3: dos scouts, 15 equipos con 5 repetidos, y repetir el archivo no cambia nada', async () => {
  const [a, b, coach] = [await dispositivo('scout'), await dispositivo('scout'), await dispositivo('coach')]
  for (let i = 1; i <= 10; i++) { await a.alta(90100 + i); await a.contesta(90100 + i, 'capacidad', i % 5) }
  for (let i = 6; i <= 15; i++) { await b.alta(90100 + i); await b.contesta(90100 + i, 'num_drivers', '2') }
  await agregarPuntaje(a.bd, await a.ajustes(), await a.equipo(90106), {
    contexto: 'practica_solo', fuente: 'lo_vimos', puntos_sin_fouls: 90, puntos_con_fouls: null, puntos_auto: null, puntos_teleop: null,
  })
  await agregarContacto(b.bd, (await b.equipo(90106)).id, 'instagram', '@seis')
  const [fa, fb] = [await a.archivo('para_coach'), await b.archivo('para_coach')]

  const r1 = await coach.recibe(fa)
  expect([r1.equipos, r1.fichasNuevas, r1.puntajes]).toEqual([10, 10, 1])
  const r2 = await coach.recibe(fb)
  expect([r2.equipos, r2.fichasNuevas, r2.fichasActualizadas, r2.contactos, r2.diferencias]).toEqual([5, 5, 5, 1, []])
  expect(await equiposDelEvento(coach.bd, await coach.ajustes())).toHaveLength(15)
  expect([await coach.dato(90106, 'capacidad'), await coach.dato(90106, 'num_drivers')]).toEqual([1, '2'])
  // Las referencias apuntan al equipo de este dispositivo.
  const seis = await coach.equipo(90106)
  expect((await coach.bd.puntajes.toArray())[0]!.equipo_id).toBe(seis.id)
  expect((await coach.bd.contactos.toArray())[0]!.equipo_id).toBe(seis.id)

  const antes = await foto(coach.bd)
  for (const f of [fa, fb, fa]) {
    const r = await coach.recibe(f)
    expect([r.equipos, r.fichasNuevas, r.fichasActualizadas, r.puntajes, r.contactos, r.diferencias.length]).toEqual([0, 0, 0, 0, 0, 0])
  }
  expect(await foto(coach.bd)).toBe(antes)
})

test('si chocan gana el más reciente, el otro queda en el historial y el orden no importa', async () => {
  const [a, b, c] = [await dispositivo('scout'), await dispositivo('scout'), await dispositivo('scout')]
  for (const [d, v] of [[a, 'Tank'], [b, 'Mecanum'], [c, 'Swerve']] as const) {
    await d.alta(90101)
    await d.contesta(90101, 'chasis_tipo', v)
    await pausa()
  }
  await a.contesta(90101, 'capacidad', 0)
  const archivos = await Promise.all([a, b, c].map((d) => d.archivo('para_coach')))
  const finales = []
  for (const orden of [[0, 1, 2], [2, 1, 0], [1, 2, 0], [0, 2, 1]]) {
    const coach = await dispositivo('coach')
    let diferencias = 0
    for (const i of orden) diferencias += (await coach.recibe(archivos[i]!)).diferencias.length
    expect(diferencias).toBe(2)
    expect([await coach.dato(90101, 'chasis_tipo'), await coach.dato(90101, 'capacidad')]).toEqual(['Swerve', 0])
    const f = (await leerFicha(coach.bd, await coach.ajustes(), await coach.equipo(90101)))!
    expect(f.historial.map((h) => h.valor).sort()).toEqual(['Mecanum', 'Tank'])
    finales.push(await contenido(coach.bd))
  }
  for (const f of finales) expect(f).toEqual(finales[0])
})

test('un vacío no borra, y corregir una respuesta propia no cuenta como diferencia', async () => {
  const [a, coach] = [await dispositivo('scout'), await dispositivo('coach')]
  await a.alta(90101)
  await a.contesta(90101, 'capacidad', 3)
  await a.contesta(90101, 'baterias', 2)
  await coach.recibe(await a.archivo('para_coach'))
  await pausa()
  await a.contesta(90101, 'capacidad', undefined)
  await a.contesta(90101, 'baterias', 5)
  const r = await coach.recibe(await a.archivo('para_coach'))
  expect([r.fichasActualizadas, r.diferencias]).toEqual([1, []])
  expect([await coach.dato(90101, 'capacidad'), await coach.dato(90101, 'baterias')]).toEqual([3, 5])
})

test('con la misma hora, los dos dispositivos llegan al mismo valor', () => {
  const v = (valor: string, dispositivo: string): Version => ({
    valores: { x: valor }, horas: { x: '2027-01-15T10:00:00.000Z' }, historial: [], autor: 'S', dispositivo, actualizado_at: '2027-01-15T10:00:00.000Z',
  })
  const [uno, dos] = [fusionar(v('a', '1'), v('b', '2')).version, fusionar(v('b', '2'), v('a', '1')).version]
  expect(uno).toEqual(dos)
})

test('lo del coach nunca sale en el archivo de un scout ni en la lista', async () => {
  const d = await dispositivo('coach')
  await d.alta(90101)
  const { espacio_id, evento_id } = await d.ajustes()
  await d.bd.valoraciones.add({
    espacio_id, evento_id, equipo_id: (await d.equipo(90101)).id, estrellas: { manejo: 4 }, etiquetas: ['Buena defensa'],
    notas: 'NOTA-SECRETA', orden: 1, estado: 'disponible', actualizado_at: new Date().toISOString(),
  })
  await d.contesta(90101, 'capacidad', 4)
  const respaldo = await d.archivo('respaldo')
  expect(await respaldo.text()).toContain('NOTA-SECRETA')
  await d.bd.ajustes.update('este', { modo: 'scout' })
  for (const tipo of ['para_coach', 'lista'] as const) {
    const t = await (await d.archivo(tipo)).text()
    expect(t).not.toMatch(/NOTA-SECRETA|Buena defensa|manejo/)
  }
  expect(await (await d.archivo('lista')).text()).not.toContain('capacidad')
  await expect(d.archivo('respaldo')).rejects.toThrow('Solo el coach')

  // En un dispositivo de scouts, un respaldo no mete lo del coach.
  const scout = await dispositivo('scout')
  await scout.recibe(respaldo)
  expect(await scout.bd.valoraciones.count()).toBe(0)
  expect(await scout.dato(90101, 'capacidad')).toBe(4)
})

test('el respaldo regresa todo en un dispositivo nuevo, también los videos', async () => {
  const d = await dispositivo('coach')
  await d.alta(90101)
  await d.alta(90102)
  await d.contesta(90101, 'capacidad', 4)
  await d.contesta(90001, 'capacidad', 2)
  const uno = await d.equipo(90101)
  await guardarVideo(d.bd, await d.ajustes(), uno, new Blob([new Uint8Array(5000).fill(7)], { type: 'video/webm' }))
  await guardarEnlace(d.bd, await d.ajustes(), uno, 'https://youtu.be/x')
  await d.bd.equipos.update(uno.id, { logo_blob: new Blob([new Uint8Array(300).fill(9)], { type: 'image/png' }) })
  await quitarDelEvento(d.bd, await d.ajustes(), await d.equipo(90102))

  const nuevo = new BaseSacbe('nuevo')
  await empezarConArchivo(nuevo, await leerArchivo(await d.archivo('respaldo')))
  const ajustes = (await nuevo.ajustes.get('este'))!
  expect([ajustes.modo, ajustes.pin]).toEqual(['coach', null])
  expect(ajustes.dispositivo).not.toBe((await d.ajustes()).dispositivo)
  expect(await contenido(nuevo)).toEqual(await contenido(d.bd))
  const video = (await nuevo.medios.toArray()).find((m) => m.blob)!
  expect([video.blob!.size, video.blob!.type]).toEqual([5000, 'video/webm'])
  expect((await nuevo.equipos.get(uno.id))!.logo_blob!.size).toBe(300)
  expect((await equiposDelEvento(nuevo, ajustes)).map((e) => e.numero)).toEqual([90101])

  // Sin videos no viajan, pero el enlace sí; al recibir después el completo, llega el que faltaba.
  const otro = await dispositivo('coach')
  expect((await otro.recibe(await d.archivo('respaldo', false))).videos).toBe(1)
  expect((await otro.recibe(await d.archivo('respaldo'))).videos).toBe(1)
})

test('lo que el coach quitó o borró no regresa; si lo agrega otra vez, sí', async () => {
  const [a, coach] = [await dispositivo('scout'), await dispositivo('coach')]
  await a.alta(90101)
  await guardarEnlace(a.bd, await a.ajustes(), await a.equipo(90101), 'https://youtu.be/x')
  const f = await a.archivo('para_coach')
  await coach.recibe(f)
  await quitarDelEvento(coach.bd, await coach.ajustes(), await coach.equipo(90101))
  await quitarMedio(coach.bd, (await coach.bd.medios.toArray())[0]!.id)
  await coach.recibe(f)
  expect(await equiposDelEvento(coach.bd, await coach.ajustes())).toHaveLength(0)
  expect(await coach.bd.medios.count()).toBe(0)
  await coach.alta(90101)
  await coach.recibe(f)
  expect(await equiposDelEvento(coach.bd, await coach.ajustes())).toHaveLength(1)
})

test('la lista prepara una tableta nueva para scouts', async () => {
  const d = await dispositivo('coach')
  await d.alta(90101)
  const tableta = new BaseSacbe('tableta')
  await empezarConArchivo(tableta, await leerArchivo(await d.archivo('lista')))
  const ajustes = (await tableta.ajustes.get('este'))!
  expect(ajustes.modo).toBe('scout')
  expect(await equiposDelEvento(tableta, ajustes)).toHaveLength(1)
  await expect(empezarConArchivo(new BaseSacbe('t2'), await leerArchivo(await d.archivo('para_coach')))).rejects.toThrow('capturó un scout')
})

test('archivos de otro equipo, dañados, incompletos o alterados se rechazan sin cambiar nada', async () => {
  const [d, ajeno] = [await dispositivo('coach'), await dispositivo('scout', 90002)]
  await d.alta(90101)
  await d.contesta(90101, 'notas', 'hola')
  const antes = await foto(d.bd)
  await expect(d.recibe(await ajeno.archivo('para_coach'))).rejects.toThrow('es del equipo 90002')
  const bueno = await d.archivo('respaldo')
  await expect(leerArchivo(bueno.slice(0, bueno.size - 40))).rejects.toThrow('llegó incompleto')
  await expect(leerArchivo(new Blob(['hola']))).rejects.toThrow('no es de Sacbé')
  const bytes = new Uint8Array(await bueno.arrayBuffer())
  bytes[200]! ^= 1
  await expect(leerArchivo(new Blob([bytes]))).rejects.toThrow()

  const datos = JSON.parse(new TextDecoder().decode(await (await abrirZip(bueno)).get('datos.json')!()))
  const con = (cambio: (x: typeof datos) => void) => {
    const copia = structuredClone(datos)
    cambio(copia)
    return crearZip([{ nombre: 'datos.json', contenido: new Blob([JSON.stringify(copia)]) }])
  }
  await expect(leerArchivo(await con((x) => { x.version = 2 }))).rejects.toThrow('versión más nueva')
  await expect(leerArchivo(await con((x) => { x.tablas.equipos[0].numero = -5 }))).rejects.toThrow('no entiende')
  await expect(leerArchivo(await con((x) => {
    x.tablas.medios = [{
      id: crypto.randomUUID(), espacio_id: datos.espacio.id, equipo_id: datos.tablas.equipos[0].id, evento_id: null, partido_id: null,
      tipo: 'video', ruta: null, enlace: 'javascript:alert(1)', nota: null, autor: 'x', dispositivo: 'x', creado_at: datos.creado_at, clase: null,
    }]
  }))).rejects.toThrow('no entiende')
  expect(await foto(d.bd)).toBe(antes)
  const adelantado = await leerArchivo(await con((x) => { x.creado_at = '2099-01-01T00:00:00.000Z' }))
  expect((await juntar(d.bd, adelantado)).relojAdelantado).toBe(true)
})

test('el .sacbe es un ZIP normal que otros programas pueden abrir', async () => {
  // El tar de Windows sí abre ZIP; el de Git Bash no.
  const lista: [string, string[]] = process.platform === 'win32' ? ['C:/Windows/System32/tar.exe', ['-tf', 'x.zip']] : ['unzip', ['-Z1', 'x.zip']]
  const carpeta = mkdtempSync(join(tmpdir(), 'sacbe-'))
  try {
    const zip = await crearZip([{ nombre: 'datos.json', contenido: new Blob(['{"ñ":1}']) }, { nombre: 'medios/a', contenido: new Blob([new Uint8Array(1000)]) }])
    writeFileSync(join(carpeta, 'x.zip'), new Uint8Array(await zip.arrayBuffer()))
    expect(execFileSync(...lista, { cwd: carpeta }).toString().trim().split(/\r?\n/)).toEqual(['datos.json', 'medios/a'])
  } finally {
    rmSync(carpeta, { recursive: true })
  }
})

test('la hoja de Excel protege contra fórmulas y deja vacío lo no preguntado', async () => {
  expect(celda('=1+1')).toBe("'=1+1")
  expect(celda('-5 grados')).toBe("'-5 grados")
  expect([celda(-5), celda(0), celda(null), celda('a,"b"')]).toEqual(['-5', '0', '', '"a,""b"""'])
  const d = await dispositivo('coach')
  await agregarAlEvento(d.bd, await d.ajustes(), { numero: 90101, nombre: '=HYPERLINK("x")' })
  await d.contesta(90101, 'capacidad', 0)
  const [cabeza, fila, ...mas] = leerCsv(await (await crearHoja(d.bd, await d.ajustes())).text())
  expect(mas).toEqual([])
  expect(fila!.length).toBe(cabeza!.length)
  expect(fila!.slice(0, 2)).toEqual(['90101', '\'=HYPERLINK("x")'])
  expect(fila![cabeza!.indexOf('¿Cuántas pelotas cargan a la vez?')]).toBe('0')
  expect(fila![cabeza!.indexOf('¿Cuántas baterías traen?')]).toBe('')
})
