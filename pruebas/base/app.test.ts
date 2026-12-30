import { expect, test } from 'vitest'
import { BaseSacbe } from '../../src/datos/bd'
import { agregarContacto, quitarContacto } from '../../src/datos/contactos'
import { agregarAlEvento } from '../../src/datos/equipos'
import { responder } from '../../src/datos/fichas'
import { iniciar } from '../../src/datos/iniciar'
import { guardarEnlace } from '../../src/datos/medios'
import { anotar, guardarPartido } from '../../src/datos/partidos'
import { agregarPuntaje } from '../../src/datos/puntajes'
import type { Fila } from './comun'
import { como, crearBase, id } from './comun'

const LOCAL = ['logo_blob', 'blob'] // solo existe en el dispositivo
const esHora = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)

test('todo lo que guarda la app entra en la base y regresa igual', async () => {
  const [bd, pg] = [new BaseSacbe('nube'), await crearBase()]
  await iniciar(bd, { numero: 90001, nombre: 'Nosotros', primera_temporada: true, evento: null, pais: { id: 'mexico', nombre: 'México' } })
  const ajustes = (await bd.ajustes.get('este'))!
  await agregarAlEvento(bd, ajustes, { numero: 90101, nombre: 'Uno' })
  const uno = (await bd.equipos.where('numero').equals(90101).first())!
  await responder(bd, ajustes, uno, 'capacidad', () => 3)
  await responder(bd, ajustes, uno, 'estrategia', () => 'Primero la HIVE 🐝 "comillas"')
  await agregarPuntaje(bd, ajustes, uno, { contexto: 'practica_solo', fuente: 'lo_vimos', puntos_sin_fouls: 40, puntos_con_fouls: 50, puntos_auto: null, puntos_teleop: null })
  await agregarContacto(bd, uno.id, 'web', 'https://uno.example')
  await agregarContacto(bd, uno.id, 'instagram', 'uno')
  await quitarContacto(bd, (await bd.contactos.toArray()).find((c) => c.tipo === 'instagram')!.id)
  await guardarPartido(bd, ajustes, { tipo: 'clasificacion', numero: 1, rojo1: 90101, rojo2: null, azul1: null, azul2: null })
  await anotar(bd, ajustes, (await bd.partidos.toArray())[0]!.id, uno.id, () => ({ terminada: true, teleop_ciclos: 4 }))
  await guardarEnlace(bd, ajustes, uno, 'https://video.example/v')
  await bd.valoraciones.add({ espacio_id: ajustes.espacio_id, evento_id: ajustes.evento_id, equipo_id: uno.id, estrellas: { anotacion: 4 }, etiquetas: ['ya_hablamos'], notas: 'x', orden: 1, estado: 'disponible', actualizado_at: new Date().toISOString() })

  const [coach, scout] = [id(1), id(2)]
  await pg.exec(`insert into auth.users values ('${coach}'), ('${scout}');
    insert into espacios (id, numero, nombre, activo) values ('${ajustes.espacio_id}', 90001, 'Nosotros', true);
    insert into miembros values ('${coach}', '${ajustes.espacio_id}', 'coach', 'Coach'), ('${scout}', '${ajustes.espacio_id}', 'scout', 'Scout 1');`)
  for (const tabla of ['equipos', 'contactos', 'eventos', 'evento_equipos', 'fichas', 'puntajes', 'partidos', 'observaciones', 'medios', 'valoraciones', 'borrados']) {
    const quien = tabla === 'valoraciones' || tabla === 'borrados' ? coach : scout
    const filas: Fila[] = (await bd.table<Fila>(tabla).toArray()).map((f) => ({
      ...Object.fromEntries(Object.entries(f).filter(([k]) => !LOCAL.includes(k))), espacio_id: ajustes.espacio_id,
    }))
    expect(filas.length, tabla).toBeGreaterThan(0)
    for (const f of filas) {
      const columnas = Object.keys(f).join(', ')
      const sql = `insert into ${tabla} (${columnas}) select ${columnas} from jsonb_populate_record(null::${tabla}, $1)`
      expect((await como(pg, quien, sql, [JSON.stringify(f)], { guardar: true })).error, tabla).toBeNull()
    }
    const guardadas = (await como(pg, quien, `select to_jsonb(t) f from ${tabla} t`)).filas.map((r) => r.f as Fila)
    const parejo = (f: Fila) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, esHora(v) ? Date.parse(v) : v]))
    const sinSubida = guardadas.map(({ subido_at: _, ...f }) => parejo(f))
    expect(sinSubida, tabla).toHaveLength(filas.length)
    expect(sinSubida, tabla).toEqual(expect.arrayContaining(filas.map(parejo)))
  }
})
