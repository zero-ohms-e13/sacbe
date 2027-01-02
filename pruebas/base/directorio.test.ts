import type { PGlite } from '@electric-sql/pglite'
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { beforeEach, expect, test } from 'vitest'
import { recibir, type Cuentas, type ParaGuardar } from '../../src/directorio/recibir'
import { como, crearBase, id, SIN_PERMISO } from './comun'

const [ADMIN, COACH] = [id(91), id(11)]
let pg: PGlite
beforeEach(async () => {
  pg = await crearBase()
  CORREOS.clear()
  await pg.exec(`insert into auth.users values ('${ADMIN}'), ('${COACH}'); insert into admins values ('${ADMIN}');`)
})
const LOGO = 'data:image/png;base64,iVBORw0KGgo='
const registro = {
  numero: '90500', nombre: 'Equipo de prueba', pais: 'México', estado: 'Yucatán', ciudad: 'Mérida', escuela: '', anio_rookie: '2024', descripcion: '', acepta_mentoria: false,
  correo: 'equipo@equipo.example', redes: { instagram: '@prueba', whatsapp: '+52 000 000 0000' }, publicos: [], logo: LOGO, adulto: true, autoriza: true,
}
const guardar = async (s: ParaGuardar) => {
  const r = await como(pg, 'servidor', 'select recibir_solicitud($1, $2, $3, $4) r', [s.p_tipo, JSON.stringify(s.p_datos), s.p_logo, s.p_huella], { guardar: true })
  if (r.error) throw new Error(r.error)
  return r.filas[0]!.r as string
}
const nadie: Cuentas = { crear: async () => { throw new Error('no debía crear cuentas') }, olvidar: async () => {} }
/** Como las cuentas de Supabase, pero en la base de la prueba. */
const CORREOS = new Map<string, string>()
const cuentas: Cuentas = {
  crear: async ({ id: u, email }) => {
    if (CORREOS.has(email)) return 'repetida'
    await pg.query('insert into auth.users values ($1)', [u])
    CORREOS.set(email, u)
    return 'ok'
  },
  olvidar: async (u) => { expect((await como(pg, 'servidor', "delete from solicitudes where tipo = 'scouting' and datos->>'usuario' = $1", [u], { guardar: true })).tocadas).toBe(1) },
}
const mandar = (cuerpo: unknown, ip = '1.1.1.1', g = guardar) =>
  recibir(new Request('http://x', { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) }), 'secreto', g, cuentas)
const filas = async (sql: string) => (await pg.query<Record<string, unknown>>(sql)).rows
const ultima = async () => (await filas('select * from solicitudes order by creado_at desc limit 1'))[0]!
const aprobar = (quien: string, s: unknown, equipo: object | null = null) => como(pg, quien, 'select aprobar_solicitud($1, $2) id', [s, equipo && JSON.stringify(equipo)], { guardar: true })

test('la función guarda lo revisado, con el logo aparte y sin la dirección de internet', async () => {
  const r = await mandar({ formulario: 'registro', valores: { ...registro, estado: 'pendiente ', publicado: true, tipo: 'consejo' } })
  expect(r.status).toBe(201)
  const s = await ultima()
  expect(s).toMatchObject({ tipo: 'publicar', estado: 'pendiente', logo: LOGO })
  expect(s.datos).toMatchObject({ numero: 90500, logo: null, contactos: [{ tipo: 'correo', publico: false }, { tipo: 'instagram', publico: true }, { tipo: 'whatsapp', publico: false }] })
  expect(Object.keys(s.datos as object)).not.toContain('publicado')
  expect(JSON.stringify(await filas('select * from privado.envios'))).not.toContain('1.1.1.1')
})

test('la función rechaza lo que la app no dejaría pasar', async () => {
  const no = async () => { throw new Error('no debía guardar') }
  const estado = async (c: unknown) => (await mandar(c, '1.1.1.1', no)).status
  expect(await estado('esto no es json')).toBe(400)
  for (const c of [null, {}, { formulario: 'registro' }, { formulario: 'admin', valores: registro }, { formulario: 'registro', valores: { ...registro, adulto: false } },
    { formulario: 'registro', valores: { ...registro, logo: 'data:image/svg+xml,<svg/>' } }, { formulario: 'registro', valores: { ...registro, logo: `${LOGO}"><script>` } },
    { formulario: 'consejo', valores: { ...registro, tema: 'otro', titulo: 'x', texto: 'Llámanos al 999 123 45 67 para platicar' } }]) expect(await estado(c), JSON.stringify(c)).toBe(422)
  expect(await estado('x'.repeat(420_001))).toBe(413)
  expect(await estado({ formulario: 'registro', valores: registro })).toBe(500)
  expect((await recibir(new Request('http://x'), 's', no, nadie)).status).toBe(405)
  expect((await recibir(new Request('http://x', { method: 'OPTIONS' }), 's', no, nadie)).headers.get('access-control-allow-headers')).toContain('apikey')
})

test('frena a quien manda muchas sin afectar a los demás', async () => {
  const baja = { formulario: 'cambio', valores: { numero: 90001, tipo: 'baja', mensaje: '', correo: 'a@equipo.example', adulto: true } }
  for (let i = 0; i < 10; i++) expect((await mandar(baja)).status).toBe(201)
  expect((await mandar(baja)).status).toBe(429)
  expect((await mandar(baja, '2.2.2.2')).status).toBe(201)
  await pg.exec("update privado.envios set creado_at = now() - interval '2 hours'")
  expect((await mandar(baja)).status).toBe(201)
  await pg.exec("update privado.envios set creado_at = now() - interval '2 days'")
  await mandar(baja)
  expect(await filas('select * from privado.envios')).toHaveLength(1)
})

test('registro, corrección, consejo y baja, de principio a fin', async () => {
  await mandar({ formulario: 'registro', valores: registro })
  const alta = await ultima()
  for (const q of ['publico', 'servidor', COACH]) expect((await aprobar(q, alta.id)).error, q).toBe(SIN_PERMISO)
  const dir = (await aprobar(ADMIN, alta.id)).filas[0]!.id
  expect((await como(pg, 'publico', 'select numero, nombre, anio_rookie, escuela from directorio')).filas).toEqual([{ numero: 90500, nombre: 'Equipo de prueba', anio_rookie: 2024, escuela: null }])
  expect((await como(pg, 'publico', 'select tipo from directorio_contactos')).filas).toEqual([{ tipo: 'instagram' }])
  expect((await aprobar(ADMIN, alta.id)).error).toBe('P0002') // ya resuelta
  await mandar({ formulario: 'registro', valores: { ...registro, nombre: 'Otro' } })
  expect((await aprobar(ADMIN, (await ultima()).id)).error).toBe('23505') // número repetido
  await pg.exec("update solicitudes set estado = 'rechazada', motivo = 'Repetido' where estado = 'pendiente'")

  await mandar({ formulario: 'cambio', valores: { numero: 90500, tipo: 'corregir', mensaje: 'Otra ciudad', correo: 'a@equipo.example', adulto: true } })
  const cambio = (await ultima()).id
  const corregido = { ...(alta.datos as object), ciudad: 'Progreso', contactos: [{ tipo: 'web', valor: 'https://x.example', publico: true }] }
  expect((await aprobar(ADMIN, cambio)).error).toBe('22023')
  expect((await aprobar(ADMIN, cambio, { ...corregido, numero: 90501 })).error).toBe('22023')
  // Si algo falla a la mitad, no cambia nada.
  expect((await aprobar(ADMIN, cambio, { ...corregido, contactos: [{ tipo: 'inventado', valor: 'x', publico: true }] })).error).toBe('23514')
  expect(await filas('select ciudad from directorio')).toEqual([{ ciudad: 'Mérida' }])
  expect((await aprobar(ADMIN, cambio, corregido)).filas).toEqual([{ id: dir }])
  expect(await filas('select ciudad, (select string_agg(tipo, \',\') from directorio_contactos) c from directorio')).toEqual([{ ciudad: 'Progreso', c: 'web' }])

  await mandar({ formulario: 'consejo', valores: { numero: '90500', tema: 'otro', titulo: 'Título', texto: 'Un consejo con más de treinta letras.', correo: 'a@equipo.example', adulto: true } })
  await aprobar(ADMIN, (await ultima()).id)
  expect((await como(pg, 'publico', 'select titulo from consejos')).filas).toEqual([{ titulo: 'Título' }])

  await mandar({ formulario: 'cambio', valores: { numero: 90500, tipo: 'baja', mensaje: '', correo: 'a@equipo.example', adulto: true } })
  await aprobar(ADMIN, (await ultima()).id)
  // No queda nada del equipo, salvo que pidió la baja.
  expect(await filas('select (select count(*)::int from directorio) + (select count(*)::int from directorio_contactos) + (select count(*)::int from consejos) n')).toEqual([{ n: 0 }])
  expect(await filas('select tipo from solicitudes')).toEqual([{ tipo: 'baja' }])
})

const cuenta = { numero: '90700', nombre: 'Equipo nuevo', pais: 'México', correo: 'coach90700@equipo.example', clave: 'clave-inventada-1', adulto: true }
const miCuenta = async (quien: string) => (await como(pg, quien, 'select mi_cuenta() c')).filas[0]?.c

test('una cuenta de scouting no sirve hasta que la aprueban, y solo ve lo suyo', async () => {
  expect((await mandar({ formulario: 'cuenta', valores: cuenta })).status).toBe(201)
  const s = await ultima()
  const usuario = CORREOS.get(cuenta.correo)!
  expect(s).toMatchObject({ tipo: 'scouting', datos: { numero: 90700, correo: cuenta.correo, usuario } })
  expect(JSON.stringify(await filas('select * from solicitudes'))).not.toContain(cuenta.clave)
  expect(await miCuenta(usuario)).toEqual({ estado: 'pendiente' })
  expect((await como(pg, usuario, 'select * from solicitudes')).filas).toEqual([])
  expect((await como(pg, 'publico', 'select mi_cuenta()')).error).toBe(SIN_PERMISO)

  for (const q of ['publico', usuario, COACH]) {
    expect((await aprobar(q, s.id)).error, q).toBe(SIN_PERMISO)
    expect((await como(pg, q, 'select privado.alta_de_coach($1)', [s.id])).error, q).toBe(SIN_PERMISO)
  }
  expect((await aprobar(ADMIN, s.id)).error).toBeNull()
  expect(await miCuenta(usuario)).toEqual({ estado: 'lista', numero: 90700, nombre: 'Equipo nuevo', rol: 'coach' })
  expect(await miCuenta(ADMIN)).toEqual({ estado: 'sin_equipo' })
  expect((await como(pg, ADMIN, 'select privado.alta_de_coach($1)', [s.id])).error).toBe('P0002') // ya resuelta

  // Otra persona pide el mismo equipo: no entra, ni aunque se apruebe por error.
  await mandar({ formulario: 'cuenta', valores: { ...cuenta, correo: 'otro@equipo.example' } })
  const otra = (await filas("select id from solicitudes where estado = 'pendiente'"))[0]!
  expect((await aprobar(ADMIN, otra.id)).error).toBe('23505')
  await pg.query("update solicitudes set estado = 'rechazada', motivo = 'No eran ellos' where id = $1", [otra.id])
  expect(await miCuenta(CORREOS.get('otro@equipo.example')!)).toEqual({ estado: 'rechazada' })
  // En pausa deja de alcanzar lo suyo.
  await pg.exec('update espacios set activo = false')
  expect(await miCuenta(usuario)).toEqual({ estado: 'pausa' })
})

test('si la cuenta no se pudo crear, no queda la solicitud', async () => {
  await mandar({ formulario: 'cuenta', valores: cuenta })
  expect((await mandar({ formulario: 'cuenta', valores: { ...cuenta, numero: '90701' } })).status).toBe(409)
  expect(await filas('select datos->>\'numero\' n from solicitudes')).toEqual([{ n: '90700' }])
  const rota: Cuentas = { ...cuentas, crear: async () => { throw new Error('caído') } }
  const r = await recibir(new Request('http://x', { method: 'POST', body: JSON.stringify({ formulario: 'cuenta', valores: { ...cuenta, correo: 'b@equipo.example' } }) }), 's', guardar, rota)
  expect(r.status).toBe(500)
  expect(await filas('select 1 x from solicitudes')).toHaveLength(1)
  for (const mal of [{ clave: 'corta' }, { adulto: false }, { correo: 'x' }, { numero: '0' }]) expect((await mandar({ formulario: 'cuenta', valores: { ...cuenta, ...mal } })).status).toBe(422)
})

test('salir del directorio no cierra la cuenta de scouting', async () => {
  await mandar({ formulario: 'registro', valores: { ...registro, numero: '90700' } })
  await aprobar(ADMIN, (await ultima()).id)
  await mandar({ formulario: 'cuenta', valores: cuenta })
  await aprobar(ADMIN, (await filas("select id from solicitudes where tipo = 'scouting'"))[0]!.id)
  await mandar({ formulario: 'cambio', valores: { numero: 90700, tipo: 'baja', mensaje: '', correo: 'a@equipo.example', adulto: true } })
  expect((await aprobar(ADMIN, (await filas("select id from solicitudes where tipo = 'baja'"))[0]!.id)).error).toBeNull()
  expect(await miCuenta(CORREOS.get(cuenta.correo)!)).toMatchObject({ estado: 'lista' })
})

test('el logo solo puede estar en la carpeta de su equipo', async () => {
  await pg.exec(`insert into directorio (id, numero, nombre) values ('${id(1)}', 90001, 'x')`)
  const poner = (ruta: string) => como(pg, ADMIN, 'update directorio set logo_ruta = $1', [ruta])
  expect((await poner(`${id(1)}/${id(2)}.png`)).tocadas).toBe(1)
  expect((await poner(`${id(3)}/${id(2)}.png`)).error).toBe('23514')
})

test('el archivo que se sube a Supabase está al día', () => {
  const salida = 'test-funcion.tmp.ts'
  try {
    execFileSync(process.execPath, ['herramientas/funcion.mjs', salida])
    expect(readFileSync(salida, 'utf8')).toBe(readFileSync('supabase/functions/solicitud/index.ts', 'utf8').replaceAll('\r\n', '\n'))
  } finally { rmSync(salida, { force: true }) }
})

test('los equipos inventados se pueden poner dos veces y quitar', async () => {
  const sql = readFileSync('supabase/pruebas/muestra.sql', 'utf8')
  await pg.exec(sql)
  await pg.exec(sql)
  expect(await filas("select (select count(*)::int from directorio) d, (select count(*)::int from consejos) c, (select count(*)::int from solicitudes where estado = 'pendiente') p, (select count(logo)::int from solicitudes) l")).toEqual([{ d: 11, c: 6, p: 5, l: 1 }])
  await pg.exec(readFileSync('supabase/pruebas/quitar_muestra.sql', 'utf8'))
  expect(await filas('select numero from directorio')).toEqual([])
})
