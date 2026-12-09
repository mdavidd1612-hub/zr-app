-- =============================================================================
-- Migración 246: Comunicados académicos / Avisos importantes (N.11)
-- =============================================================================
-- Cierra el flujo iniciado en feat/comunicados-v2.02 con las correcciones de
-- producción:
--   1. Renumerada a 246 (244 y 245 ya están aplicadas en staging y prod).
--   2. Cast explícito 'push'::public.notification_channel en notificaciones.
--   3. RLS explícita por rol + métricas de lectura (read_count / total_recipients),
--      acceso de lectura para profesores en sus cohortes y archivado lógico
--      en eliminar_comunicado (preserva auditoría).
-- =============================================================================

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  body text not null check (char_length(trim(body)) between 3 and 3000),
  cohort_id uuid references public.cohorts(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table if not exists public.announcement_reads (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, profile_id)
);

create index if not exists idx_announcements_created_at
  on public.announcements (created_at desc)
  where archived_at is null;

create index if not exists idx_announcements_cohort_id
  on public.announcements (cohort_id)
  where cohort_id is not null and archived_at is null;

create index if not exists idx_announcements_created_by
  on public.announcements (created_by);

create index if not exists idx_announcement_reads_profile_id
  on public.announcement_reads (profile_id);

alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;

create policy "staff: leer comunicados" on public.announcements
  for select to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role]));

create policy "staff: publicar comunicados" on public.announcements
  for insert to authenticated
  with check (
    (select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role])
    and created_by = (select auth.uid())
  );

create policy "direccion: actualizar comunicados" on public.announcements
  for update to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]))
  with check ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]));

create policy "profesor: leer comunicados de sus cohortes" on public.announcements
  for select to authenticated
  using (
    archived_at is null
    and (select public.auth_role()) = 'profesor'::public.user_role
    and (
      cohort_id is null
      or exists (
        select 1
        from public.teacher_module_assignments tma
        where tma.teacher_id = (select auth.uid())
          and tma.cohort_id = announcements.cohort_id
      )
      or exists (
        select 1
        from public.cohorts c
        where c.id = announcements.cohort_id
          and c.teacher_id = (select auth.uid())
      )
    )
  );

create policy "estudiante: leer comunicados de su cohorte" on public.announcements
  for select to authenticated
  using (
    archived_at is null
    and (select public.auth_role()) = 'estudiante'::public.user_role
    and (
      cohort_id is null
      or cohort_id = public.mi_cohorte_estudiante()
    )
  );

create policy "usuario: leer sus lecturas de comunicados" on public.announcement_reads
  for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "usuario: registrar su lectura de comunicado" on public.announcement_reads
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

create policy "staff: ver lecturas de comunicados" on public.announcement_reads
  for select to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role]));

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
        where ar.announcement_id = a.id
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

create or replace function public.publicar_comunicado(
  p_title text,
  p_body text,
  p_cohort_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_title text := trim(coalesce(p_title, ''));
  v_body text := trim(coalesce(p_body, ''));
  v_id uuid;
  v_resumen text;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid;

  if v_role is null or not (v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role])) then
    raise exception 'Solo Dirección Académica o Administración pueden publicar comunicados.';
  end if;

  if char_length(v_title) < 3 or char_length(v_title) > 160 then
    raise exception 'El título debe tener entre 3 y 160 caracteres.';
  end if;

  if char_length(v_body) < 3 or char_length(v_body) > 3000 then
    raise exception 'El mensaje debe tener entre 3 y 3000 caracteres.';
  end if;

  if p_cohort_id is not null then
    if not exists (select 1 from public.cohorts c where c.id = p_cohort_id and c.status = 'activa') then
      raise exception 'La cohorte seleccionada no existe o no está activa.';
    end if;
  end if;

  insert into public.announcements (title, body, cohort_id, created_by)
  values (v_title, v_body, p_cohort_id, v_uid)
  returning id into v_id;

  v_resumen := case
    when char_length(v_body) > 140 then left(v_body, 137) || '…'
    else v_body
  end;

  insert into public.notifications (profile_id, type, title, body, payload, channel)
  select distinct
    dest.profile_id,
    'comunicado',
    v_title,
    v_resumen,
    jsonb_build_object('announcement_id', v_id, 'cohort_id', p_cohort_id),
    'push'::public.notification_channel
  from (
    select s.id as profile_id
    from public.students s
    join public.profiles p on p.id = s.id and p.status = 'activo'
    join public.cohorts c on c.id = s.cohort_id and c.status = 'activa'
    where p_cohort_id is null or s.cohort_id = p_cohort_id

    union

    select tma.teacher_id as profile_id
    from public.teacher_module_assignments tma
    join public.profiles p on p.id = tma.teacher_id and p.status = 'activo'
    join public.cohorts c on c.id = tma.cohort_id and c.status = 'activa'
    where p_cohort_id is null or tma.cohort_id = p_cohort_id

    union

    select c.teacher_id as profile_id
    from public.cohorts c
    join public.profiles p on p.id = c.teacher_id and p.status = 'activo'
    where c.status = 'activa'
      and c.teacher_id is not null
      and (p_cohort_id is null or c.id = p_cohort_id)
  ) dest
  where dest.profile_id is not null
    and dest.profile_id <> v_uid;

  return v_id;
end;
$$;

create or replace function public.marcar_comunicado_leido(p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_ann_cohort uuid;
  v_puede boolean := false;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid;

  select a.cohort_id into v_ann_cohort
  from public.announcements a
  where a.id = p_announcement_id and a.archived_at is null;

  if not found then
    raise exception 'Comunicado no encontrado.';
  end if;

  if v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role]) then
    v_puede := true;
  elsif v_ann_cohort is null then
    v_puede := v_role in ('estudiante'::public.user_role, 'profesor'::public.user_role);
  elsif v_role = 'estudiante'::public.user_role then
    v_puede := exists (
      select 1 from public.students s
      where s.id = v_uid and s.cohort_id = v_ann_cohort
    );
  elsif v_role = 'profesor'::public.user_role then
    v_puede := exists (
      select 1 from public.teacher_module_assignments tma
      where tma.teacher_id = v_uid and tma.cohort_id = v_ann_cohort
    ) or exists (
      select 1 from public.cohorts c
      where c.id = v_ann_cohort and c.teacher_id = v_uid
    );
  end if;

  if not v_puede then
    raise exception 'No tienes acceso a este comunicado.';
  end if;

  insert into public.announcement_reads (announcement_id, profile_id)
  values (p_announcement_id, v_uid)
  on conflict (announcement_id, profile_id) do nothing;
end;
$$;

create or replace function public.eliminar_comunicado(p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid;

  if v_role is null or not (v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role])) then
    raise exception 'Solo Dirección Académica o super_admin pueden eliminar comunicados.';
  end if;

  update public.announcements
  set archived_at = now()
  where id = p_announcement_id
    and archived_at is null;
end;
$$;

revoke all on function public.listar_comunicados() from public, anon;
grant execute on function public.listar_comunicados() to authenticated;

revoke all on function public.publicar_comunicado(text, text, uuid) from public, anon;
grant execute on function public.publicar_comunicado(text, text, uuid) to authenticated;

revoke all on function public.marcar_comunicado_leido(uuid) from public, anon;
grant execute on function public.marcar_comunicado_leido(uuid) to authenticated;

revoke all on function public.eliminar_comunicado(uuid) from public, anon;
grant execute on function public.eliminar_comunicado(uuid) to authenticated;
