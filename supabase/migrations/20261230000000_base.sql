-- Sacbé, Fase 2. Parte de contexto/esquema.sql; los cambios están explicados en DECISIONES.md.
--
-- Tres zonas que no se mezclan:
--   1. Cuentas: qué equipos usan el scouting y quién entra.
--   2. Directorio público: solo equipos que autorizaron publicarse.
--   3. Scouting: cada equipo ve solo lo suyo. Aquí también vive su lista de equipos, porque
--      saber a quién agregó un equipo ya dice a quién está observando.
--
-- En el scouting la llave siempre empieza con espacio_id. Los ids se calculan con el número de equipo
-- y se pueden adivinar: con llaves globales, un choque le diría a otra cuenta qué tienes guardado.

create schema privado;

-- ---------- 1. CUENTAS ----------
create table public.espacios (        -- un equipo que usa el scouting
  id uuid primary key default gen_random_uuid(),
  numero int not null unique check (numero between 1 and 99999),
  nombre text not null check (length(nombre) between 1 and 200),
  activo boolean not null default false,   -- un administrador aprueba a cada equipo
  creado_at timestamptz not null default now(),
  unique (id, numero)
);
create table public.miembros (        -- una cuenta es de un solo equipo
  usuario_id uuid primary key references auth.users on delete cascade,
  espacio_id uuid not null references public.espacios on delete cascade,
  rol text not null check (rol in ('coach', 'scout')),
  alias text not null check (alias ~ '^(Coach|Scout)( [1-9][0-9]{0,2})?$'),   -- nunca un nombre
  unique (espacio_id, alias)
);
create table public.admins (          -- cuidan el directorio; no ven el scouting de nadie
  usuario_id uuid primary key references auth.users on delete cascade
);

-- ---------- 2. DIRECTORIO PÚBLICO ----------
create table public.directorio (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique check (numero between 1 and 99999),
  nombre text not null check (length(nombre) between 1 and 200),
  escuela text, ciudad text, estado text, pais text default 'México',
  anio_rookie int,
  logo_ruta text,
  descripcion text check (length(descripcion) <= 2000),
  acepta_mentoria boolean not null default false,   -- "Pueden escribirnos con dudas"
  publicado boolean not null default false,
  autorizado_at timestamptz,
  actualizado_at timestamptz not null default now(),
  check (not publicado or autorizado_at is not null)
);
create table public.directorio_contactos (   -- solo canales del equipo, no de personas
  id uuid primary key default gen_random_uuid(),
  directorio_id uuid not null references public.directorio on delete cascade,
  tipo text not null check (tipo in ('correo','instagram','facebook','tiktok','youtube','x','linkedin','discord','web','whatsapp','otro')),
  valor text not null check (length(valor) between 1 and 300),
  publico boolean not null default false,
  unique (directorio_id, tipo, valor)
);
create table public.consejos (
  id uuid primary key default gen_random_uuid(),
  directorio_id uuid not null references public.directorio on delete cascade,
  tema text not null check (tema in ('iniciar_temporada','portafolio','programacion','mecanica','patrocinios','outreach','otro')),
  titulo text not null check (length(titulo) between 1 and 200),
  texto text not null check (length(texto) between 1 and 5000),
  aprobado boolean not null default false,
  creado_at timestamptz not null default now()
);
create index on public.consejos (directorio_id);
create table public.solicitudes (     -- entra por una Edge Function, nunca directo desde el navegador
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('publicar','corregir','baja','consejo','scouting')),
  datos jsonb not null check (octet_length(datos::text) <= 400000),
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  motivo text check (length(motivo) <= 1000),   -- por qué se rechazó
  creado_at timestamptz not null default now(),
  check (estado <> 'rechazada' or motivo is not null)
);

-- El robot propio, solo si el equipo decide compartirlo. Es una copia aparte: trae únicamente lo que eligió.
create table public.robots_compartidos (
  espacio_id uuid primary key,
  numero int not null,
  temporada text not null,
  version_ficha text not null,
  datos jsonb not null default '{}' check (octet_length(datos::text) <= 100000),
  compartido boolean not null default false,
  actualizado_at timestamptz not null default now(),
  foreign key (espacio_id, numero) references public.espacios (id, numero) on delete cascade   -- nadie comparte a nombre de otro
);

-- ---------- 3. SCOUTING ----------
-- Mismos nombres que en el dispositivo (src/datos/tipos.ts). subido_at lo pone el servidor.
create domain privado.autor as text check (value ~ '^(Coach|Scout [1-9][0-9]{0,2})$');

create table public.equipos (         -- la lista privada de cada equipo
  espacio_id uuid not null references public.espacios on delete cascade,
  id uuid not null,
  numero int not null check (numero between 1 and 99999),
  nombre text not null,
  escuela text, ciudad text, estado text, pais text, anio_rookie int, descripcion text, logo_ruta text,
  horas jsonb not null default '{}', historial jsonb not null default '[]',
  autor privado.autor not null, dispositivo text not null, actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  unique (espacio_id, numero)
);
create table public.contactos (
  espacio_id uuid not null,
  id uuid not null,
  equipo_id uuid not null,
  tipo text not null check (tipo in ('correo','instagram','facebook','tiktok','youtube','x','linkedin','discord','web','whatsapp','otro')),
  valor text not null,
  publico boolean not null default false,
  actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  unique (espacio_id, equipo_id, tipo, valor),
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade
);
create table public.eventos (
  espacio_id uuid not null references public.espacios on delete cascade,
  id uuid not null,
  nombre text not null, codigo_first text, inicio date, fin date, sede text, temporada text not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id)
);
create table public.evento_equipos (
  espacio_id uuid not null,
  evento_id uuid not null,
  equipo_id uuid not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, evento_id, equipo_id),
  foreign key (espacio_id, evento_id) references public.eventos on delete cascade,
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade
);
create index on public.evento_equipos (espacio_id, equipo_id);
create table public.fichas (          -- una por equipo y evento
  espacio_id uuid not null,
  id uuid not null,
  evento_id uuid not null,
  equipo_id uuid not null,
  version_ficha text not null,
  datos jsonb not null default '{}',     -- llaves = ids de ficha_scouting.json
  horas jsonb not null default '{}',     -- hora de cada respuesta, para fusionar campo por campo
  historial jsonb not null default '[]',
  autor privado.autor not null, dispositivo text not null, actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  unique (espacio_id, evento_id, equipo_id),
  foreign key (espacio_id, evento_id) references public.eventos on delete cascade,
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade
);
create index on public.fichas (espacio_id, equipo_id);
create table public.puntajes (
  espacio_id uuid not null,
  id uuid not null,
  equipo_id uuid not null,
  evento_id uuid,
  contexto text not null check (contexto in ('practica_solo','practica_con_aliado','partido_oficial')),
  fuente text not null check (fuente in ('lo_dijo_el_equipo','lo_vimos','oficial')),
  puntos_sin_fouls int check (puntos_sin_fouls >= 0),
  puntos_con_fouls int check (puntos_con_fouls >= 0),
  puntos_auto int check (puntos_auto >= 0),
  puntos_teleop int check (puntos_teleop >= 0),
  fecha date,
  autor privado.autor not null, dispositivo text not null, actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade,
  foreign key (espacio_id, evento_id) references public.eventos on delete set null (evento_id),
  check (puntos_con_fouls is null or puntos_sin_fouls is null or puntos_con_fouls >= puntos_sin_fouls),
  check (num_nonnulls(puntos_sin_fouls, puntos_con_fouls, puntos_auto, puntos_teleop) > 0)
);
create index on public.puntajes (espacio_id, equipo_id);
create index on public.puntajes (espacio_id, evento_id);
create table public.partidos (
  espacio_id uuid not null,
  id uuid not null,
  evento_id uuid not null,
  tipo text not null check (tipo in ('practica','clasificacion','playoff')),
  numero int not null check (numero >= 1),
  rojo1 int, rojo2 int, azul1 int, azul2 int,   -- números de equipo
  resultado jsonb,                              -- desglose oficial
  horas jsonb not null default '{}', historial jsonb not null default '[]',
  autor privado.autor not null, dispositivo text not null, actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  unique (espacio_id, evento_id, tipo, numero),
  foreign key (espacio_id, evento_id) references public.eventos on delete cascade
);
create table public.observaciones (   -- un robot en un partido
  espacio_id uuid not null,
  id uuid not null,
  partido_id uuid not null,
  equipo_id uuid not null,
  datos jsonb not null default '{}',
  horas jsonb not null default '{}', historial jsonb not null default '[]',
  autor privado.autor not null, dispositivo text not null, actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  unique (espacio_id, partido_id, equipo_id, dispositivo),
  foreign key (espacio_id, partido_id) references public.partidos on delete cascade,
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade
);
create index on public.observaciones (espacio_id, equipo_id);
create table public.medios (          -- fotos y enlaces a videos; el video se queda en el dispositivo
  espacio_id uuid not null,
  id uuid not null,
  equipo_id uuid not null,
  evento_id uuid,
  partido_id uuid,
  tipo text not null check (tipo in ('foto','video')),
  ruta text check (ruta = espacio_id || '/' || id),   -- archivo en el bucket "scouting"
  enlace text check (enlace ~* '^https://'),
  nota text,
  autor privado.autor not null, dispositivo text not null, creado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, id),
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade,
  foreign key (espacio_id, evento_id) references public.eventos on delete set null (evento_id),
  foreign key (espacio_id, partido_id) references public.partidos on delete set null (partido_id)
);
create index on public.medios (espacio_id, equipo_id);
create index on public.medios (espacio_id, evento_id);
create index on public.medios (espacio_id, partido_id);
create table public.valoraciones (    -- SOLO coach
  espacio_id uuid not null,
  evento_id uuid not null,
  equipo_id uuid not null,
  estrellas jsonb not null default '{}', etiquetas text[] not null default '{}', notas text, orden int,
  estado text not null default 'disponible' check (estado in ('disponible','elegido','rechazo')),
  actualizado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, evento_id, equipo_id),
  foreign key (espacio_id, evento_id) references public.eventos on delete cascade,
  foreign key (espacio_id, equipo_id) references public.equipos on delete cascade
);
create index on public.valoraciones (espacio_id, equipo_id);
create table public.borrados (        -- lo que el coach borró, para que no regrese desde otro dispositivo
  espacio_id uuid not null references public.espacios on delete cascade,
  tabla text not null check (tabla in ('contactos','puntajes','medios','evento_equipos')),
  id text not null check (length(id) <= 100),
  borrado_at timestamptz not null,
  subido_at timestamptz not null default now(),
  primary key (espacio_id, tabla, id)
);

-- ---------- PERMISOS ----------
-- Preguntan por la cuenta que entró. Dan null si no tiene equipo o si está en pausa, y null no iguala a nada.
create function privado.mi_espacio() returns uuid language sql stable security definer set search_path = '' as $$
  select m.espacio_id from public.miembros m join public.espacios e on e.id = m.espacio_id
  where m.usuario_id = (select auth.uid()) and e.activo $$;
create function privado.mi_espacio_de_coach() returns uuid language sql stable security definer set search_path = '' as $$
  select m.espacio_id from public.miembros m join public.espacios e on e.id = m.espacio_id
  where m.usuario_id = (select auth.uid()) and e.activo and m.rol = 'coach' $$;
create function privado.es_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where usuario_id = (select auth.uid())) $$;
create function privado.esta_activo(e uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.espacios where id = e and activo) $$;

-- La hora de subida la pone el servidor: la de una tableta puede estar mal.
create function privado.al_subir() returns trigger language plpgsql set search_path = '' as $$
begin
  if octet_length(to_jsonb(new)::text) > 500000 then
    raise exception 'El registro es demasiado grande' using errcode = 'check_violation';
  end if;
  new.subido_at := clock_timestamp();
  return new;
end $$;

-- Supabase puede dar permisos solo por crear una tabla. Se quitan todos y se da cada uno a propósito.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema privado from public, anon, authenticated;
grant usage on schema privado to authenticated, service_role;
grant execute on function privado.mi_espacio(), privado.mi_espacio_de_coach(), privado.es_admin(), privado.esta_activo(uuid) to authenticated;
grant all on all tables in schema public to service_role;

do $$ declare t text; begin
  foreach t in array array['espacios','miembros','admins','directorio','directorio_contactos','consejos','solicitudes','robots_compartidos',
    'equipos','contactos','eventos','evento_equipos','fichas','puntajes','partidos','observaciones','medios','valoraciones','borrados'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  -- Scouting: cada quien en su equipo. Borrar, solo el coach.
  foreach t in array array['equipos','contactos','eventos','evento_equipos','fichas','puntajes','partidos','observaciones','medios'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy ver on public.%I for select to authenticated using (espacio_id = (select privado.mi_espacio()))', t);
    execute format('create policy crear on public.%I for insert to authenticated with check (espacio_id = (select privado.mi_espacio()))', t);
    execute format('create policy editar on public.%I for update to authenticated using (espacio_id = (select privado.mi_espacio())) with check (espacio_id = (select privado.mi_espacio()))', t);
    execute format('create policy borrar on public.%I for delete to authenticated using (espacio_id = (select privado.mi_espacio_de_coach()))', t);
  end loop;
  foreach t in array array['equipos','contactos','eventos','evento_equipos','fichas','puntajes','partidos','observaciones','medios','valoraciones','borrados'] loop
    execute format('create trigger al_subir before insert or update on public.%I for each row execute function privado.al_subir()', t);
    execute format('create index on public.%I (espacio_id, subido_at)', t);
  end loop;
end $$;

grant select, insert, update, delete on public.valoraciones to authenticated;
create policy coach on public.valoraciones for all to authenticated
  using (espacio_id = (select privado.mi_espacio_de_coach())) with check (espacio_id = (select privado.mi_espacio_de_coach()));

grant select, insert, update, delete on public.borrados to authenticated;
create policy ver on public.borrados for select to authenticated using (espacio_id = (select privado.mi_espacio()));
create policy crear on public.borrados for insert to authenticated with check (espacio_id = (select privado.mi_espacio_de_coach()));
create policy editar on public.borrados for update to authenticated
  using (espacio_id = (select privado.mi_espacio_de_coach())) with check (espacio_id = (select privado.mi_espacio_de_coach()));
create policy borrar on public.borrados for delete to authenticated using (espacio_id = (select privado.mi_espacio_de_coach()));

-- Cuentas. Las altas de personas las hace una Edge Function; desde la app solo se leen.
grant select on public.espacios, public.miembros, public.admins to authenticated;
grant insert (id, numero, nombre, activo), update (nombre, activo) on public.espacios to authenticated;
create policy ver on public.espacios for select to authenticated using (id = (select privado.mi_espacio()) or (select privado.es_admin()));
create policy admin_crea on public.espacios for insert to authenticated with check ((select privado.es_admin()));
create policy admin_edita on public.espacios for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy ver on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid()) or espacio_id = (select privado.mi_espacio_de_coach()));
create policy ver on public.admins for select to authenticated using (usuario_id = (select auth.uid()));

-- Directorio.
grant select on public.directorio, public.directorio_contactos, public.consejos to anon;
grant select, insert, update, delete on public.directorio, public.directorio_contactos, public.consejos to authenticated;
grant select, update, delete on public.solicitudes to authenticated;
create policy publico on public.directorio for select to anon, authenticated using (publicado);
create policy publico on public.directorio_contactos for select to anon, authenticated
  using (publico and exists (select 1 from public.directorio d where d.id = directorio_id and d.publicado));
create policy publico on public.consejos for select to anon, authenticated
  using (aprobado and exists (select 1 from public.directorio d where d.id = directorio_id and d.publicado));
do $$ declare t text; begin
  foreach t in array array['directorio','directorio_contactos','consejos','solicitudes'] loop
    execute format('create policy admin on public.%I for all to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()))', t);
  end loop;
end $$;

-- Robot compartido: lo ven los equipos con cuenta activa; lo cambia solo el coach de ese equipo.
grant select, insert, update, delete on public.robots_compartidos to authenticated;
create policy ver on public.robots_compartidos for select to authenticated
  using (espacio_id = (select privado.mi_espacio())
    or (compartido and (select privado.mi_espacio()) is not null and privado.esta_activo(espacio_id)));
create policy coach on public.robots_compartidos for all to authenticated
  using (espacio_id = (select privado.mi_espacio_de_coach())) with check (espacio_id = (select privado.mi_espacio_de_coach()));

-- ---------- ARCHIVOS ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('logos', 'logos', true, 524288, array['image/png','image/jpeg','image/webp']),
  ('scouting', 'scouting', false, 1048576, array['image/png','image/jpeg','image/webp']);

-- Fotos: carpeta de su equipo, <espacio_id>/<id>. Para abrirlas se piden enlaces firmados y cortos.
create policy scouting_ver on storage.objects for select to authenticated
  using (bucket_id = 'scouting' and (storage.foldername(name))[1] = (select privado.mi_espacio())::text);
create policy scouting_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'scouting' and (storage.foldername(name))[1] = (select privado.mi_espacio())::text);
create policy scouting_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'scouting' and (storage.foldername(name))[1] = (select privado.mi_espacio_de_coach())::text);

-- Logos: el bucket es público y cualquiera con la dirección los abre, así que solo entran los de equipos ya publicados.
create policy logos_ver on storage.objects for select to authenticated using (bucket_id = 'logos' and (select privado.es_admin()));
create policy logos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (select privado.es_admin())
    and exists (select 1 from public.directorio d where d.publicado and d.id::text = (storage.foldername(name))[1]));
create policy logos_borrar on storage.objects for delete to authenticated using (bucket_id = 'logos' and (select privado.es_admin()));
