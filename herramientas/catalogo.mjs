// Descarga los equipos y eventos públicos de FTC, un archivo por país.
// Uso: node herramientas/catalogo.mjs   (una vez antes de cada publicación importante)
// Fuente: api.ftcscout.org. Piden no pasar de 1 o 2 consultas por segundo y uso sin fines de lucro.
import { mkdir, writeFile } from 'node:fs/promises'

const TEMPORADA = 2026
const API = 'https://api.ftcscout.org/rest/v1'
const TIPOS = ['Qualifier', 'LeagueMeet', 'LeagueTournament', 'SuperQualifier', 'Championship']
const MUNDIALES = ['FIRSTChampionship', 'Premier']
// Solo México lleva los logos adentro, para verlos sin internet. En los demás se guarda el enlace.
const CON_LOGOS = 'mexico'

const pausa = () => new Promise((r) => setTimeout(r, 600))
async function traer(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'sacbe (github.com/zero-ohms-e13/sacbe)' } })
  if (!r.ok) throw new Error(`${r.status} en ${url}`)
  await pausa()
  return r
}
const json = async (ruta) => (await traer(API + ruta)).json()
const limpio = (t) => t?.replace(/\s+/g, ' ').trim() || undefined

// Nombres de países en español, a partir del nombre en inglés.
const [ingles, espanol] = ['en', 'es-MX'].map((l) => new Intl.DisplayNames(l, { type: 'region' }))
const traduccion = {
  USA: 'Estados Unidos', Independent: 'Sin país', 'Chinese Taipei': 'Taiwán', 'Antigua and Barbuda': 'Antigua y Barbuda',
  'Czech Republic': 'Chequia', 'Democratic Republic of the Congo': 'República Democrática del Congo',
  'Ivory Coast': 'Costa de Marfil', Palestine: 'Palestina', 'Trinidad and Tobago': 'Trinidad y Tobago',
}
// El mismo país escrito de dos formas.
const mismo = { Turkey: 'Türkiye', Swaziland: 'Eswatini' }
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const c = String.fromCharCode(a, b)
  if (ingles.of(c) !== c) traduccion[ingles.of(c)] ??= espanol.of(c)
}
const slug = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const equipos = (await json('/teams/search?limit=100000')).filter((t) => t.number < 90000 && t.country)
const eventos = await json(`/events/search/${TEMPORADA}?limit=100000`)
if (equipos.length < 15_000 || eventos.length < 200) throw new Error('Llegaron muy pocos datos; no se reemplaza el catálogo')

const evento = (e) => ({
  codigo: e.code, nombre: limpio(e.name) ?? e.code, ciudad: limpio(e.city), estado: limpio(e.state), inicio: e.start, fin: e.end,
})
const porFecha = (a, b) => a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre)

await mkdir('public/catalogo', { recursive: true })
const paises = []
for (const [api, lista] of Map.groupBy(equipos, (t) => mismo[t.country] ?? t.country)) {
  const id = slug(api)
  const salida = []
  for (const t of lista.sort((a, b) => a.number - b.number)) {
    let logo = t.avatar?.startsWith('https://cdn.ftcscout.org/') ? t.avatar : undefined
    if (logo && id === CON_LOGOS) {
      const r = await traer(logo)
      const bytes = Buffer.from(await r.arrayBuffer())
      logo = r.headers.get('content-type') === 'image/png' && bytes.length < 60_000
        ? `data:image/png;base64,${bytes.toString('base64')}` : undefined
    }
    salida.push({
      numero: t.number, nombre: limpio(t.name) ?? `Equipo ${t.number}`, escuela: limpio(t.schoolName)?.slice(0, 160),
      ciudad: limpio(t.city), estado: limpio(t.state), anio_rookie: t.rookieYear ?? undefined, logo,
    })
  }
  const suyos = eventos.filter((e) => (mismo[e.country] ?? e.country) === api && TIPOS.includes(e.type)).map(evento).sort(porFecha)
  await writeFile(`public/catalogo/${id}.json`, JSON.stringify({ equipos: salida, eventos: suyos }))
  paises.push({ id, api, nombre: traduccion[api] ?? api, equipos: salida.length })
}
paises.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
await writeFile('public/catalogo/paises.json', JSON.stringify({
  actualizado: new Date().toISOString().slice(0, 10), paises,
  mundiales: eventos.filter((e) => MUNDIALES.includes(e.type)).map(evento).sort(porFecha),
}))
console.log(`${equipos.length} equipos de ${paises.length} países`)
