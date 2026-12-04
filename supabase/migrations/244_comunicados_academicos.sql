-- 244 · Comunicados académicos (staging primero).
-- Publicación por Dirección/Admin/Super Admin, distribución por cohorte o general,
-- bandeja para estudiantes y registro de lectura. No se habilita acceso directo
-- a las tablas: toda operación pasa por RPCs SECURITY DEFINER con auth.uid().

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 3 and 10000),
  cohort_id uuid null references public.cohorts(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists announcements_created_at_idx
  on public.announcements (created_at desc);
create index if not exists announcements_cohort_created_idx
  on public.announcements (cohort_id, created_at desc);

create table if not exists public.announcement_reads (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, profile_id)
);

alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;
revoke all on public.announcements from anon, authenticated;
revoke all on public.announcement_reads from anon, authenticated;

-- El tipo se agrega al catálogo que valida notifications.type.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'examen_habilitado','nota_publicada','consentimiento_pendiente','feedback_disponible','profesor_pendiente',
  'material_nuevo','modulo_cambiado','hora_clase','hora_refrigerio','notas_registradas','recordatorio_pago',
  'recordatorio_notas','duda_nueva','duda_respondida','tarea_nueva','tarea_calificada','material_aprobado',
  'material_rechazado','examen_por_corregir','tarea_entregada','material_por_aprobar','unidad_desbloqueada',
  'unidad_abierta','recordatorio_entrega','resumen_semanal','clase_movida','comunicado'
]::text[]));

create or replace function public.listar_comunicados()
returns table (
  id uuid,
  title text,
  body text,
  cohort_id uuid,
  created_at timestamptz,
  author_name text,
  read_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_cohort_id uuid;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  select p.role::text into v_role from profiles p where p.id = auth.uid();
  if v_role is null then raise exception 'Perfil no encontrado'; end if;

  if v_role in ('direccion_academica', 'super_admin', 'admin') then
    return query
      select a.id, a.title, a.body, a.cohort_id, a.created_at,
             coalesce(p.full_name, 'Equipo académico'),
             null::timestamptz
        from announcements a
        left join profiles p on p.id = a.created_by
       order by a.created_at desc
       limit 200;
    return;
  end if;

  if v_role <> 'estudiante' then
    raise exception 'No tienes permiso para consultar comunicados';
  end if;

  select s.cohort_id into v_cohort_id from students s where s.id = auth.uid();
  if v_cohort_id is null then
    return;
  end if;

  return query
    select a.id, a.title, a.body, a.cohort_id, a.created_at,
           coalesce(p.full_name, 'Equipo académico'), r.read_at
      from announcements a
      left join profiles p on p.id = a.created_by
      left join announcement_reads r
        on r.announcement_id = a.id and r.profile_id = auth.uid()
     where a.cohort_id is null or a.cohort_id = v_cohort_id
     order by a.created_at desc
     limit 100;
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
  v_role text;
  v_id uuid;
  v_title text := trim(coalesce(p_title, ''));
  v_body text := trim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select p.role::text into v_role from profiles p where p.id = auth.uid();
  if v_role is null or v_role not in ('direccion_academica', 'super_admin', 'admin') then
    raise exception 'No tienes permiso para publicar comunicados';
  end if;
  if char_length(v_title) not between 3 and 120 then
    raise exception 'El título debe tener entre 3 y 120 caracteres';
  end if;
  if char_length(v_body) not between 3 and 10000 then
    raise exception 'El comunicado debe tener entre 3 y 10000 caracteres';
  end if;
  if p_cohort_id is not null and not exists (
    select 1 from cohorts c where c.id = p_cohort_id and c.status = 'activa'
  ) then
    raise exception 'La cohorte seleccionada no está activa';
  end if;

  insert into announcements (title, body, cohort_id, created_by)
  values (v_title, v_body, p_cohort_id, auth.uid())
  returning id into v_id;

  insert into notifications (profile_id, type, title, body, payload, channel)
  select s.id, 'comunicado', v_title, left(v_body, 500),
         jsonb_build_object('announcement_id', v_id), 'push'
    from students s
    join cohorts c on c.id = s.cohort_id
   where c.status = 'activa'
     and (p_cohort_id is null or s.cohort_id = p_cohort_id);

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
  v_role text;
  v_cohort_id uuid;
  v_target uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select p.role::text into v_role from profiles p where p.id = auth.uid();
  if v_role <> 'estudiante' then raise exception 'Solo estudiantes registran lectura'; end if;
  select s.cohort_id into v_cohort_id from students s where s.id = auth.uid();
  select a.cohort_id into v_target from announcements a where a.id = p_announcement_id;
  if not found then raise exception 'Comunicado no encontrado'; end if;
  if v_target is not null and v_target is distinct from v_cohort_id then
    raise exception 'No tienes acceso a este comunicado';
  end if;
  insert into announcement_reads (announcement_id, profile_id)
  values (p_announcement_id, auth.uid())
  on conflict (announcement_id, profile_id) do nothing;
end;
$$;

revoke all on function public.listar_comunicados() from public, anon;
revoke all on function public.publicar_comunicado(text, text, uuid) from public, anon;
revoke all on function public.marcar_comunicado_leido(uuid) from public, anon;
grant execute on function public.listar_comunicados() to authenticated;
grant execute on function public.publicar_comunicado(text, text, uuid) to authenticated;
grant execute on function public.marcar_comunicado_leido(uuid) to authenticated;
