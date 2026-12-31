-- Conecta el directorio: recibir solicitudes y aprobarlas en un solo paso.
-- Las dos funciones corren con los permisos de quien las llama; ninguna se salta las políticas.

-- El logo va aparte para que la lista de solicitudes no lo descargue.
alter table public.solicitudes add column logo text check (logo like 'data:image/png;base64,%' and length(logo) <= 300000);
alter table public.directorio add constraint logo_en_su_carpeta check (logo_ruta ~ ('^' || id || '/[0-9a-f-]{36}\.png$'));

-- Para frenar a quien mande muchas. Guarda una huella de la conexión, no la dirección, y se borra en un día.
create table privado.envios (
  huella text not null check (length(huella) between 1 and 100),
  creado_at timestamptz not null default now()
);
create index on privado.envios (creado_at);
alter table privado.envios enable row level security;
revoke all on privado.envios from public, anon, authenticated;
grant select, insert, delete on privado.envios to service_role;

-- La llama solo la Edge Function "solicitud", que ya revisó los datos.
create function public.recibir_solicitud(p_tipo text, p_datos jsonb, p_logo text, p_huella text) returns text
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(39538);   -- de una en una, para que la cuenta no falle
  delete from privado.envios where creado_at < now() - interval '1 day';
  if (select count(*) from privado.envios where huella = p_huella and creado_at > now() - interval '1 hour') >= 10
    or (select count(*) from privado.envios) >= 300
    or (select count(*) from public.solicitudes where estado = 'pendiente') >= 1000 then
    return 'espera';
  end if;
  insert into privado.envios (huella) values (p_huella);
  insert into public.solicitudes (tipo, datos, logo) values (p_tipo, p_datos, p_logo);
  return 'ok';
end $$;

-- Aprueba y aplica, todo o nada. p_equipo son los datos ya corregidos, cuando pidieron una corrección.
-- Regresa el id del equipo en el directorio, que es la carpeta de su logo.
create function public.aprobar_solicitud(p_id uuid, p_equipo jsonb default null) returns uuid
language plpgsql set search_path = '' as $$
declare s public.solicitudes; e jsonb; d uuid; n int;
begin
  if not privado.es_admin() then
    raise exception 'Solo un administrador puede aprobar' using errcode = 'insufficient_privilege';
  end if;
  select * into s from public.solicitudes where id = p_id and estado = 'pendiente' for update;
  if not found then raise exception 'Ya se había resuelto' using errcode = 'no_data_found'; end if;
  n := (s.datos->>'numero')::int;
  select id into d from public.directorio where numero = n for update;

  if s.tipo = 'publicar' then
    if d is not null then raise exception 'Ya está en el directorio' using errcode = 'unique_violation'; end if;
    e := s.datos;
    insert into public.directorio (numero, nombre, publicado, autorizado_at) values (n, e->>'nombre', true, s.creado_at) returning id into d;
  elsif d is null then
    raise exception 'No está en el directorio' using errcode = 'no_data_found';
  elsif s.tipo = 'corregir' then
    if (p_equipo->>'numero')::int is distinct from n then raise exception 'Falta la corrección' using errcode = 'invalid_parameter_value'; end if;
    e := p_equipo;
  elsif s.tipo = 'baja' then
    delete from public.directorio where id = d;   -- se van también sus contactos y consejos
    delete from public.solicitudes where id <> s.id and estado <> 'pendiente' and (datos->>'numero')::int = n;
  elsif s.tipo = 'consejo' then
    insert into public.consejos (directorio_id, tema, titulo, texto, aprobado)
      values (d, s.datos->>'tema', s.datos->>'titulo', s.datos->>'texto', true);
  else
    raise exception 'No se sabe cómo aprobar eso' using errcode = 'feature_not_supported';
  end if;

  if e is not null then
    update public.directorio set nombre = e->>'nombre', escuela = e->>'escuela', ciudad = e->>'ciudad', estado = e->>'estado', pais = e->>'pais',
      anio_rookie = (e->>'anio_rookie')::int, descripcion = e->>'descripcion', acepta_mentoria = (e->>'acepta_mentoria')::boolean, actualizado_at = now()
      where id = d;
    delete from public.directorio_contactos where directorio_id = d;
    insert into public.directorio_contactos (directorio_id, tipo, valor, publico)
      select d, c->>'tipo', c->>'valor', (c->>'publico')::boolean from jsonb_array_elements(e->'contactos') c;
  end if;
  update public.solicitudes set estado = 'aprobada', motivo = null where id = s.id;
  return d;
end $$;

revoke all on function public.recibir_solicitud(text, jsonb, text, text), public.aprobar_solicitud(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.recibir_solicitud(text, jsonb, text, text) to service_role;
grant execute on function public.aprobar_solicitud(uuid, jsonb) to authenticated;
