-- =============================================================================
-- ZR APP · MIGRACIÓN 249 · Refrigerio para personal/profesores y reportes ZR Coffee
-- =============================================================================
-- 1. Crea `public.staff_snack_claims` con restricción UNIQUE (profile_id, claim_date)
--    para garantizar 1 solo refrigerio diario por persona (incluso en cuentas
--    multi-rol) sin depender de `attendance_events` ni QR de asistencia.
-- 2. Crea el helper `public.es_perfil_personal_academia(uuid)` para identificar
--    por persona (profile_id) a los miembros activos del equipo de la academia
--    (admin, direccion_academica, super_admin, vendedor, zr_coffee), excluyendo
--    estudiantes y profesores puros.
-- 3. Crea RPCs para la nueva pantalla `/zr-coffee/refrigerios`:
--    - `detalle_refrigerios_programas_hoy()`: filtrado por programa + módulo
--      cursando hoy, con el profesor primero y luego todos los estudiantes.
--    - `detalle_refrigerios_personal_hoy()`: lista única por persona del equipo
--      de la academia mostrando quién escaneó y quién falta por escanear hoy.
-- =============================================================================

create table if not exists public.staff_snack_claims (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  claim_date date not null,
  claim_kind text not null check (claim_kind in ('profesor', 'personal')),
  cohort_id uuid references public.cohorts(id) on delete set null,
  role_at_claim public.user_role not null,
  claimed_at timestamptz not null default now(),
  constraint staff_snack_claims_profile_date_unique unique (profile_id, claim_date)
);

create index if not exists idx_staff_snack_claims_date_kind
  on public.staff_snack_claims (claim_date, claim_kind);

create index if not exists idx_staff_snack_claims_profile
  on public.staff_snack_claims (profile_id);

alter table public.staff_snack_claims enable row level security;

create policy "usuario: leer sus propios refrigerios de personal"
  on public.staff_snack_claims
  for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "zr_coffee y staff: leer refrigerios de personal"
  on public.staff_snack_claims
  for select to authenticated
  using (
    (select public.auth_role()) = any (
      array[
        'zr_coffee'::public.user_role,
        'admin'::public.user_role,
        'direccion_academica'::public.user_role,
        'super_admin'::public.user_role
      ]
    )
  );

-- Identifica si un perfil activo pertenece al equipo de la academia
-- (todos los perfiles de personal que no son únicamente estudiante o profesor).
create or replace function public.es_perfil_personal_academia(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_profile_id
      and p.status = 'activo'
      and (
        p.role = any (array[
          'admin'::public.user_role,
          'direccion_academica'::public.user_role,
          'super_admin'::public.user_role,
          'vendedor'::public.user_role,
          'zr_coffee'::public.user_role
        ])
        or exists (
          select 1
          from public.profile_roles pr
          where pr.profile_id = p.id
            and pr.role = any (array[
              'admin'::public.user_role,
              'direccion_academica'::public.user_role,
              'super_admin'::public.user_role,
              'vendedor'::public.user_role,
              'zr_coffee'::public.user_role
            ])
        )
      )
  );
$$;

-- Determina si un profesor tiene al menos una clase asignada en la fecha dada
-- (zona horaria America/Caracas), devolviendo la cohorte y turno principales.
create or replace function public.profesor_clase_hoy(
  p_teacher_id uuid,
  p_fecha date default (now() at time zone 'America/Caracas')::date
)
returns table (
  session_id uuid,
  cohort_id uuid,
  turno text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    cs.id as session_id,
    cs.cohort_id,
    coalesce(c.turno, 'mañana') as turno
  from public.class_sessions cs
  join public.cohorts c on c.id = cs.cohort_id
  where cs.session_date = p_fecha
    and (
      cs.teacher_id = p_teacher_id
      or exists (
        select 1
        from public.teacher_module_assignments tma
        where tma.teacher_id = p_teacher_id
          and tma.module_id = cs.module_id
          and (tma.cohort_id = cs.cohort_id or tma.cohort_id is null)
      )
      or (
        c.teacher_id = p_teacher_id
        and cs.teacher_id is null
      )
    )
  order by c.turno, cs.id
  limit 1;
$$;

-- Detalle de refrigerios por programa y módulo cursando hoy:
-- Profesor(es) asignados a la clase de hoy primero, luego todos los estudiantes.
create or replace function public.detalle_refrigerios_programas_hoy()
returns table (
  cohort_id uuid,
  cohorte text,
  programa text,
  modulo text,
  turno text,
  persona_id uuid,
  persona_nombre text,
  es_profesor boolean,
  asistio boolean,
  entrego_refrigerio boolean,
  claimed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if (select public.auth_role()) not in ('zr_coffee', 'admin', 'direccion_academica', 'super_admin') then
    raise exception 'Sin permiso.';
  end if;

  return query
  with sesiones_hoy as (
    select
      cs.id as session_id,
      cs.cohort_id,
      c.name as cohorte,
      coalesce(pr.name, c.name) as programa,
      coalesce(m.name, m_cur.name, 'Módulo actual') as modulo,
      coalesce(c.turno, 'mañana') as turno,
      cs.module_id,
      cs.teacher_id as session_teacher_id,
      c.teacher_id as cohort_teacher_id
    from public.class_sessions cs
    join public.cohorts c on c.id = cs.cohort_id
    left join public.programs pr on pr.id = c.program_id
    left join public.modules m on m.id = cs.module_id
    left join public.modules m_cur on m_cur.id = c.current_module_id
    where cs.session_date = v_hoy
  ),
  profesores_hoy as (
    select distinct
      sh.cohort_id,
      sh.cohorte,
      sh.programa,
      sh.modulo,
      sh.turno,
      p.id as persona_id,
      p.full_name as persona_nombre,
      true as es_profesor,
      true as asistio,
      (ssc.id is not null) as entrego_refrigerio,
      ssc.claimed_at
    from sesiones_hoy sh
    join public.profiles p on p.status = 'activo'
      and (
        p.id = sh.session_teacher_id
        or exists (
          select 1
          from public.teacher_module_assignments tma
          where tma.teacher_id = p.id
            and tma.module_id = sh.module_id
            and (tma.cohort_id = sh.cohort_id or tma.cohort_id is null)
        )
        or (sh.session_teacher_id is null and p.id = sh.cohort_teacher_id)
      )
    left join public.staff_snack_claims ssc
      on ssc.profile_id = p.id
      and ssc.claim_date = v_hoy
  ),
  estudiantes_hoy as (
    select
      sh.cohort_id,
      sh.cohorte,
      sh.programa,
      sh.modulo,
      sh.turno,
      p.id as persona_id,
      p.full_name as persona_nombre,
      false as es_profesor,
      (ae.id is not null) as asistio,
      (ae.snack_claimed_at is not null) as entrego_refrigerio,
      ae.snack_claimed_at as claimed_at
    from sesiones_hoy sh
    join public.students s on s.cohort_id = sh.cohort_id
    join public.profiles p on p.id = s.id and p.status = 'activo'
    left join public.attendance_events ae
      on ae.session_id = sh.session_id
      and ae.student_id = s.id
  )
  select * from (
    select * from profesores_hoy
    union all
    select * from estudiantes_hoy
  ) listado
  order by
    listado.turno asc,
    listado.programa asc,
    listado.cohorte asc,
    listado.es_profesor desc,
    listado.persona_nombre asc;
end;
$$;

-- Detalle de refrigerios del personal de la academia hoy (una fila por persona).
create or replace function public.detalle_refrigerios_personal_hoy()
returns table (
  profile_id uuid,
  full_name text,
  role public.user_role,
  entrego_refrigerio boolean,
  claimed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if (select public.auth_role()) not in ('zr_coffee', 'admin', 'direccion_academica', 'super_admin') then
    raise exception 'Sin permiso.';
  end if;

  return query
  select
    p.id as profile_id,
    p.full_name,
    p.role,
    (ssc.id is not null) as entrego_refrigerio,
    ssc.claimed_at
  from public.profiles p
  left join public.staff_snack_claims ssc
    on ssc.profile_id = p.id
    and ssc.claim_date = v_hoy
  where public.es_perfil_personal_academia(p.id)
  order by (ssc.id is not null) desc, p.full_name asc;
end;
$$;
