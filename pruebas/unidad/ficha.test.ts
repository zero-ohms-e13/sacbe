import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { enlaceDe } from '../../src/datos/contactos'
import { agregarAlEvento, equiposDelEvento } from '../../src/datos/equipos'
import { leerFicha, responder } from '../../src/datos/fichas'
import { agregarEvento, iniciar } from '../../src/datos/iniciar'
import { borrarLoDelCoach, crearPin, entrarComoCoach } from '../../src/datos/modo'
import { campos, ficha } from '../../src/juego/biobuzz'
import { columnas, filas, puedeEmpezar } from '../../src/juego/biobuzz/campo'
import { equiposDeCsv } from '../../src/logica/csv'
import { alternar, avance, contestado, convertir, leerNumero, separarTerminos, velocidadTeorica, visible } from '../../src/logica/ficha'

const campo = (id: string) => campos.find((c) => c.id === id)!
const inicio = { numero: 90001, nombre: 'Prueba', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } }

test('0 y "No" son respuestas; vacío es "Sin preguntar"', () => {
  expect([0, false, 'No'].every(contestado)).toBe(true)
  expect([undefined, null, '', []].some(contestado)).toBe(false)
})

test('las preguntas de autónomo salen solo si tiene', () => {
  expect(visible(campo('auto_posiciones'), {}, campos)).toBe(false)
  expect(visible(campo('auto_posiciones'), { tiene_auto: 'No' }, campos)).toBe(false)
  expect(visible(campo('auto_posiciones'), { tiene_auto: 'En pruebas' }, campos)).toBe(true)
  // Aunque quede un dato viejo guardado, sin autónomo tampoco sale lo que depende de él.
  expect(visible(campo('auto_adaptar_detalle'), { tiene_auto: 'No', auto_adaptar: 'Difícil: hay que reprogramar' }, campos)).toBe(false)
  const rapidas = campos.filter((c) => c.nivel === 'rapida')
  expect(avance(rapidas, { tiene_auto: 'No', capacidad: 0 }, campos)).toEqual({ total: 18, hechas: 2 })
})

test('"Nada" no se combina con otras opciones', () => {
  expect(alternar(['Fallan tiros'], 'Nada', 'Nada')).toEqual(['Nada'])
  expect(alternar(['Nada'], 'Fallan tiros', 'Nada')).toEqual(['Fallan tiros'])
  expect(alternar(['Nada'], 'Nada', 'Nada')).toEqual([])
})

test('números y unidades', () => {
  expect(convertir(10, 'ft/s')).toBe(3.048)
  expect(convertir(100, 'in/s')).toBe(2.54)
  expect(convertir(4, 'in')).toBe(101.6)
  expect(leerNumero('1,5', { unidades: ['m/s'] })).toEqual({ valor: 1.5 })
  expect(leerNumero('0', { min: 0 })).toEqual({ valor: 0 })
  expect(leerNumero('', {})).toEqual({})
  for (const [t, c] of [['-1', { min: 0 }], ['9', { max: 8 }], ['2.5', {}], ['abc', {}], ['0', { min: 1 }]] as const) {
    expect(leerNumero(t, c).error).toBeTruthy()
  }
})

test('velocidad teórica', () => {
  const base = { chasis_rpm: 312, llanta_diametro_mm: 104 }
  expect(velocidadTeorica({ ...base, chasis_transmision: 'Directo' })).toBeCloseTo(1.699, 3)
  const conEngranes = { ...base, chasis_transmision: 'Con engranes, cadena o banda', dientes_motor: 20, dientes_llanta: 40 }
  expect(velocidadTeorica(conEngranes)).toBeCloseTo(0.849, 3)
  expect(velocidadTeorica({ ...conEngranes, dientes_llanta: undefined })).toBeNull()
  expect(velocidadTeorica(base)).toBeNull()
  // Los dientes que quedaron guardados no cuentan si después dicen que es directo.
  expect(velocidadTeorica({ ...conEngranes, chasis_transmision: 'Directo' })).toBeCloseTo(1.699, 3)
})

test('los términos se encuentran sin confundir palabras parecidas', () => {
  const ver = (t: string) => separarTerminos(t, ficha.terminos).filter((p) => p.termino).map((p) => p.texto)
  expect(ver('¿Qué tipo de intake usan?')).toEqual(['intake'])
  expect(ver('Auto-park')).toEqual(['Auto-park'])
  expect(ver('Logra 2 o más TIPS')).toEqual(['TIPS'])
  expect(ver('Kit modificado')).toEqual([])
  expect(separarTerminos('El RPM y el RPM', ficha.terminos).map((p) => p.texto).join('')).toBe('El RPM y el RPM')
  for (const t of ficha.terminos) expect(ver(t.formas[0]!)).toEqual([t.formas[0]])
})

test('9 cuadros por alianza para empezar', () => {
  const validos = columnas.flatMap((c) => filas.map((f) => `${c}${f}`)).filter(puedeEmpezar)
  expect(validos.filter((c) => 'ABC'.includes(c[0]!)).sort()).toEqual(['A1', 'A2', 'A3', 'A4', 'A6', 'B1', 'B6', 'C1', 'C6'])
  expect(validos).toHaveLength(18)
})

test('respuestas: toques seguidos, vaciar y ficha separada por evento', async () => {
  const bd = new BaseSacbe('fichas')
  await iniciar(bd, inicio)
  const ajustes = (await bd.ajustes.get('este'))!
  await agregarAlEvento(bd, ajustes, { numero: 90002, nombre: 'Dos' })
  const otro = (await bd.equipos.where('numero').equals(90002).first())!
  const propio = (await bd.equipos.where('numero').equals(90001).first())!
  const agrega = (o: string) => responder(bd, ajustes, otro, 'premios', (p) => alternar((p as string[]) ?? [], o))
  await Promise.all(['Think', 'Reach', 'Design'].map(agrega))
  expect((await leerFicha(bd, ajustes, otro))!.datos.premios).toHaveLength(3)
  expect((await equiposDelEvento(bd, ajustes))[0]!.conFicha).toBe(true)
  await responder(bd, ajustes, otro, 'premios', () => [])
  const f = (await leerFicha(bd, ajustes, otro))!
  expect([f.datos, f.horas]).toEqual([{}, {}])
  expect((await equiposDelEvento(bd, ajustes))[0]!.conFicha).toBe(false)

  await responder(bd, ajustes, otro, 'baterias', () => 0)
  await responder(bd, ajustes, propio, 'baterias', () => 4)
  await agregarEvento(bd, ajustes, { codigo: 'X', nombre: 'X', inicio: '2027-01-15', fin: '2027-01-16' })
  const despues = (await bd.ajustes.get('este'))!
  expect(await leerFicha(bd, despues, otro)).toBeUndefined()
  expect((await leerFicha(bd, despues, propio))!.datos.baterias).toBe(4)
})

test('el PIN protege el modo coach y olvidarlo no borra el scouting', async () => {
  const bd = new BaseSacbe('pin')
  await iniciar(bd, inicio)
  await expect(crearPin(bd, '12a4', 'scout')).rejects.toThrow()
  await crearPin(bd, '1234', 'scout')
  const ajustes = (await bd.ajustes.get('este'))!
  expect(JSON.stringify(ajustes)).not.toContain('1234"')
  const propio = (await bd.equipos.toArray())[0]!
  await responder(bd, ajustes, propio, 'baterias', () => 2)
  expect((await leerFicha(bd, ajustes, propio))!.autor).toBe('Scout 1')
  expect(await entrarComoCoach(bd, '0000')).toBe(false)
  expect((await bd.ajustes.get('este'))!.modo).toBe('scout')
  expect(await entrarComoCoach(bd, '1234')).toBe(true)
  await bd.valoraciones.add({
    espacio_id: 'e', evento_id: 'v', equipo_id: 'q', estrellas: {}, etiquetas: [], notas: 'x', orden: null,
    estado: 'disponible', actualizado_at: '',
  })
  await borrarLoDelCoach(bd)
  expect([await bd.valoraciones.count(), await bd.fichas.count(), await bd.equipos.count()]).toEqual([0, 1, 1])
  expect((await bd.ajustes.get('este'))!.pin).toBeNull()
})

test('CSV: comillas, punto y coma, encabezado en otro orden y renglones malos', () => {
  expect(equiposDeCsv('90002,"Los ""Dos"", MX",Prepa,Mérida\r\n90003,Tres').equipos).toEqual([
    { numero: 90002, nombre: 'Los "Dos", MX', escuela: 'Prepa', ciudad: 'Mérida' },
    { numero: 90003, nombre: 'Tres', escuela: null, ciudad: null },
  ])
  const r = equiposDeCsv('\uFEFFNombre;Número;Ciudad\nDos;90002;Mérida\n;90003;\nCuatro;abc;\n')
  expect(r.equipos).toEqual([{ numero: 90002, nombre: 'Dos', escuela: null, ciudad: 'Mérida' }])
  expect(r.malos).toEqual([3, 4])
  expect(equiposDeCsv('')).toEqual({ equipos: [], malos: [] })
})

test('los contactos solo abren https o correo', () => {
  expect(enlaceDe({ tipo: 'instagram', valor: '@equipo_1' })).toBe('https://www.instagram.com/equipo_1')
  expect(enlaceDe({ tipo: 'correo', valor: 'a@b.mx' })).toBe('mailto:a@b.mx')
  expect(enlaceDe({ tipo: 'web', valor: 'equipo.org/x' })).toBe('https://equipo.org/x')
  expect(enlaceDe({ tipo: 'web', valor: 'javascript:alert(1)' })).toBeNull()
  expect(enlaceDe({ tipo: 'otro', valor: 'stand 4' })).toBeNull()
})
