-- Sacbé: base de datos (Supabase / Postgres). Fase 2.
-- La Fase 1 usa las MISMAS tablas y nombres en IndexedDB (Dexie).
create table espacios (            -- equipo que hace scouting (hoy solo Zero-Ohms)
  id uuid primary key default gen_random_uuid(),
  nombre text not null
);
create table miembros (
  usuario_id uuid not null,        -- auth.users.id
  espacio_id uuid not null references espacios on delete cascade,
  rol text not null check (rol in ('coach','scout')),
  alias text not null,             -- "Scout 1", nunca nombre completo
  primary key (usuario_id, espacio_id)
);
create table admins (usuario_id uuid primary key);  -- administran el directorio público

-- ---------- DIRECTORIO PÚBLICO ----------
create table equipos (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique check (numero between 1 and 99999),
  nombre text not null,
  escuela text, ciudad text, estado text, pais text default 'México',
  anio_rookie int,
  logo_ruta text, descripcion text,
  acepta_mentoria boolean not null default false,  -- "pueden escribirnos con dudas"
  publicado boolean not null default false,        -- solo con autorización del equipo
  autorizado_at timestamptz,
  actualizado_at timestamptz not null default now(),
  check (not publicado or autorizado_at is not null)
);
create table contactos (            -- solo canales DEL EQUIPO, no de personas
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  tipo text not null check (tipo in ('correo','instagram','facebook','tiktok','youtube','x','linkedin','discord','web','whatsapp','otro')),
  valor text not null,
  publico boolean not null default false,
  unique (equipo_id, tipo, valor)
);
create table consejos (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  tema text not null check (tema in ('iniciar_temporada','portafolio','programacion','mecanica','patrocinios','outreach','otro')),
  titulo text not null, texto text not null,
  aprobado boolean not null default false,
  creado_at timestamptz not null default now()
);
create table solicitudes (          -- entra por Edge Function, nunca directo desde el navegador
  id uuid primary key default gen_random_uuid(),
  datos jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  creado_at timestamptz not null default now()
);

-- ---------- SCOUTING PRIVADO ----------
create table eventos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  nombre text not null, codigo_first text, inicio date, fin date, sede text,
  temporada text not null default '2026-2027'
);
create table evento_equipos (
  evento_id uuid not null references eventos on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  primary key (evento_id, equipo_id)
);
create table fichas (               -- pit scouting: una por equipo y evento
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  evento_id uuid not null references eventos on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  version_ficha text not null,
  datos jsonb not null default '{}',   -- llaves = ids de ficha_scouting.json
  tiene_auto text generated always as (datos->>'tiene_auto') stored,
  chasis_tipo text generated always as (datos->>'chasis_tipo') stored,
  flower text generated always as (datos->>'flower') stored,
  elementos text generated always as (datos->>'elementos') stored,
  horas jsonb not null default '{}',     -- hora de cada respuesta, para fusionar campo por campo
  historial jsonb not null default '[]',
  autor text not null, dispositivo text not null,
  actualizado_at timestamptz not null default now(),
  unique (espacio_id, evento_id, equipo_id)
);
create table puntajes (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  evento_id uuid references eventos on delete set null,
  contexto text not null check (contexto in ('practica_solo','practica_con_aliado','partido_oficial')),
  fuente text not null check (fuente in ('lo_dijo_el_equipo','lo_vimos','oficial')),
  puntos_sin_fouls int check (puntos_sin_fouls >= 0),
  puntos_con_fouls int check (puntos_con_fouls >= 0),
  puntos_auto int check (puntos_auto >= 0),
  puntos_teleop int check (puntos_teleop >= 0),
  fecha date, autor text, dispositivo text,
  actualizado_at timestamptz not null default now(),
  check (puntos_con_fouls is null or puntos_sin_fouls is null or puntos_con_fouls >= puntos_sin_fouls),
  check (num_nonnulls(puntos_sin_fouls, puntos_con_fouls, puntos_auto, puntos_teleop) > 0)
);
create table partidos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  evento_id uuid not null references eventos on delete cascade,
  tipo text not null check (tipo in ('practica','clasificacion','playoff')),
  numero int not null,
  rojo1 int, rojo2 int, azul1 int, azul2 int,  -- números de equipo
  resultado jsonb,                              -- desglose oficial
  unique (espacio_id, evento_id, tipo, numero)
);
create table observaciones (        -- un robot en un partido
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  partido_id uuid not null references partidos on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  datos jsonb not null default '{}',
  autor text not null, dispositivo text not null,
  actualizado_at timestamptz not null default now(),
  unique (partido_id, equipo_id, dispositivo)
);
create table medios (               -- fotos y videos del robot (bucket privado)
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references espacios on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  evento_id uuid references eventos on delete set null,
  partido_id uuid references partidos on delete set null,
  tipo text not null check (tipo in ('foto','video')),
  ruta text, enlace text,           -- video: enlace no listado, o solo en el dispositivo
  nota text, autor text, dispositivo text,
  creado_at timestamptz not null default now()
);
create table valoraciones (         -- SOLO coach
  espacio_id uuid not null references espacios on delete cascade,
  evento_id uuid not null references eventos on delete cascade,
  equipo_id uuid not null references equipos on delete cascade,
  estrellas jsonb not null default '{}', etiquetas text[] not null default '{}', notas text,
  orden int, estado text not null default 'disponible' check (estado in ('disponible','elegido','rechazo')),
  primary key (espacio_id, evento_id, equipo_id)
);

-- Un renglón por equipo, contexto y fuente: nunca se mezcla lo dicho con lo oficial
create view maximos with (security_invoker = true) as
select espacio_id, equipo_id, contexto, fuente,
  max(puntos_sin_fouls) as max_sin_fouls, max(puntos_con_fouls) as max_con_fouls,
  max(puntos_auto) as max_auto, max(puntos_teleop) as max_teleop
from puntajes group by 1,2,3,4;

-- ---------- PERMISOS ----------
create function es_miembro(e uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.miembros where usuario_id = (select auth.uid()) and espacio_id = e) $$;
create function es_coach(e uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.miembros where usuario_id = (select auth.uid()) and espacio_id = e and rol = 'coach') $$;
create function es_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.admins where usuario_id = (select auth.uid())) $$;
create function hace_scouting() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.miembros where usuario_id = (select auth.uid())) $$;

do $$ declare t text; begin
  foreach t in array array['espacios','miembros','admins','equipos','contactos','consejos','solicitudes','eventos','evento_equipos','fichas','puntajes','partidos','observaciones','medios','valoraciones'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  -- scouting: solo miembros del espacio; borrar, solo coach
  foreach t in array array['eventos','fichas','puntajes','partidos','observaciones','medios'] loop
    execute format('create policy ver on %I for select to authenticated using (es_miembro(espacio_id))', t);
    execute format('create policy crear on %I for insert to authenticated with check (es_miembro(espacio_id))', t);
    execute format('create policy editar on %I for update to authenticated using (es_miembro(espacio_id)) with check (es_miembro(espacio_id))', t);
    execute format('create policy borrar on %I for delete to authenticated using (es_coach(espacio_id))', t);
  end loop;
end $$;
create policy coach on valoraciones for all to authenticated using (es_coach(espacio_id)) with check (es_coach(espacio_id));
create policy ver on espacios for select to authenticated using (es_miembro(id));
create policy ver on miembros for select to authenticated using (usuario_id = (select auth.uid()) or es_coach(espacio_id));
create policy todo on evento_equipos for all to authenticated
  using (exists (select 1 from eventos e where e.id = evento_id and es_miembro(e.espacio_id)))
  with check (exists (select 1 from eventos e where e.id = evento_id and es_miembro(e.espacio_id)));
-- directorio
create policy publico on equipos for select to anon, authenticated using (publicado);
create policy scouts_ven on equipos for select to authenticated using (hace_scouting());
create policy scouts_agregan on equipos for insert to authenticated with check (hace_scouting() and not publicado);
create policy admin on equipos for all to authenticated using (es_admin()) with check (es_admin());
create policy publico on contactos for select to anon, authenticated
  using (publico and exists (select 1 from equipos e where e.id = equipo_id and e.publicado));
create policy admin on contactos for all to authenticated using (es_admin()) with check (es_admin());
create policy publico on consejos for select to anon, authenticated
  using (aprobado and exists (select 1 from equipos e where e.id = equipo_id and e.publicado));
create policy admin on consejos for all to authenticated using (es_admin()) with check (es_admin());
create policy admin on solicitudes for all to authenticated using (es_admin()) with check (es_admin());

grant select on equipos, contactos, consejos to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
-- anon no recibe permiso sobre ninguna tabla de scouting
revoke all on espacios, miembros, admins, solicitudes, eventos, evento_equipos, fichas, puntajes, partidos, observaciones, medios, valoraciones, maximos from anon;
