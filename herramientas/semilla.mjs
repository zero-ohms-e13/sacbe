// Escribe el SQL que pone en Supabase los equipos inventados de la muestra (src/directorio/demo.ts).
// Uso: node --experimental-strip-types herramientas/semilla.mjs. Después se pega supabase/pruebas/muestra.sql en el editor SQL.
// Antes de publicar se quitan con supabase/pruebas/quitar_muestra.sql.
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { demo } from '../src/directorio/demo.ts'

const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'string' ? `'${v.replaceAll("'", "''")}'` : String(v))
const json = (v) => `${q(JSON.stringify(v))}::jsonb`

// La base solo acepta logos PNG.
const navegador = await chromium.launch()
const pagina = await navegador.newPage()
const png = (svg) => pagina.evaluate(async (src) => {
  const i = new Image(); i.src = src; await i.decode()
  const l = document.createElement('canvas'); l.width = l.height = 128
  l.getContext('2d').drawImage(i, 0, 0, 128, 128)
  return l.toDataURL('image/png')
}, svg)

const sql = ['-- Generado con herramientas/semilla.mjs. Equipos inventados; ninguno existe.', 'begin;',
  readFileSync('supabase/pruebas/quitar_muestra.sql', 'utf8').replace(/^--.*\n/gm, '').trim()]
for (const e of demo.equipos) {
  sql.push(`with d as (insert into public.directorio (numero, nombre, escuela, ciudad, estado, pais, anio_rookie, descripcion, acepta_mentoria, publicado, autorizado_at)
  values (${[e.numero, e.nombre, e.escuela, e.ciudad, e.estado, e.pais, e.anio_rookie, e.descripcion, e.acepta_mentoria].map(q).join(', ')}, true, now()) returning id)
insert into public.directorio_contactos (directorio_id, tipo, valor, publico) select d.id, c.* from d, (values ${e.contactos.map((c) => `(${[c.tipo, c.valor, c.publico].map(q).join(', ')})`).join(', ')}) c;`)
}
demo.consejos.forEach((c, i) => sql.push(`insert into public.consejos (directorio_id, tema, titulo, texto, aprobado, creado_at)
  select id, ${[c.tema, c.titulo, c.texto].map(q).join(', ')}, true, now() + interval '${i} seconds' from public.directorio where numero = ${c.numero};`))
for (const s of demo.solicitudes) {
  const logo = s.tipo === 'publicar' && s.datos.logo ? await png(s.datos.logo) : null
  sql.push(`insert into public.solicitudes (tipo, datos, logo, estado, motivo, creado_at)
  values (${q(s.tipo)}, ${json(s.tipo === 'publicar' ? { ...s.datos, logo: null } : s.datos)}, ${[logo, s.estado, s.motivo, s.creado_at].map(q).join(', ')});`)
}
await navegador.close()
writeFileSync('supabase/pruebas/muestra.sql', [...sql, 'commit;', ''].join('\n'))
