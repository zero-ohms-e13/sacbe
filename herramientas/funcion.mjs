// Junta la Edge Function "solicitud" en un solo archivo, con las mismas reglas que usa la app.
// Uso: node herramientas/funcion.mjs [salida]
import { writeFileSync, readFileSync } from 'node:fs'
import { build } from 'vite'

const { version } = JSON.parse(readFileSync('node_modules/zod/package.json', 'utf8'))
const ENTRADA = `
import { recibir } from '/src/directorio/recibir.ts'
const url = Deno.env.get('SUPABASE_URL')
const secreta = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')).default
const mandar = (ruta, cuerpo) => fetch(url + ruta, { method: 'POST', headers: { apikey: secreta, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
Deno.serve((req) => recibir(req, secreta, async (s) => {
  const r = await mandar('/rest/v1/rpc/recibir_solicitud', s)
  if (!r.ok) throw new Error('La base respondió ' + r.status)
  return r.json()
}, {
  // El correo lo confirma un administrador antes de aprobar.
  crear: async (c) => {
    const r = await mandar('/auth/v1/admin/users', { ...c, email_confirm: true })
    if (r.ok) return 'ok'
    if ((await r.json().catch(() => null))?.error_code === 'email_exists') return 'repetida'
    throw new Error('Las cuentas respondieron ' + r.status)
  },
  olvidar: async (usuario) => {
    const r = await fetch(url + '/rest/v1/solicitudes?tipo=eq.scouting&datos->>usuario=eq.' + usuario, { method: 'DELETE', headers: { apikey: secreta } })
    if (!r.ok) throw new Error('La base respondió ' + r.status)
  },
}))`
const { output } = await build({
  configFile: false, logLevel: 'error',
  plugins: [{ name: 'entrada', resolveId: (id) => (id === 'entrada' ? '\0entrada' : null), load: (id) => (id === '\0entrada' ? ENTRADA : null) }],
  build: { write: false, minify: false, target: 'es2022', rollupOptions: { input: 'entrada', external: ['zod'], preserveEntrySignatures: false, output: { format: 'es', paths: { zod: `npm:zod@${version}` } } } },
})
writeFileSync(process.argv[2] ?? 'supabase/functions/solicitud/index.ts', `// @ts-nocheck\n// Generado con: node herramientas/funcion.mjs. No se edita a mano.\n${output[0].code.replace(/^\/\/#(end)?region.*\n/gm, '')}`)
