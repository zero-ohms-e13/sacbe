import { expect, test } from 'vitest'
import { filtrar } from '../../src/directorio/datos'
import { demo } from '../../src/directorio/demo'
import { erroresDe, esquemaCambio, esquemaConsejo, esquemaRegistro } from '../../src/directorio/esquema'
import { enlaceDe } from '../../src/datos/contactos'
import { crearBase } from '../base/comun'

const nada = { texto: '', pais: '', estado: '', ayudan: false }
const numeros = (f: Partial<typeof nada>) => filtrar(demo.equipos, { ...nada, ...f }).map((e) => e.numero)
const registro = {
  numero: '90001', nombre: ' Uno ', pais: 'México', estado: 'Yucatán', ciudad: 'Mérida', escuela: '', anio_rookie: '2021', descripcion: '', acepta_mentoria: true,
  correo: 'equipo@equipo.example', redes: { instagram: '@uno', whatsapp: '+52 999 000 0000' }, publicos: [], logo: null, adulto: true, autoriza: true,
}
const errores = (c: object) => { const r = esquemaRegistro.safeParse({ ...registro, ...c }); return r.success ? {} : erroresDe(r.error) }

test('la muestra solo trae equipos inventados y contactos que abren', () => {
  expect(demo.equipos.every((e) => e.numero > 90000)).toBe(true)
  expect(new Set(demo.equipos.map((e) => e.numero)).size).toBe(demo.equipos.length)
  for (const c of demo.equipos.flatMap((e) => e.contactos)) { expect(enlaceDe(c)).not.toBeNull(); expect(c.valor).toMatch(/\.example$/) }
  expect(demo.consejos.every((c) => demo.equipos.some((e) => e.numero === c.numero))).toBe(true)
})

test('busca sin acentos y pone primero a México y a quienes responden dudas', () => {
  expect(numeros({ texto: 'merida' })).toEqual([90001])
  expect(numeros({ texto: '9020' })).toEqual([90201])
  expect(numeros({ pais: 'México', estado: 'Puebla' })).toEqual([90006, 90007])
  const todos = filtrar(demo.equipos, nada)
  expect(todos.slice(0, 4).every((e) => e.pais === 'México' && e.acepta_mentoria)).toBe(true)
  expect(filtrar(demo.equipos, { ...nada, ayudan: true }).every((e) => e.acepta_mentoria)).toBe(true)
})

test('correo y WhatsApp quedan privados si no piden publicarlos', () => {
  const publicos = (p: string[]) => esquemaRegistro.parse({ ...registro, publicos: p }).contactos.filter((c) => c.publico).map((c) => c.tipo)
  expect(publicos([])).toEqual(['instagram'])
  expect(publicos(['correo', 'whatsapp'])).toEqual(['correo', 'instagram', 'whatsapp'])
})

test('el registro pide adulto, autorización y datos que sirvan', () => {
  expect(errores({})).toEqual({})
  expect(Object.keys(errores({ numero: '0', nombre: ' ', correo: 'x', adulto: false, autoriza: false, redes: { web: 'no es' } })).sort()).toEqual(['adulto', 'autoriza', 'correo', 'nombre', 'numero', 'web'])
  expect(errores({ descripcion: 'Llámanos al 999 123-45 67' }).descripcion).toContain('teléfono')
  expect(errores({ descripcion: 'Desde 2021, 30 alumnos y 12 torneos en 2024' })).toEqual({})
  expect(errores({ redes: {} }).correo).toContain('Para que les escriban')
  expect(errores({ redes: {}, acepta_mentoria: false })).toEqual({})
  expect(errores({ anio_rookie: '1990' }).anio_rookie).toBeTruthy()
  const cambio = { numero: 90001, tipo: 'baja', mensaje: '', correo: registro.correo, adulto: true }
  expect(esquemaCambio.safeParse(cambio).success).toBe(true)
  expect(esquemaCambio.safeParse({ ...cambio, tipo: 'corregir' }).success).toBe(false)
  expect(esquemaConsejo.safeParse({ numero: '90001', tema: 'otro', titulo: 'x', texto: 'corto', correo: registro.correo, adulto: true }).success).toBe(false)
})

test('lo que se registra y la muestra caben en la base de datos', async () => {
  const pg = await crearBase()
  const datos = esquemaRegistro.parse({ ...registro, logo: `data:image/png;base64,${'A'.repeat(290_000)}` })
  await pg.query("insert into solicitudes (tipo, datos) values ('publicar', $1)", [JSON.stringify(datos)])
  for (const e of [...demo.equipos.map((x) => ({ ...x, contactos: x.contactos.map((c) => ({ ...c, publico: true })) })), { ...datos, numero: 90900 }]) {
    const { rows } = await pg.query<{ id: string }>(
      `insert into directorio (numero, nombre, escuela, ciudad, estado, pais, anio_rookie, descripcion, acepta_mentoria, publicado, autorizado_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, now()) returning id`,
      [e.numero, e.nombre, e.escuela, e.ciudad, e.estado, e.pais, e.anio_rookie, e.descripcion, e.acepta_mentoria])
    for (const c of e.contactos) await pg.query('insert into directorio_contactos (directorio_id, tipo, valor, publico) values ($1, $2, $3, $4)', [rows[0]!.id, c.tipo, c.valor, c.publico])
    for (const c of demo.consejos.filter((x) => x.numero === e.numero)) await pg.query('insert into consejos (directorio_id, tema, titulo, texto) values ($1, $2, $3, $4)', [rows[0]!.id, c.tema, c.titulo, c.texto])
  }
})
