-- =============================================================================
-- Migración 248: Ajustes QA de seguridad/RLS en Comunicados (246) y Prácticas (247)
-- =============================================================================
-- Correcciones de auditoría Agente 2 sobre el bloque v2.04:
--   1. announcement_reads: exigir en INSERT que el comunicado exista, no esté
--      archivado y sea visible por RLS para el usuario autenticado.
--   2. listar_comunicados(): acotar read_count exactamente al mismo universo de
--      estudiantes activos en cohorte activa destinataria que total_recipients.
--   3. practice_cases (Regla §6.3 / §5.4): retirar SELECT directo de estudiante
--      sobre la tabla base para impedir lectura anticipada de reference_* y
--      correct_diagnosis antes de completar los 4 pasos; proveer RPC seguro
--      fn_listar_casos_estudiante sin columnas de respuesta.
--   4. practice_rubrics / practice_case_attempts / fn_enviar_intento_caso:
--      alinear soporte de cohort_id IS NULL para profesores asignados al módulo.
--   5. fn_registrar_evaluacion_practica: priorizar passing_threshold individual
--      de module_enrollments antes del fallback a system_config y validar que
--      la rúbrica pertenezca al módulo/cohorte evaluados.
-- =============================================================================

-- 1. Endurecer INSERT en announcement_reads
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

-- 2. Alinear read_count con total_recipients en listar_comunicados()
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

-- 3. Proteger respuestas de referencia en practice_cases frente a SELECT directo de estudiante
drop policy if exists "estudiante: leer practice_cases publicados de su cohorte" on public.practice_cases;

create or replace function public.fn_listar_casos_estudiante(p_module_id uuid default null)
returns table (
  id uuid,
  module_id uuid,
  cohort_id uuid,
  unit_id uuid,
  kind text,
  status text,
  practice_date date,
  title text,
  vehicle_context text,
  scenario text,
  symptoms jsonb,
  is_prototype boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_cohort uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role <> 'estudiante'::public.user_role then
    return;
  end if;

  v_cohort := public.mi_cohorte_estudiante();

  return query
  select
    pc.id,
    pc.module_id,
    pc.cohort_id,
    pc.unit_id,
    pc.kind,
    pc.status,
    pc.practice_date,
    pc.title,
    pc.vehicle_context,
    pc.scenario,
    pc.symptoms,
    pc.is_prototype,
    pc.created_at
  from public.practice_cases pc
  where pc.status = 'publicado'
    and (pc.cohort_id is null or pc.cohort_id = v_cohort)
    and pc.module_id in (select public.mis_modulos_cursados())
    and (p_module_id is null or pc.module_id = p_module_id)
  order by pc.practice_date desc, pc.created_at desc;
end;
$$;

revoke all on function public.fn_listar_casos_estudiante(uuid) from public, anon;
grant execute on function public.fn_listar_casos_estudiante(uuid) to authenticated;

-- 4. Alinear soporte de cohort_id IS NULL para profesores asignados al módulo
drop policy if exists "docente y staff: leer intentos de casos" on public.practice_case_attempts;

create policy "docente y staff: leer intentos de casos" on public.practice_case_attempts
  for select to authenticated
  using (
    (select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role, 'admin'::public.user_role])
    or (
      (select public.auth_role()) = 'profesor'::public.user_role
      and exists (
        select 1 from public.practice_cases pc
        where pc.id = practice_case_attempts.case_id
          and (
            pc.created_by = (select auth.uid())
            or (pc.cohort_id is not null and public.profesor_dicta(pc.cohort_id, pc.module_id))
            or (
              pc.cohort_id is null and exists (
                select 1 from public.teacher_module_assignments tma
                where tma.teacher_id = (select auth.uid()) and tma.module_id = pc.module_id
              )
            )
          )
      )
    )
  );

drop policy if exists "profesor: gestionar practice_rubrics de sus modulos" on public.practice_rubrics;

create policy "profesor: gestionar practice_rubrics de sus modulos" on public.practice_rubrics
  for all to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      created_by = (select auth.uid())
      or (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or (
        cohort_id is null and exists (
          select 1 from public.teacher_module_assignments tma
          where tma.teacher_id = (select auth.uid()) and tma.module_id = practice_rubrics.module_id
        )
      )
    )
  )
  with check (
    (select public.auth_role()) = 'profesor'::public.user_role
    and created_by = (select auth.uid())
    and (
      (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or (
        cohort_id is null and exists (
          select 1 from public.teacher_module_assignments tma
          where tma.teacher_id = (select auth.uid()) and tma.module_id = practice_rubrics.module_id
        )
      )
    )
  );

create or replace function public.fn_enviar_intento_caso(
  p_case_id uuid,
  p_hypothesis text,
  p_measurements text,
  p_reasoning text,
  p_confidence text,
  p_self_matched boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_caso public.practice_cases%rowtype;
  v_flag text;
  v_mensaje text;
  v_attempt_id uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;

  if p_confidence not in ('baja', 'media', 'alta') then
    raise exception 'El nivel de confianza debe ser baja, media o alta.';
  end if;

  if char_length(trim(coalesce(p_hypothesis, ''))) < 3
     or char_length(trim(coalesce(p_measurements, ''))) < 3
     or char_length(trim(coalesce(p_reasoning, ''))) < 3 then
    raise exception 'Completa los 4 pasos (hipótesis, qué medirías, razonamiento y confianza) antes de revelar la referencia.';
  end if;

  select * into v_caso from public.practice_cases where id = p_case_id;
  if not found then
    raise exception 'Caso no encontrado.';
  end if;

  if v_role = 'estudiante'::public.user_role then
    if v_caso.status <> 'publicado' then
      raise exception 'Este caso aún no está publicado.';
    end if;
    if (v_caso.cohort_id is not null and v_caso.cohort_id <> public.mi_cohorte_estudiante())
       or not (v_caso.module_id in (select public.mis_modulos_cursados())) then
      raise exception 'No tienes acceso a este caso.';
    end if;
  elsif v_role = 'profesor'::public.user_role then
    if v_caso.created_by <> v_uid
       and not (v_caso.cohort_id is not null and public.profesor_dicta(v_caso.cohort_id, v_caso.module_id))
       and not (
         v_caso.cohort_id is null and exists (
           select 1 from public.teacher_module_assignments tma
           where tma.teacher_id = v_uid and tma.module_id = v_caso.module_id
         )
       ) then
      raise exception 'No tienes acceso a este caso.';
    end if;
  elsif not (v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role])) then
    raise exception 'Rol sin permiso para ensayar casos.';
  end if;

  if p_self_matched is null then
    v_flag := 'pendiente';
    v_mensaje := 'Compara tu diagnóstico con la referencia y marca si coincidiste para calibrar tu criterio.';
  elsif p_self_matched = false and p_confidence = 'alta' then
    v_flag := 'sobreconfianza';
    v_mensaje := 'Estabas seguro y no era. Revisa qué medición faltó antes de concluir.';
  elsif p_self_matched = true then
    v_flag := 'calibrado_acierto';
    v_mensaje := 'Buen criterio diagnóstico: tu hipótesis y tus mediciones coinciden con la referencia.';
  else
    v_flag := 'calibrado_error';
    v_mensaje := 'Identificaste bien tu duda. Refuerza la secuencia de medición antes de la práctica.';
  end if;

  insert into public.practice_case_attempts (
    case_id, profile_id, hypothesis, measurements, reasoning,
    confidence, self_matched, calibration_flag, revealed_at, updated_at
  )
  values (
    p_case_id, v_uid, trim(p_hypothesis), trim(p_measurements), trim(p_reasoning),
    p_confidence, p_self_matched, v_flag, now(), now()
  )
  on conflict (case_id, profile_id) do update set
    hypothesis = excluded.hypothesis,
    measurements = excluded.measurements,
    reasoning = excluded.reasoning,
    confidence = excluded.confidence,
    self_matched = excluded.self_matched,
    calibration_flag = excluded.calibration_flag,
    updated_at = now()
  returning id into v_attempt_id;

  return jsonb_build_object(
    'attempt_id', v_attempt_id,
    'calibration_flag', v_flag,
    'calibration_message', v_mensaje,
    'reference_hypothesis', v_caso.reference_hypothesis,
    'reference_measurements', v_caso.reference_measurements,
    'reference_reasoning', v_caso.reference_reasoning,
    'correct_diagnosis', v_caso.correct_diagnosis
  );
end;
$$;

-- 5. Priorizar passing_threshold individual y validar pertenencia de rúbrica
create or replace function public.fn_registrar_evaluacion_practica(
  p_rubric_id uuid,
  p_cohort_id uuid,
  p_module_id uuid,
  p_student_id uuid,
  p_criteria_results jsonb,
  p_defense_level integer,
  p_defense_notes text default null,
  p_practice_case_id uuid default null,
  p_practice_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_rubric public.practice_rubrics%rowtype;
  v_mod_order integer;
  v_peso_check numeric;
  v_peso_def numeric;
  v_nota_dominada numeric;
  v_escala_max numeric;
  v_umbral_aprobar numeric;
  v_total_items integer := 0;
  v_passed_items integer := 0;
  v_crit_failed boolean := false;
  v_crit_labels jsonb := '[]'::jsonb;
  v_item jsonb;
  v_res jsonb;
  v_item_id text;
  v_item_label text;
  v_item_critical boolean;
  v_item_passed boolean;
  v_checklist_score numeric(5,2);
  v_defense_score numeric(5,2);
  v_final_score numeric(5,2);
  v_domain_status text;
  v_attempt integer;
  v_eval_id uuid;
  v_fecha date := coalesce(p_practice_date, (now() at time zone 'America/Caracas')::date);
  v_norm_results jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;

  -- Administración (admin) NUNCA califica ni edita notas (migr. 229)
  if v_role = 'admin'::public.user_role then
    raise exception 'Administración solo tiene acceso de lectura en evaluaciones y notas.';
  end if;

  if v_role = 'profesor'::public.user_role then
    if not public.profesor_dicta(p_cohort_id, p_module_id) then
      raise exception 'No tienes asignado este módulo en la cohorte seleccionada.';
    end if;
  elsif not (v_role = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role])) then
    raise exception 'No tienes permiso para registrar evaluaciones prácticas.';
  end if;

  if p_defense_level is null or p_defense_level < 1 or p_defense_level > 4 then
    raise exception 'El nivel de defensa técnica debe estar entre 1 y 4.';
  end if;

  if not exists (
    select 1 from public.students s
    where s.id = p_student_id and s.cohort_id = p_cohort_id
  ) then
    raise exception 'El estudiante no pertenece a la cohorte seleccionada.';
  end if;

  select * into v_rubric from public.practice_rubrics where id = p_rubric_id;
  if not found then
    raise exception 'Rúbrica no encontrada.';
  end if;

  if v_rubric.module_id <> p_module_id
     or (v_rubric.cohort_id is not null and v_rubric.cohort_id <> p_cohort_id) then
    raise exception 'La rúbrica seleccionada no corresponde al módulo o cohorte a evaluar.';
  end if;

  if jsonb_typeof(v_rubric.criteria) <> 'array' or jsonb_array_length(v_rubric.criteria) = 0 then
    raise exception 'La rúbrica debe tener al menos un ítem observable.';
  end if;

  if jsonb_typeof(coalesce(p_criteria_results, '[]'::jsonb)) <> 'array' then
    raise exception 'Los resultados del checklist deben enviarse como arreglo JSON.';
  end if;

  -- Leer todos los parámetros de negocio desde system_config (Regla §6.5)
  select coalesce((select (value)::text::numeric from public.system_config where key = 'practica.peso_checklist_pct'), 70)
    into v_peso_check;
  select coalesce((select (value)::text::numeric from public.system_config where key = 'practica.peso_defensa_pct'), 30)
    into v_peso_def;
  select coalesce((select (value)::text::numeric from public.system_config where key = 'practica.nota_dominada'), 16)
    into v_nota_dominada;
  select coalesce((select (value)::text::numeric from public.system_config where key = 'practica.escala_max'), 20)
    into v_escala_max;

  select me.passing_threshold into v_umbral_aprobar
  from public.module_enrollments me
  where me.student_id = p_student_id and me.module_id = p_module_id
  limit 1;

  if v_umbral_aprobar is null then
    select order_index into v_mod_order from public.modules where id = p_module_id;
    if coalesce(v_mod_order, 2) = 1 then
      select coalesce((select (value)::text::numeric from public.system_config where key = 'module.passing_threshold_first'), 10)
        into v_umbral_aprobar;
    else
      select coalesce((select (value)::text::numeric from public.system_config where key = 'module.passing_threshold_default'), 12)
        into v_umbral_aprobar;
    end if;
  end if;

  -- Evaluar cada ítem de la rúbrica (los puntos críticos no promedian — Regla 2)
  for v_item in select * from jsonb_array_elements(v_rubric.criteria) loop
    v_total_items := v_total_items + 1;
    v_item_id := coalesce(v_item->>'id', v_total_items::text);
    v_item_label := coalesce(v_item->>'label', 'Ítem ' || v_total_items::text);
    v_item_critical := coalesce((v_item->>'critical')::boolean, false);

    select elem into v_res
    from jsonb_array_elements(p_criteria_results) elem
    where elem->>'id' = v_item_id
    limit 1;

    v_item_passed := coalesce((v_res->>'passed')::boolean, false);

    if v_item_passed then
      v_passed_items := v_passed_items + 1;
    elsif v_item_critical then
      v_crit_failed := true;
      v_crit_labels := v_crit_labels || jsonb_build_array(v_item_label);
    end if;

    v_norm_results := v_norm_results || jsonb_build_array(
      jsonb_build_object(
        'id', v_item_id,
        'label', v_item_label,
        'critical', v_item_critical,
        'passed', v_item_passed
      )
    );
  end loop;

  v_checklist_score := round(((v_passed_items::numeric / greatest(v_total_items, 1)::numeric) * v_escala_max)::numeric, 2);
  v_defense_score := round(((p_defense_level::numeric / 4.0) * v_escala_max)::numeric, 2);
  v_final_score := round(((v_checklist_score * (v_peso_check / 100.0)) + (v_defense_score * (v_peso_def / 100.0)))::numeric, 2);

  if v_crit_failed then
    v_domain_status := 'requiere_refuerzo';
  elsif v_final_score >= v_nota_dominada then
    v_domain_status := 'dominada';
  elsif v_final_score >= v_umbral_aprobar then
    v_domain_status := 'en_desarrollo';
  else
    v_domain_status := 'requiere_refuerzo';
  end if;

  -- Regla 3: repetir no castiga la nota (intento incremental sin penalización)
  select coalesce(max(attempt_number), 0) + 1 into v_attempt
  from public.practice_evaluations
  where rubric_id = p_rubric_id and student_id = p_student_id;

  insert into public.practice_evaluations (
    rubric_id, practice_case_id, module_id, cohort_id, student_id, evaluated_by,
    practice_date, attempt_number, criteria_results, defense_level, defense_notes,
    checklist_score, defense_score, final_score, critical_failed,
    critical_items_failed, domain_status
  )
  values (
    p_rubric_id, p_practice_case_id, p_module_id, p_cohort_id, p_student_id, v_uid,
    v_fecha, v_attempt, v_norm_results, p_defense_level, nullif(trim(coalesce(p_defense_notes, '')), ''),
    v_checklist_score, v_defense_score, v_final_score, v_crit_failed,
    v_crit_labels, v_domain_status
  )
  returning id into v_eval_id;

  return jsonb_build_object(
    'id', v_eval_id,
    'attempt_number', v_attempt,
    'checklist_score', v_checklist_score,
    'defense_score', v_defense_score,
    'final_score', v_final_score,
    'critical_failed', v_crit_failed,
    'critical_items_failed', v_crit_labels,
    'domain_status', v_domain_status,
    'peso_checklist_pct', v_peso_check,
    'peso_defensa_pct', v_peso_def,
    'escala_max', v_escala_max
  );
end;
$$;

revoke all on function public.listar_comunicados() from public, anon;
grant execute on function public.listar_comunicados() to authenticated;

revoke all on function public.fn_enviar_intento_caso(uuid, text, text, text, text, boolean) from public, anon;
grant execute on function public.fn_enviar_intento_caso(uuid, text, text, text, text, boolean) to authenticated;

revoke all on function public.fn_registrar_evaluacion_practica(uuid, uuid, uuid, uuid, jsonb, integer, text, uuid, date) from public, anon;
grant execute on function public.fn_registrar_evaluacion_practica(uuid, uuid, uuid, uuid, jsonb, integer, text, uuid, date) to authenticated;
