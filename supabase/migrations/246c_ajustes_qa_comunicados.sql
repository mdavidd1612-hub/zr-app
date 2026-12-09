-- =============================================================================
-- Migración 246c: Ajustes QA de seguridad/RLS en Comunicados académicos (246)
-- =============================================================================
-- Separada de los ajustes del prototipo de prácticas (247/248, retenido solo en
-- Staging) para promover Comunicados N.11 limpio a Producción (zr-prod):
--   1. announcement_reads: exigir en INSERT que el comunicado exista, no esté
--      archivado y sea visible por RLS para el usuario autenticado.
--   2. listar_comunicados(): acotar read_count exactamente al mismo universo de
--      estudiantes activos en cohorte activa destinataria que total_recipients.
-- =============================================================================

drop policy if exists "usuario: registrar su lectura de comunicado" on public.announcement_reads;

create policy "usuario: registrar su lectura de comunicado" on public.announcement_reads
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1
      from public.announcements a
      where a.id = announcement_reads.announcement_id
        and a.archived_at is null
    )
  );

create or replace function public.listar_comunicados()
returns table (
  id uuid,
  title text,
  body text,
  cohort_id uuid,
  cohort_name text,
  author_name text,
  created_at timestamptz,
  read_at timestamptz,
  read_count bigint,
  total_recipients bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_student_cohort uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid;

  if v_role is null then
    return;
  end if;

  if v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role]) then
    return query
    select
      a.id,
      a.title,
      a.body,
      a.cohort_id,
      c.name as cohort_name,
      coalesce(au.full_name, 'Dirección Académica') as author_name,
      a.created_at,
      ar_self.read_at,
      coalesce((
        select count(distinct ar.profile_id)
        from public.announcement_reads ar
        join public.students s on s.id = ar.profile_id
        join public.profiles sp on sp.id = s.id and sp.status = 'activo'
        join public.cohorts sc on sc.id = s.cohort_id and sc.status = 'activa'
        where ar.announcement_id = a.id
          and (a.cohort_id is null or s.cohort_id = a.cohort_id)
      ), 0)::bigint as read_count,
      coalesce((
        select count(distinct s.id)
        from public.students s
        join public.profiles sp on sp.id = s.id and sp.status = 'activo'
        join public.cohorts sc on sc.id = s.cohort_id and sc.status = 'activa'
        where a.cohort_id is null or s.cohort_id = a.cohort_id
      ), 0)::bigint as total_recipients
    from public.announcements a
    left join public.cohorts c on c.id = a.cohort_id
    left join public.profiles au on au.id = a.created_by
    left join public.announcement_reads ar_self
      on ar_self.announcement_id = a.id and ar_self.profile_id = v_uid
    where a.archived_at is null
    order by a.created_at desc
    limit 100;
    return;
  end if;

  if v_role = 'profesor'::public.user_role then
    return query
    select
      a.id,
      a.title,
      a.body,
      a.cohort_id,
      c.name as cohort_name,
      coalesce(au.full_name, 'Dirección Académica') as author_name,
      a.created_at,
      ar_self.read_at,
      0::bigint as read_count,
      0::bigint as total_recipients
    from public.announcements a
    left join public.cohorts c on c.id = a.cohort_id
    left join public.profiles au on au.id = a.created_by
    left join public.announcement_reads ar_self
      on ar_self.announcement_id = a.id and ar_self.profile_id = v_uid
    where a.archived_at is null
      and (
        a.cohort_id is null
        or exists (
          select 1 from public.teacher_module_assignments tma
          where tma.teacher_id = v_uid and tma.cohort_id = a.cohort_id
        )
        or exists (
          select 1 from public.cohorts ct
          where ct.id = a.cohort_id and ct.teacher_id = v_uid
        )
      )
    order by a.created_at desc
    limit 100;
    return;
  end if;

  if v_role = 'estudiante'::public.user_role then
    select s.cohort_id into v_student_cohort
    from public.students s
    where s.id = v_uid;

    return query
    select
      a.id,
      a.title,
      a.body,
      a.cohort_id,
      c.name as cohort_name,
      coalesce(au.full_name, 'Dirección Académica') as author_name,
      a.created_at,
      ar_self.read_at,
      0::bigint as read_count,
      0::bigint as total_recipients
    from public.announcements a
    left join public.cohorts c on c.id = a.cohort_id
    left join public.profiles au on au.id = a.created_by
    left join public.announcement_reads ar_self
      on ar_self.announcement_id = a.id and ar_self.profile_id = v_uid
    where a.archived_at is null
      and (
        a.cohort_id is null
        or (v_student_cohort is not null and a.cohort_id = v_student_cohort)
      )
    order by a.created_at desc
    limit 100;
    return;
  end if;
end;
$$;

revoke all on function public.listar_comunicados() from public, anon;
grant execute on function public.listar_comunicados() to authenticated;
