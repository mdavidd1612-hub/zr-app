-- =============================================================================
-- Migración 260 (antes 259; renumerada por choque con 259_reporte_bug_captura): Prototipo — Centro de Solicitudes Internas (v2.18, solo develop)
-- =============================================================================
-- Espacio formal para solicitudes entre coordinaciones/áreas y pedidos de
-- cambios o nuevas funciones de ZR App. Solo visible para personal (staff);
-- los estudiantes nunca tienen acceso.
-- =============================================================================

create table if not exists public.internal_requests (
  id uuid primary key default gen_random_uuid(),
  folio integer generated always as identity,
  tipo text not null check (tipo in ('coordinacion', 'mejora_app')),
  area_origen text not null check (char_length(trim(area_origen)) between 2 and 60),
  area_destino text not null check (char_length(trim(area_destino)) between 2 and 60),
  titulo text not null check (char_length(trim(titulo)) between 3 and 160),
  descripcion text not null check (char_length(trim(descripcion)) between 5 and 3000),
  prioridad text not null default 'media' check (prioridad in ('baja', 'media', 'alta', 'urgente')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_revision', 'aprobada', 'rechazada', 'hecha')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.internal_request_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.internal_requests(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_internal_requests_estado_created
  on public.internal_requests (estado, created_at desc);

create index if not exists idx_internal_requests_tipo
  on public.internal_requests (tipo);

create index if not exists idx_internal_requests_created_by
  on public.internal_requests (created_by);

create index if not exists idx_internal_request_comments_request_id
  on public.internal_request_comments (request_id, created_at asc);

create or replace function public.fn_touch_internal_requests_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_internal_requests_updated_at on public.internal_requests;
create trigger trg_internal_requests_updated_at
  before update on public.internal_requests
  for each row execute function public.fn_touch_internal_requests_updated_at();

alter table public.internal_requests enable row level security;
alter table public.internal_request_comments enable row level security;

-- Personal autorizado (todos los roles excepto estudiante)
create policy "staff: leer solicitudes internas" on public.internal_requests
  for select to authenticated
  using (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role,
      'profesor'::public.user_role,
      'vendedor'::public.user_role,
      'zr_coffee'::public.user_role
    ])
  );

create policy "staff: crear solicitudes internas" on public.internal_requests
  for insert to authenticated
  with check (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role,
      'profesor'::public.user_role,
      'vendedor'::public.user_role,
      'zr_coffee'::public.user_role
    ])
    and created_by = (select auth.uid())
  );

create policy "staff: actualizar solicitudes internas" on public.internal_requests
  for update to authenticated
  using (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role
    ])
    or created_by = (select auth.uid())
  )
  with check (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role
    ])
    or created_by = (select auth.uid())
  );

create policy "super_admin: eliminar solicitudes internas" on public.internal_requests
  for delete to authenticated
  using ((select public.auth_role()) = 'super_admin'::public.user_role);

create policy "staff: leer comentarios de solicitudes" on public.internal_request_comments
  for select to authenticated
  using (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role,
      'profesor'::public.user_role,
      'vendedor'::public.user_role,
      'zr_coffee'::public.user_role
    ])
  );

create policy "staff: comentar solicitudes internas" on public.internal_request_comments
  for insert to authenticated
  with check (
    (select public.auth_role()) = any (array[
      'super_admin'::public.user_role,
      'direccion_academica'::public.user_role,
      'admin'::public.user_role,
      'profesor'::public.user_role,
      'vendedor'::public.user_role,
      'zr_coffee'::public.user_role
    ])
    and author_id = (select auth.uid())
  );

-- Quien crea una solicitud puede corregir su texto o prioridad, pero solo
-- Dirección Académica, Administración o super_admin la aprueban, rechazan o
-- cierran. Sin esto, un profesor podía marcar su propia solicitud "aprobada".
create or replace function public.fn_guard_internal_requests()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (select public.auth_role()) = any (array[
       'super_admin'::public.user_role,
       'direccion_academica'::public.user_role,
       'admin'::public.user_role
     ]) then
    return new;
  end if;
  if new.estado is distinct from old.estado
     or new.resolved_by is distinct from old.resolved_by
     or new.resolved_at is distinct from old.resolved_at
     or new.created_by is distinct from old.created_by
     or new.tipo is distinct from old.tipo then
    raise exception 'Solo Dirección Académica o Administración pueden cambiar el estado de una solicitud.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_internal_requests on public.internal_requests;
create trigger trg_guard_internal_requests
  before update on public.internal_requests
  for each row execute function public.fn_guard_internal_requests();