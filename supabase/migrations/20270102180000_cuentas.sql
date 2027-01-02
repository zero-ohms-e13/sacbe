-- Cuentas de Scouting: un adulto pide la de su equipo y un administrador la aprueba.
-- El registro abierto de Supabase sigue apagado: las cuentas las crea la Edge Function "solicitud".

-- Cómo va lo que pidió la cuenta que entró. Solo el estado: el motivo es para los administradores.
create function privado.mi_peticion() returns text language sql stable security definer set search_path = '' as $$
  select estado from public.solicitudes where tipo = 'scouting' and datos->>'usuario' = (select auth.uid())::text
  order by creado_at desc limit 1 $$;

-- Crea el equipo y a su coach con lo que dice la solicitud, y con nada más: un administrador no puede
-- meterse a un equipo que ya existe, porque no debe ver el scouting de nadie.
create function privado.alta_de_coach(p_solicitud uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.solicitudes; e uuid;
begin
  if not privado.es_admin() then
    raise exception 'Solo un administrador puede aprobar' using errcode = 'insufficient_privilege';
  end if;
  select * into s from public.solicitudes where id = p_solicitud and tipo = 'scouting' and estado = 'pendiente' for update;
  if not found then raise exception 'Ya se había resuelto' using errcode = 'no_data_found'; end if;
  insert into public.espacios (numero, nombre, activo) values ((s.datos->>'numero')::int, s.datos->>'nombre', true) returning id into e;
  insert into public.miembros (usuario_id, espacio_id, rol, alias) values ((s.datos->>'usuario')::uuid, e, 'coach', 'Coach');
  return e;
end $$;

-- De qué equipo es la cuenta que entró, o qué le falta.
create function public.mi_cuenta() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(
    (select case when e.activo then jsonb_build_object('estado', 'lista', 'numero', e.numero, 'nombre', e.nombre, 'rol', m.rol)
                 else jsonb_build_object('estado', 'pausa') end
      from public.miembros m left join public.espacios e on e.id = m.espacio_id where m.usuario_id = (select auth.uid())),
    jsonb_build_object('estado', case privado.mi_peticion() when 'pendiente' then 'pendiente' when 'rechazada' then 'rechazada' else 'sin_equipo' end)) $$;

-- Igual que antes, más las cuentas de scouting.
create or replace function public.aprobar_solicitud(p_id uuid, p_equipo jsonb default null) returns uuid
language plpgsql set search_path = '' as $$
declare s public.solicitudes; e jsonb; d uuid; n int;
begin
  if not privado.es_admin() then
    raise exception 'Solo un administrador puede aprobar' using errcode = 'insufficient_privilege';
  end if;
  select * into s from public.solicitudes where id = p_id and estado = 'pendiente' for update;
  if not found then raise exception 'Ya se había resuelto' using errcode = 'no_data_found'; end if;
  if s.tipo = 'scouting' then
    d := privado.alta_de_coach(s.id);
    update public.solicitudes set estado = 'aprobada', motivo = null where id = s.id;
    return d;
  end if;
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
    -- Las de scouting se quedan: salir del directorio no cierra la cuenta.
    delete from public.solicitudes where id <> s.id and estado <> 'pendiente' and tipo <> 'scouting' and (datos->>'numero')::int = n;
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

revoke all on function privado.mi_peticion(), privado.alta_de_coach(uuid), public.mi_cuenta() from public, anon, authenticated, service_role;
grant execute on function privado.mi_peticion(), privado.alta_de_coach(uuid), public.mi_cuenta() to authenticated;
