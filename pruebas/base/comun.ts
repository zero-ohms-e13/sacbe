// Postgres de verdad dentro de la prueba, con lo mínimo que Supabase ya trae. No usa internet.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'

const MIGRACIONES = 'supabase/migrations'
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage; grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`
// Así venían los proyectos de Supabase: todo lo que se crea queda abierto. Es el peor caso.
const TODO_ABIERTO = `
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`

export async function crearBase(abierta = true) {
  const pg = new PGlite()
  await pg.exec(SUPABASE + (abierta ? TODO_ABIERTO : ''))
  for (const f of readdirSync(MIGRACIONES).sort()) await pg.exec(readFileSync(`${MIGRACIONES}/${f}`, 'utf8'))
  return pg
}

export type Fila = Record<string, unknown>
export interface Resultado { filas: Fila[]; tocadas: number; error: string | null }
/** 'publico' = sin entrar; 'servidor' = la Edge Function; otro texto = id de la cuenta. */
export type Quien = string

/** Corre algo con los permisos de alguien. Todo se deshace al final, salvo con `guardar`. */
export async function como(pg: PGlite, quien: Quien, sql: string, datos: unknown[] = [], { antes, guardar }: { antes?: string; guardar?: boolean } = {}): Promise<Resultado> {
  let r: Resultado = { filas: [], tocadas: 0, error: null }
  await pg.transaction(async (tx) => {
    if (antes) await tx.exec(antes)
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [quien === 'publico' || quien === 'servidor' ? '' : quien])
    await tx.exec(`set local role ${quien === 'publico' ? 'anon' : quien === 'servidor' ? 'service_role' : 'authenticated'}`)
    try {
      const q = await tx.query<Fila>(sql, datos)
      r = { filas: q.rows, tocadas: q.affectedRows ?? 0, error: null }
    } catch (e) {
      r = { filas: [], tocadas: 0, error: (e as { code?: string }).code ?? String(e) }
    }
    if (r.error || !guardar) await tx.rollback()
  })
  return r
}
/** Código de Postgres cuando no hay permiso o una política lo impide. */
export const SIN_PERMISO = '42501'
export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
