-- ============================================================================
-- Old Boys (Old Grangonian Club) - Esquema PostgreSQL para Supabase
-- Ejecutar completo en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Tablas catálogo / dimensiones
create table if not exists public.superficies (
  id_superficie text primary key,
  superficie text not null
);

create table if not exists public.canchas (
  id_cancha text primary key,
  nombre text not null,
  id_superficie text references public.superficies(id_superficie)
);

create table if not exists public.categorias (
  id_categoria text primary key,
  nombre text not null
);

create table if not exists public.competencias (
  id_competencia text primary key,
  nombre text not null,
  id_cancha text references public.canchas(id_cancha),
  id_categoria text references public.categorias(id_categoria)
);

create table if not exists public.rivales (
  id_rival text primary key,
  nombre text not null,
  logo_url text
);

create table if not exists public.fases (
  id_fase text primary key,
  fase text not null
);

create table if not exists public.estados_partidos (
  id_estado text primary key,
  estado text not null
);

create table if not exists public.posiciones (
  id_posicion text primary key,
  posicion text not null
);

create table if not exists public.activos (
  id_activo text primary key,
  activo text not null
);

create table if not exists public.tipos_evento (
  id_tipo_evento text primary key,
  evento text not null
);

-- 2. Tablas principales
create table if not exists public.jugadores (
  id_jugador text primary key,
  nombre text not null,
  apellido text not null default '',
  nacimiento date,
  id_posicion text references public.posiciones(id_posicion),
  apodo text,
  id_activo text references public.activos(id_activo),
  generacion integer
);

create table if not exists public.partidos (
  id_partido text primary key,
  fecha date not null,
  id_competencia text references public.competencias(id_competencia),
  id_cancha text references public.canchas(id_cancha),
  id_categoria text references public.categorias(id_categoria),
  g_favor integer not null default 0,
  g_contra integer not null default 0,
  id_rival text references public.rivales(id_rival),
  id_fase text references public.fases(id_fase),
  id_estado text references public.estados_partidos(id_estado)
);

create table if not exists public.eventos (
  id_evento text primary key,
  id_partido text not null references public.partidos(id_partido) on delete cascade,
  id_jugador text not null references public.jugadores(id_jugador),
  id_tipo_evento text not null references public.tipos_evento(id_tipo_evento)
);

-- 3. Índices de rendimiento
create index if not exists idx_partidos_fecha on public.partidos (fecha desc);
create index if not exists idx_partidos_rival on public.partidos (id_rival);
create index if not exists idx_partidos_competencia on public.partidos (id_competencia);
create index if not exists idx_eventos_partido on public.eventos (id_partido);
create index if not exists idx_eventos_jugador on public.eventos (id_jugador);
create index if not exists idx_eventos_tipo on public.eventos (id_tipo_evento);

-- 4. Permisos explícitos y Row Level Security (RLS): lectura pública, escritura solo para admins autenticados
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'superficies', 'canchas', 'categorias', 'competencias',
    'rivales', 'fases', 'estados_partidos', 'posiciones',
    'activos', 'tipos_evento', 'jugadores', 'partidos', 'eventos'
  ] loop
    execute format('alter table public.%I enable row level security;', tbl);

    execute format('drop policy if exists "Lectura publica" on public.%I;', tbl);
    execute format('create policy "Lectura publica" on public.%I for select to anon, authenticated using (true);', tbl);

    execute format('drop policy if exists "Escritura admin insert" on public.%I;', tbl);
    execute format('create policy "Escritura admin insert" on public.%I for insert to authenticated with check (true);', tbl);

    execute format('drop policy if exists "Escritura admin update" on public.%I;', tbl);
    execute format('create policy "Escritura admin update" on public.%I for update to authenticated using (true) with check (true);', tbl);

    execute format('drop policy if exists "Escritura admin delete" on public.%I;', tbl);
    execute format('create policy "Escritura admin delete" on public.%I for delete to authenticated using (true);', tbl);
  end loop;
end $$;

-- 5. Bucket de Storage para escudos de equipos rivales
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'escudos',
  'escudos',
  true,
  2097152, -- 2 MB
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Escudos lectura publica" on storage.objects;
create policy "Escudos lectura publica"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'escudos');

drop policy if exists "Escudos subida admin" on storage.objects;
create policy "Escudos subida admin"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'escudos');

drop policy if exists "Escudos edicion admin" on storage.objects;
create policy "Escudos edicion admin"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'escudos')
  with check (bucket_id = 'escudos');

drop policy if exists "Escudos borrado admin" on storage.objects;
create policy "Escudos borrado admin"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'escudos');

-- 6. Funciones RPC transaccionales para crear y editar partidos con sus eventos
create or replace function public.next_prefixed_id(
  p_table text,
  p_column text,
  p_prefix text,
  p_pad integer
)
returns text
language plpgsql
security invoker
as $$
declare
  v_max bigint;
begin
  execute format(
    'select coalesce(max((substring(%I from ''(\d+)$''))::bigint), 0) from public.%I',
    p_column, p_table
  ) into v_max;

  return p_prefix || lpad((v_max + 1)::text, p_pad, '0');
end;
$$;

create or replace function public.register_match_transaction(
  p_fecha date,
  p_id_competencia text,
  p_id_cancha text,
  p_id_categoria text,
  p_id_rival text,
  p_id_fase text,
  p_g_favor integer,
  p_g_contra integer,
  p_id_estado text,
  p_citaciones text[] default '{}',
  p_goles text[] default '{}',
  p_rojas text[] default '{}',
  p_autogoles text[] default '{}'
)
returns text
language plpgsql
security invoker
as $$
declare
  v_match_id text;
  v_ev_max bigint;
  v_id_gol text;
  v_id_citacion text;
  v_id_roja text;
  v_id_autogol text;
  v_jid text;
begin
  v_match_id := public.next_prefixed_id('partidos', 'id_partido', 'PAR-', 4);

  insert into public.partidos (
    id_partido, fecha, id_competencia, id_cancha, id_categoria,
    g_favor, g_contra, id_rival, id_fase, id_estado
  ) values (
    v_match_id, p_fecha, p_id_competencia, p_id_cancha, p_id_categoria,
    coalesce(p_g_favor, 0), coalesce(p_g_contra, 0), p_id_rival, p_id_fase, p_id_estado
  );

  select id_tipo_evento into v_id_gol from public.tipos_evento where lower(trim(evento)) = 'gol' limit 1;
  select id_tipo_evento into v_id_citacion from public.tipos_evento where lower(evento) like '%citacion%' or lower(evento) like '%citación%' limit 1;
  select id_tipo_evento into v_id_roja from public.tipos_evento where lower(evento) like '%roja%' or lower(evento) like '%expulsión%' limit 1;
  select id_tipo_evento into v_id_autogol from public.tipos_evento where lower(evento) like '%autogol%' limit 1;

  select coalesce(max((substring(id_evento from '(\d+)$'))::bigint), 0) into v_ev_max from public.eventos;

  if v_id_citacion is not null and p_citaciones is not null then
    foreach v_jid in array p_citaciones loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), v_match_id, v_jid, v_id_citacion);
      end if;
    end loop;
  end if;

  if v_id_gol is not null and p_goles is not null then
    foreach v_jid in array p_goles loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), v_match_id, v_jid, v_id_gol);
      end if;
    end loop;
  end if;

  if v_id_roja is not null and p_rojas is not null then
    foreach v_jid in array p_rojas loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), v_match_id, v_jid, v_id_roja);
      end if;
    end loop;
  end if;

  if v_id_autogol is not null and p_autogoles is not null then
    foreach v_jid in array p_autogoles loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), v_match_id, v_jid, v_id_autogol);
      end if;
    end loop;
  end if;

  return v_match_id;
end;
$$;

create or replace function public.update_match_transaction(
  p_id_partido text,
  p_fecha date,
  p_id_competencia text,
  p_id_cancha text,
  p_id_categoria text,
  p_id_rival text,
  p_id_fase text,
  p_g_favor integer,
  p_g_contra integer,
  p_id_estado text,
  p_citaciones text[] default '{}',
  p_goles text[] default '{}',
  p_rojas text[] default '{}',
  p_autogoles text[] default '{}'
)
returns text
language plpgsql
security invoker
as $$
declare
  v_ev_max bigint;
  v_id_gol text;
  v_id_citacion text;
  v_id_roja text;
  v_id_autogol text;
  v_jid text;
begin
  update public.partidos
  set fecha = p_fecha,
      id_competencia = p_id_competencia,
      id_cancha = p_id_cancha,
      id_categoria = p_id_categoria,
      g_favor = coalesce(p_g_favor, 0),
      g_contra = coalesce(p_g_contra, 0),
      id_rival = p_id_rival,
      id_fase = p_id_fase,
      id_estado = p_id_estado
  where id_partido = p_id_partido;

  if not found then
    raise exception 'Partido no encontrado: %', p_id_partido;
  end if;

  delete from public.eventos where id_partido = p_id_partido;

  select id_tipo_evento into v_id_gol from public.tipos_evento where lower(trim(evento)) = 'gol' limit 1;
  select id_tipo_evento into v_id_citacion from public.tipos_evento where lower(evento) like '%citacion%' or lower(evento) like '%citación%' limit 1;
  select id_tipo_evento into v_id_roja from public.tipos_evento where lower(evento) like '%roja%' or lower(evento) like '%expulsión%' limit 1;
  select id_tipo_evento into v_id_autogol from public.tipos_evento where lower(evento) like '%autogol%' limit 1;

  select coalesce(max((substring(id_evento from '(\d+)$'))::bigint), 0) into v_ev_max from public.eventos;

  if v_id_citacion is not null and p_citaciones is not null then
    foreach v_jid in array p_citaciones loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), p_id_partido, v_jid, v_id_citacion);
      end if;
    end loop;
  end if;

  if v_id_gol is not null and p_goles is not null then
    foreach v_jid in array p_goles loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), p_id_partido, v_jid, v_id_gol);
      end if;
    end loop;
  end if;

  if v_id_roja is not null and p_rojas is not null then
    foreach v_jid in array p_rojas loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), p_id_partido, v_jid, v_id_roja);
      end if;
    end loop;
  end if;

  if v_id_autogol is not null and p_autogoles is not null then
    foreach v_jid in array p_autogoles loop
      if v_jid is not null and trim(v_jid) <> '' then
        v_ev_max := v_ev_max + 1;
        insert into public.eventos (id_evento, id_partido, id_jugador, id_tipo_evento)
        values ('EVE-' || lpad(v_ev_max::text, 9, '0'), p_id_partido, v_jid, v_id_autogol);
      end if;
    end loop;
  end if;

  return p_id_partido;
end;
$$;
