-- Prueba los permisos en el proyecto real. Se pega completa en el SQL Editor de Supabase.
-- Usa datos inventados y SIEMPRE termina en error a propósito: así Postgres deshace todo y no queda nada.
-- El resultado bueno es: "SACBE: N pruebas, 0 fallas".
do $prueba$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();   -- c está en pausa
  u uuid[] := array(select gen_random_uuid() from generate_series(1, 6));                  -- coachA, scoutA, coachB, coachC, admin, sin equipo
  i uuid[] := array(select gen_random_uuid() from generate_series(1, 9));                  -- los mismos ids en los tres equipos
  quienes jsonb := jsonb_build_array(
    jsonb_build_object('q', 'público'), jsonb_build_object('q', 'coach A', 'u', u[1], 'e', a, 'coach', true),
    jsonb_build_object('q', 'scout A', 'u', u[2], 'e', a, 'coach', false), jsonb_build_object('q', 'en pausa', 'u', u[4]),
    jsonb_build_object('q', 'administrador', 'u', u[5]), jsonb_build_object('q', 'sin equipo', 'u', u[6]));
  scouting text[] := array['equipos','contactos','eventos','evento_equipos','fichas','puntajes','partidos','observaciones','medios','valoraciones','borrados'];
  p jsonb; t text; e uuid; rol text; r text; esperado text; ajenas int; total int; fila jsonb; sol uuid; cta uuid; dir uuid; dir2 uuid;
  pruebas int := 0; fallas text[] := '{}';
begin
  -- ---------- Datos inventados ----------
  perform set_config('storage.allow_delete_query', 'true', true);
  insert into auth.users (id) select unnest(u);
  insert into public.espacios (id, numero, nombre, activo) values (a, 99991, 'A', true), (b, 99992, 'B', true), (c, 99993, 'C', false);
  insert into public.miembros values (u[1], a, 'coach', 'Coach'), (u[2], a, 'scout', 'Scout 1'), (u[3], b, 'coach', 'Coach'), (u[4], c, 'coach', 'Coach');
  insert into public.admins values (u[5]);
  insert into public.directorio (numero, nombre, publicado, autorizado_at) values (99991, 'Publicado', true, now()) returning id into dir;
  insert into public.directorio (numero, nombre) values (99994, 'Sin publicar') returning id into dir2;
  insert into public.directorio_contactos (directorio_id, tipo, valor, publico) values (dir, 'web', 'si', true), (dir, 'correo', 'no', false), (dir2, 'web', 'no', true);
  insert into public.consejos (directorio_id, tema, titulo, texto, aprobado) values (dir, 'otro', 'si', 'x', true), (dir, 'otro', 'no', 'x', false), (dir2, 'otro', 'no', 'x', true);
  insert into public.solicitudes (tipo, datos) values ('publicar', '{"numero":99990,"nombre":"Nuevo","acepta_mentoria":false,"contactos":[{"tipo":"correo","valor":"a@b.example","publico":false}]}') returning id into sol;
  insert into public.solicitudes (tipo, datos) values ('scouting', jsonb_build_object('numero', 99989, 'nombre', 'Cuenta nueva', 'usuario', u[6])) returning id into cta;
  foreach e in array array[a, b, c] loop
    insert into public.equipos (espacio_id, id, numero, nombre, autor, dispositivo, actualizado_at) values (e, i[1], 99995, 'Observado', 'Scout 1', 'd', now());
    insert into public.contactos (espacio_id, id, equipo_id, tipo, valor, actualizado_at) values (e, i[2], i[1], 'web', 'x', now());
    insert into public.eventos (espacio_id, id, nombre, temporada) values (e, i[3], 'Regional', '2026-2027');
    insert into public.evento_equipos (espacio_id, evento_id, equipo_id) values (e, i[3], i[1]);
    insert into public.fichas (espacio_id, id, evento_id, equipo_id, version_ficha, autor, dispositivo, actualizado_at) values (e, i[4], i[3], i[1], '2', 'Scout 1', 'd', now());
    insert into public.puntajes (espacio_id, id, equipo_id, evento_id, contexto, fuente, puntos_auto, autor, dispositivo, actualizado_at) values (e, i[5], i[1], i[3], 'practica_solo', 'lo_vimos', 4, 'Scout 1', 'd', now());
    insert into public.partidos (espacio_id, id, evento_id, tipo, numero, autor, dispositivo, actualizado_at) values (e, i[6], i[3], 'clasificacion', 1, 'Scout 1', 'd', now());
    insert into public.observaciones (espacio_id, id, partido_id, equipo_id, autor, dispositivo, actualizado_at) values (e, i[7], i[6], i[1], 'Scout 1', 'd', now());
    insert into public.medios (espacio_id, id, equipo_id, evento_id, partido_id, tipo, ruta, autor, dispositivo, creado_at) values (e, i[8], i[1], i[3], i[6], 'foto', e || '/' || i[8], 'Scout 1', 'd', now());
    insert into public.valoraciones (espacio_id, evento_id, equipo_id, notas, actualizado_at) values (e, i[3], i[1], 'SECRETO', now());
    insert into public.borrados (espacio_id, tabla, id, borrado_at) values (e, 'medios', i[9]::text, now());
    insert into public.robots_compartidos (espacio_id, numero, temporada, version_ficha, compartido) select id, numero, '2026-2027', '2', true from public.espacios where id = e;
    insert into storage.objects (bucket_id, name) values ('scouting', e || '/' || i[8]);
  end loop;

  -- ---------- La base ----------
  select count(*) into total from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;
  pruebas := pruebas + 1; if total > 0 then fallas := fallas || format('%s tablas sin protección', total); end if;
  select string_agg(relname, ',' order by relname) into r from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v','m')
    and has_table_privilege('anon', oid, 'select,insert,update,delete,truncate,references,trigger');
  pruebas := pruebas + 1; if r is distinct from 'consejos,directorio,directorio_contactos' then fallas := fallas || format('el público alcanza: %s', r); end if;
  select count(*) into total from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
    and (has_table_privilege('anon', oid, 'insert,update,delete,truncate') or has_table_privilege('authenticated', oid, 'truncate,references,trigger'));
  pruebas := pruebas + 1; if total > 0 then fallas := fallas || format('%s tablas con permisos de más', total); end if;
  select count(*) into total from storage.buckets where (id = 'scouting' and not public) or (id = 'logos' and public);
  pruebas := pruebas + 1; if total <> 2 then fallas := fallas || 'los espacios de archivos no están bien'::text; end if;

  for p in select * from jsonb_array_elements(quienes) loop
    rol := case when p ? 'u' then 'authenticated' else 'anon' end;
    e := (p->>'e')::uuid;
    perform set_config('request.jwt.claim.sub', coalesce(p->>'u', ''), true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', p->>'u', 'role', rol)::text, true);

    -- ---------- Scouting, tabla por tabla ----------
    foreach t in array scouting loop
      execute format('select to_jsonb(x) from public.%I x where espacio_id = $1', t) into fila using b;

      -- Ver
      begin
        execute format('set local role %I', rol);
        execute format('select count(*) filter (where espacio_id is distinct from $1), count(*) from public.%I', t) into ajenas, total using e;
        r := ajenas || ' ajenas de ' || total;
      exception when insufficient_privilege then r := 'sin permiso'; end;
      execute 'reset role';
      esperado := case when rol = 'anon' then 'sin permiso' when e is null or (t = 'valoraciones' and not (p->>'coach')::boolean) then '0 ajenas de 0' else '0 ajenas de 1' end;
      pruebas := pruebas + 1; if r is distinct from esperado then fallas := fallas || format('%s ve %s: %s', p->>'q', t, r); end if;

      -- Meter algo en otro equipo, exista o no
      foreach esperado in array array[b::text, gen_random_uuid()::text] loop
        begin
          execute format('set local role %I', rol);
          execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', t, t) using fila || jsonb_build_object('espacio_id', esperado);
          r := 'entró';
        exception when insufficient_privilege then r := 'sin permiso'; when others then r := sqlstate; end;
        execute 'reset role';
        pruebas := pruebas + 1; if r <> 'sin permiso' then fallas := fallas || format('%s escribe en otro equipo, %s: %s', p->>'q', t, r); end if;
      end loop;

      -- Cambiar o borrar lo de otro equipo; borrar lo propio
      foreach r in array array['update public.%I set espacio_id = espacio_id where espacio_id = $1', 'delete from public.%I where espacio_id = $1'] loop
        begin
          execute format('set local role %I', rol);
          execute format(r, t) using b;
          get diagnostics total = row_count;
          raise exception 'deshacer' using errcode = 'P0999';
        exception when insufficient_privilege then total := 0; when sqlstate 'P0999' then null; end;
        execute 'reset role';
        pruebas := pruebas + 1; if total <> 0 then fallas := fallas || format('%s cambia o borra lo de otro equipo: %s', p->>'q', t); end if;
      end loop;
      if e is not null then
        begin
          execute format('set local role %I', rol);
          execute format('delete from public.%I', t);
          get diagnostics total = row_count;
          raise exception 'deshacer' using errcode = 'P0999';
        exception when sqlstate 'P0999' then null; end;
        execute 'reset role';
        pruebas := pruebas + 1; if total <> (p->>'coach')::boolean::int then fallas := fallas || format('%s borra %s renglones de %s', p->>'q', total, t); end if;
        begin
          execute format('set local role %I', rol);
          execute format('update public.%I set espacio_id = espacio_id', t);
          get diagnostics total = row_count;
          raise exception 'deshacer' using errcode = 'P0999';
        exception when sqlstate 'P0999' then null; end;
        execute 'reset role';
        pruebas := pruebas + 1;
        if total <> ((p->>'coach')::boolean or t not in ('valoraciones', 'borrados'))::int then fallas := fallas || format('%s corrige %s renglones de %s', p->>'q', total, t); end if;
      end if;
    end loop;

    -- ---------- Directorio, robot compartido, cuentas y archivos ----------
    begin
      execute format('set local role %I', rol);
      select format('%s %s %s', (select count(*) from public.directorio where numero in (99991, 99994)),
        (select count(*) from public.directorio_contactos where directorio_id in (dir, dir2)), (select count(*) from public.consejos where directorio_id in (dir, dir2))) into r;
    exception when others then r := sqlstate; end;
    execute 'reset role';
    pruebas := pruebas + 1; if r <> (case when p->>'q' = 'administrador' then '2 3 3' else '1 1 1' end) then fallas := fallas || format('%s en el directorio: %s', p->>'q', r); end if;

    begin
      execute format('set local role %I', rol);
      select count(*)::text into r from public.robots_compartidos where numero between 99991 and 99993;
    exception when insufficient_privilege then r := 'sin permiso'; end;
    execute 'reset role';
    pruebas := pruebas + 1; if r <> (case when rol = 'anon' then 'sin permiso' when e is null then '0' else '2' end) then fallas := fallas || format('%s ve %s robots compartidos', p->>'q', r); end if;

    begin
      execute format('set local role %I', rol);
      select count(*)::text into r from storage.objects where bucket_id = 'scouting' and split_part(name, '/', 1) in (a::text, b::text, c::text);
    exception when insufficient_privilege then r := '0'; end;
    execute 'reset role';
    pruebas := pruebas + 1; if r <> (e is not null)::int::text then fallas := fallas || format('%s ve %s fotos', p->>'q', r); end if;

    foreach t in array array[
      format('insert into storage.objects (bucket_id, name) values (''scouting'', %L)', b || '/x'),
      format('insert into storage.objects (bucket_id, name) values (''logos'', %L)', dir2 || '/x.png'),
      format('insert into public.admins values (%L)', u[6]),
      format('insert into public.miembros values (%L, %L, ''coach'', ''Coach 2'')', u[6], b),
      'update public.miembros set rol = ''coach''',
      'delete from public.espacios',
      'insert into public.solicitudes (tipo, datos) values (''publicar'', ''{}'')',
      'select public.recibir_solicitud(''publicar'', ''{}'', null, ''x'')',
      'select * from privado.envios'] loop
      begin
        execute format('set local role %I', rol);
        execute t;
        raise exception 'deshacer' using errcode = 'P0999';
      exception when insufficient_privilege then r := 'sin permiso'; when sqlstate 'P0999' then r := 'pudo'; when others then r := sqlstate; end;
      execute 'reset role';
      pruebas := pruebas + 1; if r <> 'sin permiso' then fallas := fallas || format('%s: %s (%s)', p->>'q', left(t, 60), r); end if;
    end loop;

    -- Aprobar es solo del administrador.
    begin
      execute format('set local role %I', rol);
      perform public.aprobar_solicitud(sol);
      select count(*)::text into r from public.directorio_contactos where directorio_id = (select id from public.directorio where numero = 99990 and publicado);
      raise exception 'deshacer' using errcode = 'P0999';
    exception when insufficient_privilege then r := 'sin permiso'; when sqlstate 'P0999' then null; when others then r := sqlstate; end;
    execute 'reset role';
    pruebas := pruebas + 1; if r <> (case when p->>'q' = 'administrador' then '1' else 'sin permiso' end) then fallas := fallas || format('%s aprueba: %s', p->>'q', r); end if;

    -- Cuentas: cada quien sabe cómo va la suya; aprobarlas es solo del administrador.
    begin
      execute format('set local role %I', rol);
      r := public.mi_cuenta()->>'estado';
    exception when insufficient_privilege then r := 'sin permiso'; when others then r := sqlstate; end;
    execute 'reset role';
    esperado := case p->>'q' when 'público' then 'sin permiso' when 'en pausa' then 'pausa' when 'administrador' then 'sin_equipo' when 'sin equipo' then 'pendiente' else 'lista' end;
    pruebas := pruebas + 1; if r is distinct from esperado then fallas := fallas || format('%s, su cuenta: %s', p->>'q', r); end if;
    foreach t in array array['select public.aprobar_solicitud($1)', 'select privado.alta_de_coach($1)'] loop
      begin
        execute format('set local role %I', rol);
        execute t using cta;
        execute 'reset role';
        select rol_ into r from (select m.rol rol_ from public.miembros m join public.espacios x on x.id = m.espacio_id where m.usuario_id = u[6] and x.numero = 99989 and x.activo) q;
        raise exception 'deshacer' using errcode = 'P0999';
      exception when insufficient_privilege then r := 'sin permiso'; when sqlstate 'P0999' then null; when others then r := sqlstate; end;
      execute 'reset role';
      pruebas := pruebas + 1; if r is distinct from (case when p->>'q' = 'administrador' then 'coach' else 'sin permiso' end) then fallas := fallas || format('%s da de alta una cuenta: %s', p->>'q', r); end if;
    end loop;
  end loop;

  -- La función que recibe solicitudes frena a quien manda muchas.
  begin
    set local role service_role;
    for total in 1..11 loop r := public.recibir_solicitud('baja', '{"numero":99990}', null, 'prueba'); end loop;
  exception when others then r := sqlstate; end;
  execute 'reset role';
  pruebas := pruebas + 1; if r <> 'espera' then fallas := fallas || format('recibir solicitudes: %s', r); end if;

  raise exception 'SACBE: % pruebas, % fallas %', pruebas, cardinality(fallas), array_to_string(fallas, ' | ');
end $prueba$;
