import jsQR from 'jsqr'
import qrcode from 'qrcode-generator'
import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { agregarAlEvento, equiposDelEvento } from '../../src/datos/equipos'
import { leerFicha, responder } from '../../src/datos/fichas'
import { iniciar } from '../../src/datos/iniciar'
import { anotar, guardarPartido } from '../../src/datos/partidos'
import { crearArchivo } from '../../src/intercambio/exportar'
import { juntar, leerArchivo } from '../../src/intercambio/importar'
import { a45, aCodigos, completo, de45, deCodigos, sumarCodigo, type Avance } from '../../src/intercambio/qr'
import { campos } from '../../src/juego/biobuzz'

let n = 0
/** Dibuja el código como en la pantalla y lo lee con el lector de la app. */
function porCamara(texto: string) {
  const qr = qrcode(0, 'L')
  qr.addData(texto, 'Alphanumeric')
  qr.make()
  const lado = (qr.getModuleCount() + 8) * 4
  const puntos = new Uint8ClampedArray(lado * lado * 4).fill(255)
  for (let y = 16; y < lado - 16; y++) for (let x = 16; x < lado - 16; x++) if (qr.isDark((y - 16) >> 2, (x - 16) >> 2)) puntos.fill(0, (y * lado + x) * 4, (y * lado + x) * 4 + 3)
  return jsQR(puntos, lado, lado)?.data
}
async function dispositivo() {
  const bd = new BaseSacbe(`qr-${n++}`)
  await iniciar(bd, { numero: 90001, nombre: 'Nosotros', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } })
  return { bd, ajustes: (await bd.ajustes.get('este'))! }
}
const leer = (codigos: string[]) => codigos.reduce<Avance | null>(sumarCodigo, null)

test('base 45 regresa los mismos bytes', () => {
  for (const largo of [0, 1, 2, 3, 255, 400]) {
    const b = Uint8Array.from({ length: largo }, (_, i) => (i * 73 + largo) % 256)
    expect(de45(a45(b))).toEqual(b)
  }
  expect(() => de45(':::')).toThrow()
  expect(() => de45('ab')).toThrow()
})

test('los códigos llegan en desorden y repetidos; lo ajeno se ignora y otro envío empieza de nuevo', async () => {
  const archivo = new Blob([Uint8Array.from({ length: 3000 }, () => Math.floor(Math.random() * 256))])
  const uno = await aCodigos(archivo)
  const dos = await aCodigos(archivo)
  expect(uno.length).toBeGreaterThan(5)
  const casi = leer([...uno.slice(1).reverse(), uno[3]!, 'https://ejemplo.com', 'SACBE1:AAAA:9:2:00.'])
  expect([casi!.partes.size, completo(casi)]).toEqual([uno.length - 1, false])
  const todo = sumarCodigo(casi, uno[0]!)
  expect(completo(todo)).toBe(true)
  expect(new Uint8Array(await (await deCodigos(todo!)).arrayBuffer())).toEqual(new Uint8Array(await archivo.arrayBuffer()))
  expect(sumarCodigo(casi, dos[0]!)!.partes.size).toBe(1)
})

test('un evento completo cabe en los códigos y se junta igual que un archivo', async () => {
  const [scout, coach] = [await dispositivo(), await dispositivo()]
  for (let i = 0; i < 30; i++) {
    const numero = 90100 + i
    await agregarAlEvento(scout.bd, scout.ajustes, { numero, nombre: `Equipo inventado ${numero}` })
    const equipo = (await scout.bd.equipos.where('numero').equals(numero).first())!
    for (const c of campos.filter((x) => x.nivel === 'rapida')) {
      await responder(scout.bd, scout.ajustes, equipo, c.id, () => c.tipo === 'numero' ? i % 5 : c.tipo === 'varias' ? [c.opciones![i % c.opciones!.length]!]
        : c.tipo === 'opcion' ? c.opciones![i % c.opciones!.length] : c.tipo === 'mapa' ? ['A3'] : `Respuesta escrita del equipo ${i}`)
    }
  }
  for (let p = 1; p <= 20; p++) {
    await guardarPartido(scout.bd, scout.ajustes, { tipo: 'clasificacion', numero: p, rojo1: 90100 + p, rojo2: null, azul1: null, azul2: null })
    const partido = (await scout.bd.partidos.toArray()).find((x) => x.numero === p)!
    const equipo = (await scout.bd.equipos.where('numero').equals(90100 + p).first())!
    await anotar(scout.bd, scout.ajustes, partido.id, equipo.id, () => ({ terminada: true, auto_ciclos: 1, teleop_ciclos: p, pelotas_lanzadas: 20, pelotas_dentro: p }))
  }
  const { archivo } = await crearArchivo(scout.bd, scout.ajustes, 'para_coach', false, true)
  const codigos = await aCodigos(archivo)
  expect(codigos.length).toBeLessThan(45)
  expect(codigos.map(porCamara)).toEqual(codigos)
  const recibido = async () => juntar(coach.bd, await leerArchivo(await deCodigos(leer(codigos)!)))
  expect(await recibido()).toMatchObject({ equipos: 30, fichasNuevas: 30, partidos: 20, observaciones: 20, diferencias: [] })
  expect(await recibido()).toMatchObject({ equipos: 0, fichasNuevas: 0, fichasActualizadas: 0, observaciones: 0 })
  expect(await equiposDelEvento(coach.bd, coach.ajustes)).toHaveLength(30)
  const e = (await coach.bd.equipos.where('numero').equals(90107).first())!
  expect((await leerFicha(coach.bd, coach.ajustes, e))!.datos.capacidad).toBe(2)
})

test('un código mal leído no cambia nada', async () => {
  const { bd, ajustes } = await dispositivo()
  await agregarAlEvento(bd, ajustes, { numero: 90101, nombre: 'Uno' })
  const codigos = await aCodigos((await crearArchivo(bd, ajustes, 'lista', false, true)).archivo)
  const mal = codigos.map((c, i) => (i === 0 ? c.replace(/(.{30}).(.*)/s, (_, a: string, b: string) => `${a}${c[30] === 'A' ? 'B' : 'A'}${b}`) : c))
  await expect((async () => leerArchivo(await deCodigos(leer(mal)!)))()).rejects.toThrow()
})

test('los códigos no llevan fotos, videos ni logos', async () => {
  const { bd, ajustes } = await dispositivo()
  const e = (await bd.equipos.toArray())[0]!
  await bd.equipos.update(e.id, { logo_blob: new Blob(['x'.repeat(9000)]) })
  const base = { espacio_id: ajustes.espacio_id, equipo_id: e.id, evento_id: ajustes.evento_id, partido_id: null, ruta: null, nota: null, autor: 'Coach', dispositivo: 'd', creado_at: '2026-12-30T00:00:00.000Z' }
  await bd.medios.bulkAdd([{ ...base, id: crypto.randomUUID(), tipo: 'foto', enlace: null, blob: new Blob(['y'.repeat(9000)], { type: 'image/jpeg' }) },
    { ...base, id: crypto.randomUUID(), tipo: 'video', enlace: 'https://ejemplo.com/v', blob: null }])
  const { archivo } = await crearArchivo(bd, ajustes, 'para_coach', true, true)
  const { contenido, logos, medios } = await leerArchivo(archivo)
  expect([contenido.tablas.medios.length, logos.size, medios.size]).toEqual([1, 0, 0])
})
