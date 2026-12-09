-- =============================================================================
-- Migración 247: Prototipo de Casos Sintéticos, Casos Reales del Día y
--                Evaluación Práctica Digital
-- =============================================================================
-- Base aislada y limpia para prototipar (sin alterar flujos de producción ni
-- activar aún CASOS_HABILITADO para estudiantes):
--   1. practice_cases: casos sintéticos (prototipado) y casos reales de la
--      práctica del día (America/Caracas).
--   2. practice_case_attempts: flujo pedagógico de 4 pasos (Hipótesis,
--      Mediciones, Razonamiento, Confianza) SIN columna de nota (Regla 1).
--   3. practice_rubrics: listas de cotejo con ítems observables y bandera
--      explícita de ítem crítico (Regla 2).
--   4. practice_evaluations: evaluación práctica digital (70 % checklist +
--      30 % defensa técnica nivel 1-4), calculada íntegramente en Postgres
--      leyendo pesos y umbrales de system_config. Repetir no penaliza (Regla 3).
--   5. Permisos: FKs a profiles(id) (nunca teachers(id)); Administración
--      (admin) mantiene solo lectura (migr. 229).
-- =============================================================================

insert into public.system_config (key, value, description, is_public)
values
  ('practica.peso_checklist_pct', '70'::jsonb, 'Peso (%) del checklist observable en la evaluación práctica digital', false),
  ('practica.peso_defensa_pct', '30'::jsonb, 'Peso (%) de la defensa técnica oral (nivel 1-4) en la evaluación práctica digital', false),
  ('practica.nota_dominada', '16'::jsonb, 'Nota mínima sobre 20 para estado de dominio Dominada (sin críticos fallados)', false),
  ('practica.escala_max', '20'::jsonb, 'Escala máxima de calificación para evaluación práctica digital', false)
on conflict (key) do nothing;

-- 1. Casos sintéticos y casos reales de práctica
create table if not exists public.practice_cases (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  kind text not null check (kind in ('sintetico', 'real')),
  status text not null default 'borrador' check (status in ('borrador', 'publicado', 'archivado')),
  practice_date date not null default (now() at time zone 'America/Caracas')::date,
  title text not null check (char_length(trim(title)) between 3 and 180),
  vehicle_context text,
  scenario text not null check (char_length(trim(scenario)) >= 10),
  symptoms jsonb not null default '[]'::jsonb,
  reference_hypothesis text not null default '',
  reference_measurements text not null default '',
  reference_reasoning text not null default '',
  correct_diagnosis text not null default '',
  is_prototype boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_practice_cases_module_cohort
  on public.practice_cases (module_id, cohort_id, kind, practice_date desc);
create index if not exists idx_practice_cases_unit_id
  on public.practice_cases (unit_id) where unit_id is not null;
create index if not exists idx_practice_cases_created_by
  on public.practice_cases (created_by);

-- 2. Intentos de 4 pasos sobre casos (SIN nota — Regla pedagógica 1)
create table if not exists public.practice_case_attempts (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.practice_cases(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  hypothesis text not null check (char_length(trim(hypothesis)) >= 3),
  measurements text not null check (char_length(trim(measurements)) >= 3),
  reasoning text not null check (char_length(trim(reasoning)) >= 3),
  confidence text not null check (confidence in ('baja', 'media', 'alta')),
  self_matched boolean,
  calibration_flag text not null default 'pendiente'
    check (calibration_flag in ('pendiente', 'sobreconfianza', 'calibrado_acierto', 'calibrado_error')),
  revealed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, profile_id)
);

create index if not exists idx_practice_case_attempts_case
  on public.practice_case_attempts (case_id);
create index if not exists idx_practice_case_attempts_profile
  on public.practice_case_attempts (profile_id);

-- 3. Rúbricas de evaluación práctica digital (checklist observable + ítems críticos)
create table if not exists public.practice_rubrics (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade,
  practice_case_id uuid references public.practice_cases(id) on delete set null,
  title text not null check (char_length(trim(title)) between 3 and 180),
  competency_label text,
  criteria jsonb not null default '[]'::jsonb
    check (jsonb_typeof(criteria) = 'array'),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_practice_rubrics_module_cohort
  on public.practice_rubrics (module_id, cohort_id);
create index if not exists idx_practice_rubrics_case
  on public.practice_rubrics (practice_case_id) where practice_case_id is not null;
create index if not exists idx_practice_rubrics_created_by
  on public.practice_rubrics (created_by);

-- 4. Evaluaciones prácticas digitales por estudiante (calculadas en Postgres)
create table if not exists public.practice_evaluations (
  id uuid primary key default gen_random_uuid(),
  rubric_id uuid not null references public.practice_rubrics(id) on delete restrict,
  practice_case_id uuid references public.practice_cases(id) on delete set null,
  module_id uuid not null references public.modules(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  evaluated_by uuid not null references public.profiles(id) on delete restrict,
  practice_date date not null default (now() at time zone 'America/Caracas')::date,
  attempt_number integer not null default 1 check (attempt_number >= 1),
  criteria_results jsonb not null default '[]'::jsonb,
  defense_level integer not null check (defense_level between 1 and 4),
  defense_notes text,
  checklist_score numeric(5,2) not null check (checklist_score >= 0),
  defense_score numeric(5,2) not null check (defense_score >= 0),
  final_score numeric(5,2) not null check (final_score >= 0),
  critical_failed boolean not null default false,
  critical_items_failed jsonb not null default '[]'::jsonb,
  domain_status text not null check (domain_status in ('dominada', 'en_desarrollo', 'requiere_refuerzo')),
  created_at timestamptz not null default now()
);

create index if not exists idx_practice_evaluations_cohort_module
  on public.practice_evaluations (cohort_id, module_id, practice_date desc);
create index if not exists idx_practice_evaluations_student
  on public.practice_evaluations (student_id, rubric_id, attempt_number desc);
create index if not exists idx_practice_evaluations_case
  on public.practice_evaluations (practice_case_id) where practice_case_id is not null;
create index if not exists idx_practice_evaluations_evaluated_by
  on public.practice_evaluations (evaluated_by);

-- 5. Vista segura para estudiantes (oculta respuestas de referencia antes del paso 4)
create or replace view public.v_practice_cases_student
with (security_invoker = true) as
select
  id,
  module_id,
  cohort_id,
  unit_id,
  kind,
  status,
  practice_date,
  title,
  vehicle_context,
  scenario,
  symptoms,
  is_prototype,
  created_at
from public.practice_cases
where status = 'publicado';

grant select on public.v_practice_cases_student to authenticated;

-- 6. RLS explícita en las 4 tablas
alter table public.practice_cases enable row level security;
alter table public.practice_case_attempts enable row level security;
alter table public.practice_rubrics enable row level security;
alter table public.practice_evaluations enable row level security;

-- practice_cases policies
create policy "academico: gestionar practice_cases" on public.practice_cases
  for all to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]))
  with check ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]));

create policy "admin: solo lectura practice_cases" on public.practice_cases
  for select to authenticated
  using ((select public.auth_role()) = 'admin'::public.user_role);

create policy "profesor: gestionar practice_cases de sus modulos" on public.practice_cases
  for all to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      created_by = (select auth.uid())
      or (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or (
        cohort_id is null and exists (
          select 1 from public.teacher_module_assignments tma
          where tma.teacher_id = (select auth.uid()) and tma.module_id = practice_cases.module_id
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
          where tma.teacher_id = (select auth.uid()) and tma.module_id = practice_cases.module_id
        )
      )
    )
  );

create policy "estudiante: leer practice_cases publicados de su cohorte" on public.practice_cases
  for select to authenticated
  using (
    (select public.auth_role()) = 'estudiante'::public.user_role
    and status = 'publicado'
    and (cohort_id is null or cohort_id = public.mi_cohorte_estudiante())
  );

-- practice_case_attempts policies
create policy "usuario: ver y guardar sus intentos de caso" on public.practice_case_attempts
  for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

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
          )
      )
    )
  );

-- practice_rubrics policies
create policy "academico: gestionar practice_rubrics" on public.practice_rubrics
  for all to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]))
  with check ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]));

create policy "admin: solo lectura practice_rubrics" on public.practice_rubrics
  for select to authenticated
  using ((select public.auth_role()) = 'admin'::public.user_role);

create policy "profesor: gestionar practice_rubrics de sus modulos" on public.practice_rubrics
  for all to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      created_by = (select auth.uid())
      or (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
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

-- practice_evaluations policies (Administración solo lectura — migr. 229)
create policy "academico: gestionar practice_evaluations" on public.practice_evaluations
  for all to authenticated
  using ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]))
  with check ((select public.auth_role()) = any (array['direccion_academica'::public.user_role, 'super_admin'::public.user_role]));

create policy "admin: solo lectura practice_evaluations" on public.practice_evaluations
  for select to authenticated
  using ((select public.auth_role()) = 'admin'::public.user_role);

create policy "profesor: leer practice_evaluations de sus modulos" on public.practice_evaluations
  for select to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and public.profesor_dicta(cohort_id, module_id)
  );

create policy "estudiante: leer sus propias practice_evaluations" on public.practice_evaluations
  for select to authenticated
  using (
    (select public.auth_role()) = 'estudiante'::public.user_role
    and student_id = (select auth.uid())
  );

-- 7. RPC: Enviar intento de 4 pasos y revelar referencia + calibración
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
    if v_caso.cohort_id is not null and v_caso.cohort_id <> public.mi_cohorte_estudiante() then
      raise exception 'No tienes acceso a este caso.';
    end if;
  elsif v_role = 'profesor'::public.user_role then
    if v_caso.created_by <> v_uid
       and not (v_caso.cohort_id is not null and public.profesor_dicta(v_caso.cohort_id, v_caso.module_id)) then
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

-- 8. RPC: Registrar evaluación práctica digital (cálculo 100 % en Postgres)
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

  select order_index into v_mod_order from public.modules where id = p_module_id;
  if coalesce(v_mod_order, 2) = 1 then
    select coalesce((select (value)::text::numeric from public.system_config where key = 'module.passing_threshold_first'), 10)
      into v_umbral_aprobar;
  else
    select coalesce((select (value)::text::numeric from public.system_config where key = 'module.passing_threshold_default'), 12)
      into v_umbral_aprobar;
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

revoke all on function public.fn_enviar_intento_caso(uuid, text, text, text, text, boolean) from public, anon;
grant execute on function public.fn_enviar_intento_caso(uuid, text, text, text, text, boolean) to authenticated;

revoke all on function public.fn_registrar_evaluacion_practica(uuid, uuid, uuid, uuid, jsonb, integer, text, uuid, date) from public, anon;
grant execute on function public.fn_registrar_evaluacion_practica(uuid, uuid, uuid, uuid, jsonb, integer, text, uuid, date) to authenticated;
