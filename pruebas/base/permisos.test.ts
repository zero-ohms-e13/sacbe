import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'vitest'
import { como, crearBase, id, SIN_PERMISO, type Fila } from './comun'

const [A, B, C] = [id(1), id(2), id(3)] // equipos 90001, 90002 y 90003 (en pausa)
const cuentas = {
  coachA: id(11), scoutA: id(12), coachB: id(21), scoutB: id(22), coachC: id(31), admin: id(91), sinEquipo: id(92),
}
const SCOUTING = ['equipos', 'contactos', 'eventos', 'evento_equipos', 'fichas', 'puntajes', 'partidos', 'observaciones', 'medios', 'valoraciones', 'borrados']
const DEL_COACH = ['valoraciones', 'borrados'] // las escribe solo el coach
const PUBLICAS = ['directorio', 'directorio_contactos', 'consejos']
const OTRAS = ['espacios', 'miembros', 'admins', 'solicitudes', 'robots_compartidos']

let pg: PGlite
beforeAll(async () => {
  pg = await crearBase()
  const huella = `'Scout 1', 'tableta', '2026-12-30T00:00:00Z'`
  await pg.exec(`
    insert into auth.users select unnest(array[${Object.values(cuentas).map((c) => `'${c}'::uuid`).join()}]);
    insert into espacios (id, numero, nombre, activo) values ('${A}', 90001, 'A', true), ('${B}', 90002, 'B', true), ('${C}', 90003, 'C', false);
    insert into miembros values ('${cuentas.coachA}', '${A}', 'coach', 'Coach'), ('${cuentas.scoutA}', '${A}', 'scout', 'Scout 1'),
      ('${cuentas.coachB}', '${B}', 'coach', 'Coach'), ('${cuentas.scoutB}', '${B}', 'scout', 'Scout 1'), ('${cuentas.coachC}', '${C}', 'coach', 'Coach');
    insert into admins values ('${cuentas.admin}');
    insert into directorio (id, numero, nombre, publicado, autorizado_at) values ('${id(501)}', 90001, 'Publicado', true, now()), ('${id(502)}', 90050, 'Sin publicar', false, null);
    insert into directorio_contactos (directorio_id, tipo, valor, publico) values
      ('${id(501)}', 'web', 'https://si.example', true), ('${id(501)}', 'whatsapp', 'privado', false), ('${id(502)}', 'web', 'https://no.example', true);
    insert into consejos (directorio_id, tema, titulo, texto, aprobado) values
      ('${id(501)}', 'otro', 'Aprobado', 'x', true), ('${id(501)}', 'otro', 'Pendiente', 'x', false), ('${id(502)}', 'otro', 'De no publicado', 'x', true);
    insert into solicitudes (tipo, datos) values ('publicar', '{}');
  `)
  // Los mismos ids en los tres equipos: así son los de verdad, porque se calculan con números de equipo.
  for (const e of [A, B, C]) {
    await pg.exec(`
      insert into equipos (espacio_id, id, numero, nombre, autor, dispositivo, actualizado_at) values ('${e}', '${id(100)}', 90100, 'Observado', ${huella});
      insert into contactos (espacio_id, id, equipo_id, tipo, valor, actualizado_at) values ('${e}', '${id(101)}', '${id(100)}', 'web', 'x', now());
      insert into eventos (espacio_id, id, nombre, temporada) values ('${e}', '${id(102)}', 'Regional', '2026-2027');
      insert into evento_equipos (espacio_id, evento_id, equipo_id) values ('${e}', '${id(102)}', '${id(100)}');
      insert into fichas (espacio_id, id, evento_id, equipo_id, version_ficha, datos, autor, dispositivo, actualizado_at) values ('${e}', '${id(103)}', '${id(102)}', '${id(100)}', '2', '{"capacidad":3}', ${huella});
      insert into puntajes (espacio_id, id, equipo_id, evento_id, contexto, fuente, puntos_sin_fouls, autor, dispositivo, actualizado_at) values ('${e}', '${id(104)}', '${id(100)}', '${id(102)}', 'practica_solo', 'lo_vimos', 40, ${huella});
      insert into partidos (espacio_id, id, evento_id, tipo, numero, rojo1, autor, dispositivo, actualizado_at) values ('${e}', '${id(105)}', '${id(102)}', 'clasificacion', 1, 90100, ${huella});
      insert into observaciones (espacio_id, id, partido_id, equipo_id, autor, dispositivo, actualizado_at) values ('${e}', '${id(106)}', '${id(105)}', '${id(100)}', ${huella});
      insert into medios (espacio_id, id, equipo_id, evento_id, partido_id, tipo, ruta, autor, dispositivo, creado_at) values ('${e}', '${id(107)}', '${id(100)}', '${id(102)}', '${id(105)}', 'foto', '${e}/${id(107)}', ${huella});
      insert into valoraciones (espacio_id, evento_id, equipo_id, notas, actualizado_at) values ('${e}', '${id(102)}', '${id(100)}', 'SECRETO', now());
      insert into borrados (espacio_id, tabla, id, borrado_at) values ('${e}', 'medios', '${id(108)}', now());
      insert into storage.objects (bucket_id, name) values ('scouting', '${e}/${id(107)}');
      insert into robots_compartidos (espacio_id, numero, temporada, version_ficha, datos, compartido) select id, numero, '2026-2027', '2', '{}', false from espacios where id = '${e}';
    `)
  }
  await pg.exec("insert into storage.objects (bucket_id, name) values ('logos', 'x/logo.png')")
})

const espaciosEn = (filas: Fila[]) => [...new Set(filas.map((f) => f.espacio_id))]
const leer = (quien: string, tabla: string) => como(pg, quien, `select * from ${tabla}`)
/** Una fila tal como está guardada, para intentar meterla con otra cuenta. */
const filaDe = async (tabla: string, espacio: string) =>
  (await pg.query<{ f: Fila }>(`select to_jsonb(t) f from ${tabla} t where espacio_id = $1`, [espacio])).rows[0]!.f
const meter = (quien: string, tabla: string, fila: Fila, antes?: string) =>
  como(pg, quien, `insert into ${tabla} select * from jsonb_populate_record(null::${tabla}, $1)`, [JSON.stringify(fila)], { antes })

describe('la base completa', () => {
  test('todas las tablas están clasificadas y protegidas', async () => {
    const { rows } = await pg.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v','m','p','f')")
    expect(rows.map((r) => r.relname).sort()).toEqual([...SCOUTING, ...PUBLICAS, ...OTRAS].sort())
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([])
    // Las únicas que se pueden llamar desde internet. Corren con los permisos de quien las llama.
    expect((await pg.query(`select proname, prosecdef, (select string_agg(r, ',') from unnest(array['anon','authenticated','service_role']) r where has_function_privilege(r, p.oid, 'execute')) quien
      from pg_proc p where pronamespace = 'public'::regnamespace order by 1`)).rows).toEqual([
      { proname: 'aprobar_solicitud', prosecdef: false, quien: 'authenticated' }, { proname: 'mi_cuenta', prosecdef: false, quien: 'authenticated' }, { proname: 'recibir_solicitud', prosecdef: false, quien: 'service_role' }])
    // Las funciones que se saltan las políticas no pueden depender de la ruta de búsqueda.
    expect((await pg.query("select proname from pg_proc where pronamespace = 'privado'::regnamespace and not coalesce(proconfig::text like '%search_path=%', false)")).rows).toEqual([])
  })

  for (const abierta of [true, false]) {
    test(`los permisos son los mismos aunque Supabase ${abierta ? 'abra' : 'no abra'} las tablas nuevas`, async () => {
      const base = abierta ? pg : await crearBase(false)
      const { rows } = await base.query<{ quien: string; tabla: string; que: string }>(`
        select r.rolname quien, c.relname tabla, string_agg(p, ',' order by p) que
        from pg_class c, pg_roles r, unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p
        where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and r.rolname in ('anon','authenticated') and has_table_privilege(r.rolname, c.oid, p)
        group by 1, 2`)
      const de = (q: string) => Object.fromEntries(rows.filter((r) => r.quien === q).map((r) => [r.tabla, r.que]))
      expect(de('anon')).toEqual(Object.fromEntries(PUBLICAS.map((t) => [t, 'SELECT'])))
      const todo = 'DELETE,INSERT,SELECT,UPDATE'
      expect(de('authenticated')).toEqual({
        ...Object.fromEntries([...SCOUTING, ...PUBLICAS, 'robots_compartidos'].map((t) => [t, todo])),
        espacios: 'SELECT', miembros: 'SELECT', admins: 'SELECT', solicitudes: 'DELETE,SELECT,UPDATE',
      })
    })
  }

  test('ninguna llave ni referencia del scouting cruza de un equipo a otro', async () => {
    const { rows } = await pg.query<{ tabla: string; tipo: string; hacia: string; columnas: string[] }>(`
      select c.conrelid::regclass::text tabla, c.contype tipo, c.confrelid::regclass::text hacia,
        array(select attname::text from unnest(c.conkey) with ordinality k(n, o) join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.n order by o) columnas
      from pg_constraint c where c.contype in ('p','u','f') and c.connamespace = 'public'::regnamespace`)
    const delScouting = rows.filter((r) => SCOUTING.includes(r.tabla))
    expect(delScouting.length).toBeGreaterThan(30)
    expect(delScouting.filter((r) => r.columnas[0] !== 'espacio_id')).toEqual([])
    // El directorio público no se conecta con el scouting.
    expect(rows.filter((r) => r.tipo === 'f' && SCOUTING.includes(r.hacia) && !SCOUTING.includes(r.tabla))).toEqual([])
    expect(rows.filter((r) => r.tipo === 'f' && PUBLICAS.includes(r.hacia) && SCOUTING.includes(r.tabla))).toEqual([])
  })
})

describe.each(SCOUTING)('scouting: %s', (tabla) => {
  const soloCoach = DEL_COACH.includes(tabla)

  test('cada quien ve solo lo de su equipo', async () => {
    expect((await leer('publico', tabla)).error).toBe(SIN_PERMISO)
    for (const q of [cuentas.sinEquipo, cuentas.admin, cuentas.coachC]) expect(await leer(q, tabla)).toMatchObject({ filas: [], error: null })
    for (const [q, e] of [[cuentas.coachA, A], [cuentas.coachB, B]] as const) expect(espaciosEn((await leer(q, tabla)).filas)).toEqual([e])
    for (const [q, e] of [[cuentas.scoutA, A], [cuentas.scoutB, B]] as const) expect(espaciosEn((await leer(q, tabla)).filas)).toEqual(tabla === 'valoraciones' ? [] : [e])
  })

  test('nadie escribe en otro equipo, ni puede saber si existe', async () => {
    const ajena = await filaDe(tabla, B)
    for (const q of ['publico', cuentas.scoutA, cuentas.coachA, cuentas.coachC, cuentas.admin, cuentas.sinEquipo]) {
      // Repetir una fila que sí existe y mandarla a un equipo inventado dan el mismo error.
      expect((await meter(q, tabla, ajena)).error).toBe(SIN_PERMISO)
      expect((await meter(q, tabla, { ...ajena, espacio_id: id(999) })).error).toBe(SIN_PERMISO)
      for (const sql of [`update ${tabla} set espacio_id = espacio_id where espacio_id = '${B}'`, `delete from ${tabla} where espacio_id = '${B}'`]) {
        const r = await como(pg, q, sql)
        expect(q === 'publico' ? r.error : r.tocadas).toBe(q === 'publico' ? SIN_PERMISO : 0)
      }
    }
    // Tampoco se puede mandar lo propio a otro equipo.
    expect((await como(pg, cuentas.coachA, `update ${tabla} set espacio_id = '${B}'`)).error).toBe(SIN_PERMISO)
  })

  test('en su equipo: el scout agrega y corrige; solo el coach borra', async () => {
    const propia = await filaDe(tabla, A)
    const antes = `delete from ${tabla} where espacio_id = '${A}'`
    expect(await meter(cuentas.coachA, tabla, propia, antes)).toMatchObject({ error: null, tocadas: 1 })
    expect((await meter(cuentas.scoutA, tabla, propia, antes)).error).toBe(soloCoach ? SIN_PERMISO : null)
    const editar = `update ${tabla} set espacio_id = espacio_id`
    expect((await como(pg, cuentas.coachA, editar)).tocadas).toBe(1)
    expect((await como(pg, cuentas.scoutA, editar)).tocadas).toBe(soloCoach ? 0 : 1)
    expect((await como(pg, cuentas.scoutA, `delete from ${tabla}`)).tocadas).toBe(0)
    expect((await como(pg, cuentas.coachA, `delete from ${tabla}`)).tocadas).toBe(1)
  })
})

test('un registro no puede apuntar a datos que solo existen en otro equipo', async () => {
  const alta = `insert into equipos (espacio_id, id, numero, nombre, autor, dispositivo, actualizado_at) values ('${B}', '${id(200)}', 90200, 'Solo de B', 'Coach', 'd', now())`
  const ficha = { ...(await filaDe('contactos', A)), id: id(201), equipo_id: id(200) }
  const conEl = await meter(cuentas.scoutA, 'contactos', ficha, alta)
  const sinEl = await meter(cuentas.scoutA, 'contactos', ficha)
  expect([conEl.error, sinEl.error]).toEqual(['23503', '23503'])
})

test('cuentas: nadie se da permisos solo', async () => {
  expect((await leer(cuentas.scoutA, 'miembros')).filas.map((f) => f.usuario_id)).toEqual([cuentas.scoutA])
  expect((await leer(cuentas.coachA, 'miembros')).filas).toHaveLength(2)
  expect((await leer(cuentas.admin, 'miembros')).filas).toEqual([])
  expect((await leer(cuentas.coachA, 'espacios')).filas.map((f) => f.id)).toEqual([A])
  expect((await leer(cuentas.coachA, 'admins')).filas).toEqual([])
  for (const q of Object.values(cuentas)) {
    expect((await como(pg, q, `insert into admins values ('${q}')`)).error).toBe(SIN_PERMISO)
    expect((await como(pg, q, `insert into miembros values ('${cuentas.sinEquipo}', '${B}', 'coach', 'Coach 2')`)).error).toBe(SIN_PERMISO)
    expect((await como(pg, q, "update miembros set rol = 'coach'")).error).toBe(SIN_PERMISO)
    expect((await como(pg, q, 'delete from espacios')).error).toBe(SIN_PERMISO)
  }
  expect((await como(pg, cuentas.coachC, 'update espacios set activo = true')).tocadas).toBe(0)
  expect((await como(pg, cuentas.admin, `update espacios set activo = true where id = '${C}'`)).tocadas).toBe(1)
  expect((await como(pg, cuentas.admin, 'update espacios set numero = 1')).error).toBe(SIN_PERMISO)
  expect((await como(pg, cuentas.coachA, "insert into espacios (numero, nombre, activo) values (90009, 'x', true)")).error).toBe(SIN_PERMISO)
  await expect(pg.query(`insert into miembros values ('${cuentas.sinEquipo}', '${A}', 'scout', 'Juan Pérez')`)).rejects.toThrow()
})

test('directorio: el público ve solo lo publicado y aprobado; solo el administrador lo cambia', async () => {
  for (const q of ['publico', cuentas.sinEquipo, cuentas.scoutA, cuentas.coachA, cuentas.coachC]) {
    expect((await leer(q, 'directorio')).filas.map((f) => f.nombre)).toEqual(['Publicado'])
    expect((await leer(q, 'directorio_contactos')).filas.map((f) => f.valor)).toEqual(['https://si.example'])
    expect((await leer(q, 'consejos')).filas.map((f) => f.titulo)).toEqual(['Aprobado'])
    for (const t of PUBLICAS) {
      const r = await como(pg, q, `delete from ${t}`)
      expect(r.error ?? r.tocadas).toBe(q === 'publico' ? SIN_PERMISO : 0)
    }
    expect((await como(pg, q, "insert into directorio (numero, nombre) values (90060, 'x')")).error).toBe(SIN_PERMISO)
    expect((await como(pg, q, "insert into solicitudes (tipo, datos) values ('publicar', '{}')")).error).toBe(SIN_PERMISO)
    const s = await leer(q, 'solicitudes')
    expect(s.error ?? s.filas.length).toBe(q === 'publico' ? SIN_PERMISO : 0)
  }
  expect((await leer(cuentas.admin, 'directorio')).filas).toHaveLength(2)
  expect((await leer(cuentas.admin, 'solicitudes')).filas).toHaveLength(1)
  // Sin autorización no se publica, ni siquiera el administrador.
  expect((await como(pg, cuentas.admin, 'update directorio set publicado = true')).error).toBe('23514')
})

test('robot compartido: empieza apagado, lo ven solo cuentas activas y nadie sabe quién lo vio', async () => {
  const ve = async (q: string, antes?: string) => {
    const r = await como(pg, q, 'select numero from robots_compartidos order by 1', [], { antes })
    return r.error ?? r.filas.map((f) => f.numero)
  }
  const compartir = 'update robots_compartidos set compartido = true'
  expect(await ve(cuentas.coachA)).toEqual([90001])
  expect(await ve(cuentas.coachA, compartir)).toEqual([90001, 90002]) // el 90003 está en pausa
  expect(await ve(cuentas.scoutB, compartir)).toEqual([90001, 90002])
  for (const q of [cuentas.admin, cuentas.sinEquipo, cuentas.coachC]) expect(await ve(q, compartir)).toEqual([])
  expect(await ve('publico', compartir)).toBe(SIN_PERMISO)
  expect((await como(pg, cuentas.scoutA, compartir)).tocadas).toBe(0)
  expect((await como(pg, cuentas.coachA, compartir)).tocadas).toBe(1)
  expect((await como(pg, cuentas.coachA, 'update robots_compartidos set numero = 90002')).error).toBe('23503')
})

test('archivos: cada equipo entra solo a su carpeta y los logos son de equipos publicados', async () => {
  const fotos = async (q: string) => (await como(pg, q, "select name from storage.objects where bucket_id = 'scouting'")).filas.map((f) => String(f.name).split('/')[0])
  expect([await fotos(cuentas.scoutA), await fotos(cuentas.coachB)]).toEqual([[A], [B]])
  for (const q of ['publico', cuentas.admin, cuentas.sinEquipo, cuentas.coachC]) expect(await fotos(q)).toEqual([])
  const subir = async (q: string, bucket: string, nombre: string) => (await como(pg, q, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, nombre])).error
  expect(await subir(cuentas.scoutA, 'scouting', `${A}/${id(300)}`)).toBeNull()
  for (const [q, n] of [[cuentas.scoutA, `${B}/x`], [cuentas.scoutA, 'x'], [cuentas.scoutA, `x/${A}/y`], [cuentas.coachC, `${C}/x`], [cuentas.admin, `${A}/x`], ['publico', `${A}/x`]] as const) {
    expect(await subir(q, 'scouting', n)).toBe(SIN_PERMISO)
  }
  expect((await como(pg, cuentas.scoutA, 'delete from storage.objects')).tocadas).toBe(0)
  expect((await como(pg, cuentas.coachA, 'delete from storage.objects')).tocadas).toBe(1)
  expect(await subir(cuentas.admin, 'logos', `${id(501)}/logo.png`)).toBeNull()
  expect(await subir(cuentas.admin, 'logos', `${id(502)}/logo.png`)).toBe(SIN_PERMISO)
  expect(await subir(cuentas.coachA, 'logos', `${id(501)}/logo.png`)).toBe(SIN_PERMISO)
  expect((await pg.query<{ public: boolean }>("select public from storage.buckets where id = 'scouting'")).rows[0]!.public).toBe(false)
})

test('la hora de subida la pone el servidor y hay un tope de tamaño', async () => {
  const r = await como(pg, cuentas.scoutA, "update fichas set subido_at = '2000-01-01' returning subido_at > now() - interval '1 hour' as bien")
  expect(r.filas).toEqual([{ bien: true }])
  expect((await como(pg, cuentas.scoutA, "update fichas set datos = jsonb_build_object('x', repeat('y', 600000))")).error).toBe('23514')
})

test('borrar un evento conserva los puntajes y las fotos', async () => {
  const r = await como(pg, cuentas.coachA, 'delete from eventos', [], { guardar: false })
  expect(r).toMatchObject({ error: null, tocadas: 1 })
  await pg.transaction(async (tx) => {
    await tx.exec(`delete from eventos where espacio_id = '${A}'`)
    const { rows } = await tx.query(`select espacio_id, evento_id from puntajes where espacio_id = '${A}' union all select espacio_id, evento_id from medios where espacio_id = '${A}'`)
    expect(rows).toEqual([{ espacio_id: A, evento_id: null }, { espacio_id: A, evento_id: null }])
    await tx.rollback()
  })
})

test('la hoja que se corre en Supabase da lo mismo y no deja nada', async () => {
  const base = await crearBase()
  const hoja = readFileSync('supabase/pruebas/permisos.sql', 'utf8')
  await expect(base.exec(hoja)).rejects.toThrow(/^SACBE: \d{3} pruebas, 0 fallas/)
  expect((await base.query('select (select count(*) from espacios) + (select count(*) from auth.users) + (select count(*) from storage.objects) as n')).rows).toEqual([{ n: 0 }])
  // Y sí se da cuenta cuando algo está mal.
  await base.exec('create policy hueco on fichas for select to authenticated using (true); grant insert on admins to authenticated; create policy hueco on admins for insert to authenticated with check (true)')
  await expect(base.exec(hoja)).rejects.toThrow(/coach A ve fichas: 2 ajenas de 3.*scout A: insert into public.admins/)
}, 60_000)
