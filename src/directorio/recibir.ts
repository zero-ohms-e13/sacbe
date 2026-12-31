// Lo que corre en Supabase cuando alguien manda un formulario. Repite las reglas porque cualquiera puede llamarla sin la app.
// Se junta en un solo archivo con: node herramientas/funcion.mjs
import { ZodError } from 'zod'
import { aSolicitud, erroresDe } from './esquema'

export interface ParaGuardar { p_tipo: string; p_datos: object; p_logo: string | null; p_huella: string }
const MAXIMO = 420_000 // un logo de 300 000 y sus datos
const CABECERAS = {
  'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
}
const responder = (status: number, cuerpo: object) => Response.json(cuerpo, { status, headers: CABECERAS })

/** Una marca que no permite saber la dirección de internet, pero sí contar cuántas veces mandó. */
async function huellaDe(req: Request, secreto: string): Promise<string> {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'sin'
  const te = new TextEncoder()
  const llave = await crypto.subtle.importKey('raw', te.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', llave, te.encode(ip)))
  return Array.from(firma.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Lee sin pasar del máximo, aunque no digan cuánto pesa. */
async function leer(req: Request): Promise<string | null> {
  const partes: Uint8Array[] = []
  let total = 0
  for await (const p of (req.body ?? []) as AsyncIterable<Uint8Array>) {
    total += p.length
    if (total > MAXIMO) return null
    partes.push(p)
  }
  return new Blob(partes as BlobPart[]).text()
}

export async function recibir(req: Request, secreto: string, guardar: (s: ParaGuardar) => Promise<string>): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS })
  if (req.method !== 'POST') return responder(405, { error: 'metodo' })
  try {
    const texto = await leer(req)
    if (texto === null) return responder(413, { error: 'pesa_mucho' })
    const cuerpo = JSON.parse(texto) as { formulario?: unknown; valores?: unknown } | null
    const { tipo, datos } = aSolicitud(cuerpo?.formulario, cuerpo?.valores)
    // El logo se guarda aparte.
    const { logo, ...resto } = { logo: null, ...datos } as { logo: string | null }
    const r = await guardar({ p_tipo: tipo, p_datos: { ...resto, ...(tipo === 'publicar' && { logo: null }) }, p_logo: logo, p_huella: await huellaDe(req, secreto) })
    return r === 'ok' ? responder(201, { ok: true }) : responder(429, { error: 'espera' })
  } catch (e) {
    if (e instanceof ZodError) return responder(422, { error: 'datos', campos: erroresDe(e) })
    if (e instanceof SyntaxError) return responder(400, { error: 'formato' })
    console.error(e instanceof Error ? e.message : 'fallo') // sin los datos que mandaron
    return responder(500, { error: 'fallo' })
  }
}
