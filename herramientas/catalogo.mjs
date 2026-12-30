// Descarga los equipos y regionales de México para usarlos sin internet.
// Uso: node herramientas/catalogo.mjs   (una vez antes de cada publicación importante)
// Fuente: api.ftcscout.org. Piden no pasar de 1 o 2 consultas por segundo y uso sin fines de lucro.
import { writeFile } from 'node:fs/promises'

const TEMPORADA = 2026
const API = 'https://api.ftcscout.org/rest/v1'
const pausa = () => new Promise((r) => setTimeout(r, 700))

async function traer(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'sacbe (github.com/zero-ohms-e13/sacbe)' } })
  if (!r.ok) throw new Error(`${r.status} en ${url}`)
  await pausa()
  return r
}
const json = async (ruta) => (await traer(API + ruta)).json()
const limpio = (t) => t?.replace(/\s+/g, ' ').trim() || null

const crudos = (await json('/teams/search?limit=100000')).filter((t) => t.country === 'Mexico' && t.number < 90000)
if (crudos.length < 200) throw new Error(`Llegaron muy pocos equipos (${crudos.length}); no se reemplaza el catálogo`)

const equipos = []
for (const t of crudos.sort((a, b) => a.number - b.number)) {
  let logo = null
  if (t.avatar) {
    const r = await traer(t.avatar)
    const tipo = r.headers.get('content-type') ?? ''
    const bytes = Buffer.from(await r.arrayBuffer())
    if (tipo === 'image/png' && bytes.length < 60_000) logo = `data:image/png;base64,${bytes.toString('base64')}`
  }
  equipos.push({
    numero: t.number, nombre: limpio(t.name) ?? `Equipo ${t.number}`, escuela: limpio(t.schoolName),
    ciudad: limpio(t.city), estado: limpio(t.state), anio_rookie: t.rookieYear, logo,
  })
}

const eventos = (await json(`/events/search/${TEMPORADA}?region=MX&limit=200`))
  .filter((e) => ['Qualifier', 'Championship', 'LeagueTournament'].includes(e.type))
  .map((e) => ({ codigo: e.code, nombre: limpio(e.name), ciudad: limpio(e.city), inicio: e.start, fin: e.end }))
  .sort((a, b) => a.inicio.localeCompare(b.inicio))

await writeFile('public/catalogo-mx.json', JSON.stringify({ actualizado: new Date().toISOString().slice(0, 10), equipos, eventos }))
console.log(`${equipos.length} equipos, ${equipos.filter((e) => e.logo).length} con logo, ${eventos.length} eventos`)
