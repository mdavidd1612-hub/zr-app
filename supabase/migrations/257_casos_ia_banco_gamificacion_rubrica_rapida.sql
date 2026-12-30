-- =============================================================================
-- Migración 257: Banco de Casos IA por Módulo, Gamificación Diaria y
--                Evaluación Rápida de Taller (Individual y por Equipo)
-- =============================================================================
-- Extiende la base aislada de migr. 247/248 sin alterar notas reales ni
-- producción:
--   1. practice_cases: soporte IA por lotes (source_type, scheduled_date,
--      difficulty, xp_reward, mc_options/mc_correct_key, measure_options/
--      measure_correct_key, solution_explanation).
--   2. student_case_gamification: XP, racha diaria (America/Caracas), mejor
--      racha, casos completados e insignias.
--   3. fn_listar_casos_estudiante (actualizado) y fn_responder_caso_diario:
--      califican en servidor SIN exponer respuestas correctas antes de responder
--      y actualizan XP/racha/insignias (cero impacto en calificaciones).
--   4. fn_ranking_casos_cohorte: ranking amistoso del corte.
--   5. fn_evaluar_equipo_practica: evalúa 1 a 6 estudiantes en un toque
--      reutilizando fn_registrar_evaluacion_practica (70/30 y críticos).
--   6. Permisos multi-rol (es_academico_activo) para practice_cases y rubrics.
-- =============================================================================

-- 1. Nuevas columnas en practice_cases para retos ágiles generados por IA
alter table public.practice_cases
  add column if not exists source_type text not null default 'manual' check (source_type in ('ia', 'manual')),
  add column if not exists scheduled_date date,
  add column if not exists difficulty text not null default 'media' check (difficulty in ('basica', 'media', 'avanzada')),
  add column if not exists xp_reward integer not null default 25 check (xp_reward >= 0 and xp_reward <= 500),
  add column if not exists mc_options jsonb not null default '[]'::jsonb,
  add column if not exists mc_correct_key text,
  add column if not exists measure_options jsonb not null default '[]'::jsonb,
  add column if not exists measure_correct_key text,
  add column if not exists solution_explanation text not null default '';

create index if not exists idx_practice_cases_scheduled
  on public.practice_cases (module_id, scheduled_date, status)
  where scheduled_date is not null;

-- 2. Actualizar políticas de practice_cases y practice_rubrics para multi-rol (es_academico_activo)
drop policy if exists "academico: gestionar practice_cases" on public.practice_cases;
create policy "academico: gestionar practice_cases" on public.practice_cases
  for all to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

drop policy if exists "academico: gestionar practice_rubrics" on public.practice_rubrics;
create policy "academico: gestionar practice_rubrics" on public.practice_rubrics
  for all to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

drop policy if exists "academico: gestionar practice_evaluations" on public.practice_evaluations;
create policy "academico: gestionar practice_evaluations" on public.practice_evaluations
  for all to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

-- Permitir a profesor leer/gestionar casos de sus módulos asignados (cohort_id null o suyo)
drop policy if exists "profesor: gestionar practice_cases de sus modulos" on public.practice_cases;
create policy "profesor: gestionar practice_cases de sus modulos" on public.practice_cases
  for all to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      created_by = (select auth.uid())
      or (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or exists (
        select 1 from public.teacher_module_assignments tma
        where tma.teacher_id = (select auth.uid())
          and tma.module_id = practice_cases.module_id
      )
    )
  )
  with check (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or exists (
        select 1 from public.teacher_module_assignments tma
        where tma.teacher_id = (select auth.uid())
          and tma.module_id = practice_cases.module_id
      )
    )
  );

-- 3. Extender practice_case_attempts para respuestas ágiles (opción múltiple + medición)
alter table public.practice_case_attempts
  add column if not exists mc_choice text,
  add column if not exists measure_choice text,
  add column if not exists mc_correct boolean,
  add column if not exists measure_correct boolean,
  add column if not exists xp_earned integer not null default 0;

-- Permitir textos cortos u opcionales cuando es reto de opción múltiple
alter table public.practice_case_attempts drop constraint if exists practice_case_attempts_hypothesis_check;
alter table public.practice_case_attempts drop constraint if exists practice_case_attempts_measurements_check;
alter table public.practice_case_attempts drop constraint if exists practice_case_attempts_reasoning_check;

-- 4. Tabla de gamificación diaria de casos (XP, racha, insignias) — SIN impacto en notas
create table if not exists public.student_case_gamification (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  cases_completed integer not null default 0 check (cases_completed >= 0),
  last_case_date date,
  badges jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.student_case_gamification enable row level security;

drop policy if exists "usuario: leer su gamificacion" on public.student_case_gamification;
create policy "usuario: leer su gamificacion" on public.student_case_gamification
  for select to authenticated
  using (student_id = (select auth.uid()) or public.is_staff());

-- 5. Actualizar vista segura para estudiantes (oculta respuestas correctas)
drop view if exists public.v_practice_cases_student;
create view public.v_practice_cases_student
with (security_invoker = true) as
select
  id,
  module_id,
  cohort_id,
  unit_id,
  kind,
  source_type,
  status,
  practice_date,
  scheduled_date,
  difficulty,
  xp_reward,
  title,
  vehicle_context,
  scenario,
  symptoms,
  mc_options,
  measure_options,
  is_prototype,
  created_at
from public.practice_cases
where status = 'publicado';

grant select on public.v_practice_cases_student to authenticated;

-- 6. RPC: Listar casos publicados para estudiante (sin revelar claves correctas)
drop function if exists public.fn_listar_casos_estudiante(uuid);
create or replace function public.fn_listar_casos_estudiante(p_module_id uuid default null)
returns table (
  id uuid,
  module_id uuid,
  cohort_id uuid,
  unit_id uuid,
  kind text,
  source_type text,
  status text,
  practice_date date,
  scheduled_date date,
  difficulty text,
  xp_reward integer,
  title text,
  vehicle_context text,
  scenario text,
  symptoms jsonb,
  mc_options jsonb,
  measure_options jsonb,
  already_done boolean,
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
  v_hoy date := (now() at time zone 'America/Caracas')::date;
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
    pc.source_type,
    pc.status,
    pc.practice_date,
    pc.scheduled_date,
    pc.difficulty,
    pc.xp_reward,
    pc.title,
    pc.vehicle_context,
    pc.scenario,
    pc.symptoms,
    pc.mc_options,
    pc.measure_options,
    exists (
      select 1 from public.practice_case_attempts pca
      where pca.case_id = pc.id and pca.profile_id = v_uid
    ) as already_done,
    pc.is_prototype,
    pc.created_at
  from public.practice_cases pc
  where pc.status = 'publicado'
    and (pc.scheduled_date is null or pc.scheduled_date <= v_hoy)
    and (pc.cohort_id is null or pc.cohort_id = v_cohort)
    and pc.module_id in (select public.mis_modulos_cursados())
    and (p_module_id is null or pc.module_id = p_module_id)
  order by pc.scheduled_date desc nulls last, pc.practice_date desc, pc.created_at desc;
end;
$$;

-- 7. RPC: Responder caso diario ágil (diagnóstico MC + qué medirías primero + nota opcional)
--    Califica en servidor, otorga XP/racha/insignias y revela la solución.
create or replace function public.fn_responder_caso_diario(
  p_case_id uuid,
  p_mc_choice text,
  p_measure_choice text default null,
  p_short_reason text default '',
  p_confidence text default 'media'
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
  v_ya public.practice_case_attempts%rowtype;
  v_mc_ok boolean := false;
  v_meas_ok boolean := false;
  v_es_nuevo boolean := true;
  v_xp integer := 0;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_gam public.student_case_gamification%rowtype;
  v_streak integer := 1;
  v_badges jsonb := '[]'::jsonb;
  v_flag text := 'calibrado_acierto';
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  select * into v_caso from public.practice_cases where id = p_case_id;
  if not found then
    raise exception 'Caso no encontrado.';
  end if;

  if v_role = 'estudiante'::public.user_role and v_caso.status <> 'publicado' then
    raise exception 'Este caso aún no está publicado.';
  end if;

  -- Mismo filtro que fn_listar_casos_estudiante: sin esto un estudiante podía
  -- responder (y ver la solución de) casos de otro corte, de otro módulo o
  -- programados para días que todavía no llegan.
  if v_role = 'estudiante'::public.user_role and not (
    (v_caso.scheduled_date is null or v_caso.scheduled_date <= v_hoy)
    and (v_caso.cohort_id is null or v_caso.cohort_id = public.mi_cohorte_estudiante())
    and v_caso.module_id in (select public.mis_modulos_cursados())
  ) then
    raise exception 'Este caso no está disponible para ti todavía.';
  end if;

  if p_confidence not in ('baja', 'media', 'alta') then
    p_confidence := 'media';
  end if;

  v_mc_ok := (coalesce(v_caso.mc_correct_key, '') <> '' and upper(trim(coalesce(p_mc_choice, ''))) = upper(trim(v_caso.mc_correct_key)));
  v_meas_ok := (
    coalesce(v_caso.measure_correct_key, '') = ''
    or upper(trim(coalesce(p_measure_choice, ''))) = upper(trim(v_caso.measure_correct_key))
  );

  if v_mc_ok then
    v_flag := 'calibrado_acierto';
  elsif p_confidence = 'alta' then
    v_flag := 'sobreconfianza';
  else
    v_flag := 'calibrado_error';
  end if;

  select * into v_ya
  from public.practice_case_attempts
  where case_id = p_case_id and profile_id = v_uid;

  if found then
    v_es_nuevo := false;
    v_xp := 0;
  else
    -- XP base por completar + bono por diagnóstico correcto + bono por secuencia de medición correcta
    v_xp := greatest(10, coalesce(v_caso.xp_reward, 25));
    if v_mc_ok then v_xp := v_xp + 15; end if;
    if v_meas_ok and coalesce(v_caso.measure_correct_key, '') <> '' then v_xp := v_xp + 10; end if;
  end if;

  insert into public.practice_case_attempts (
    case_id, profile_id, hypothesis, measurements, reasoning,
    confidence, self_matched, calibration_flag,
    mc_choice, measure_choice, mc_correct, measure_correct, xp_earned, revealed_at
  )
  values (
    p_case_id, v_uid,
    coalesce(nullif(trim(p_mc_choice), ''), 'MC'),
    coalesce(nullif(trim(p_measure_choice), ''), 'N/A'),
    coalesce(nullif(trim(p_short_reason), ''), 'Resuelto en modo reto ágil'),
    p_confidence, v_mc_ok, v_flag,
    p_mc_choice, p_measure_choice, v_mc_ok, v_meas_ok, v_xp, now()
  )
  on conflict (case_id, profile_id) do update set
    mc_choice = excluded.mc_choice,
    measure_choice = excluded.measure_choice,
    mc_correct = excluded.mc_correct,
    measure_correct = excluded.measure_correct,
    reasoning = case when char_length(trim(coalesce(p_short_reason, ''))) > 0 then trim(p_short_reason) else practice_case_attempts.reasoning end,
    confidence = excluded.confidence,
    calibration_flag = excluded.calibration_flag,
    updated_at = now();

  -- Actualizar gamificación (XP, racha e insignias) solo la primera vez que resuelve este caso
  if v_es_nuevo then
    select * into v_gam from public.student_case_gamification where student_id = v_uid for update;
    if not found then
      v_streak := 1;
      v_badges := '["primer_caso"]'::jsonb;
      insert into public.student_case_gamification (
        student_id, total_xp, current_streak, best_streak, cases_completed, last_case_date, badges
      )
      values (v_uid, v_xp, 1, 1, 1, v_hoy, v_badges)
      returning * into v_gam;
    else
      if v_gam.last_case_date = v_hoy then
        v_streak := greatest(1, v_gam.current_streak);
      elsif v_gam.last_case_date = v_hoy - 1 then
        v_streak := v_gam.current_streak + 1;
      else
        v_streak := 1;
      end if;

      v_badges := coalesce(v_gam.badges, '[]'::jsonb);
      if not (v_badges ? 'racha_3') and v_streak >= 3 then
        v_badges := v_badges || '["racha_3"]'::jsonb;
      end if;
      if not (v_badges ? 'racha_7') and v_streak >= 7 then
        v_badges := v_badges || '["racha_7"]'::jsonb;
      end if;
      if not (v_badges ? 'experto_5') and (v_gam.cases_completed + 1) >= 5 then
        v_badges := v_badges || '["experto_5"]'::jsonb;
      end if;
      if not (v_badges ? 'experto_15') and (v_gam.cases_completed + 1) >= 15 then
        v_badges := v_badges || '["experto_15"]'::jsonb;
      end if;
      if not (v_badges ? 'diagnostico_certero') and v_mc_ok and v_meas_ok then
        v_badges := v_badges || '["diagnostico_certero"]'::jsonb;
      end if;

      update public.student_case_gamification
      set total_xp = total_xp + v_xp,
          current_streak = v_streak,
          best_streak = greatest(best_streak, v_streak),
          cases_completed = cases_completed + 1,
          last_case_date = v_hoy,
          badges = v_badges,
          updated_at = now()
      where student_id = v_uid
      returning * into v_gam;
    end if;
  else
    select * into v_gam from public.student_case_gamification where student_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'is_new', v_es_nuevo,
    'mc_correct', v_mc_ok,
    'mc_correct_key', v_caso.mc_correct_key,
    'measure_correct', v_meas_ok,
    'measure_correct_key', v_caso.measure_correct_key,
    'xp_earned', v_xp,
    'total_xp', coalesce(v_gam.total_xp, 0),
    'current_streak', coalesce(v_gam.current_streak, 0),
    'best_streak', coalesce(v_gam.best_streak, 0),
    'cases_completed', coalesce(v_gam.cases_completed, 0),
    'badges', coalesce(v_gam.badges, '[]'::jsonb),
    'calibration_flag', v_flag,
    'correct_diagnosis', v_caso.correct_diagnosis,
    'solution_explanation', coalesce(nullif(v_caso.solution_explanation, ''), v_caso.reference_reasoning),
    'reference_hypothesis', v_caso.reference_hypothesis,
    'reference_measurements', v_caso.reference_measurements,
    'reference_reasoning', v_caso.reference_reasoning
  );
end;
$$;

-- 8. RPC: Ranking amistoso de casos diarios en el corte (sin notas)
create or replace function public.fn_ranking_casos_cohorte(p_cohort_id uuid default null)
returns table (
  student_id uuid,
  full_name text,
  total_xp integer,
  current_streak integer,
  cases_completed integer,
  badges jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_coh uuid := p_cohort_id;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_role = 'estudiante'::public.user_role then
    v_coh := public.mi_cohorte_estudiante();
  end if;

  if v_coh is null then
    return;
  end if;

  return query
  select
    s.id as student_id,
    p.full_name,
    coalesce(g.total_xp, 0)::integer as total_xp,
    coalesce(g.current_streak, 0)::integer as current_streak,
    coalesce(g.cases_completed, 0)::integer as cases_completed,
    coalesce(g.badges, '[]'::jsonb) as badges
  from public.students s
  join public.profiles p on p.id = s.id and p.status = 'activo'
  left join public.student_case_gamification g on g.student_id = s.id
  where s.cohort_id = v_coh
    and coalesce(g.total_xp, 0) > 0
  order by coalesce(g.total_xp, 0) desc, coalesce(g.current_streak, 0) desc, p.full_name asc
  limit 10;
end;
$$;

-- 9. RPC: Evaluación práctica rápida por equipo (2–6 estudiantes en el mismo banco)
create or replace function public.fn_evaluar_equipo_practica(
  p_rubric_id uuid,
  p_cohort_id uuid,
  p_module_id uuid,
  p_student_ids uuid[],
  p_criteria_results jsonb,
  p_defense_level integer,
  p_defense_notes text default null,
  p_practice_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sid uuid;
  v_resultados jsonb := '[]'::jsonb;
  v_uno jsonb;
begin
  if p_student_ids is null or array_length(p_student_ids, 1) is null then
    raise exception 'Selecciona al menos un estudiante.';
  end if;

  foreach v_sid in array p_student_ids loop
    v_uno := public.fn_registrar_evaluacion_practica(
      p_rubric_id,
      p_cohort_id,
      p_module_id,
      v_sid,
      p_criteria_results,
      p_defense_level,
      p_defense_notes,
      null,
      p_practice_date
    );
    v_resultados := v_resultados || jsonb_build_array(
      v_uno || jsonb_build_object('student_id', v_sid)
    );
  end loop;

  return jsonb_build_object('ok', true, 'total', jsonb_array_length(v_resultados), 'resultados', v_resultados);
end;
$$;

revoke all on function public.fn_listar_casos_estudiante(uuid) from public, anon;
grant execute on function public.fn_listar_casos_estudiante(uuid) to authenticated;

revoke all on function public.fn_responder_caso_diario(uuid, text, text, text, text) from public, anon;
grant execute on function public.fn_responder_caso_diario(uuid, text, text, text, text) to authenticated;

revoke all on function public.fn_ranking_casos_cohorte(uuid) from public, anon;
grant execute on function public.fn_ranking_casos_cohorte(uuid) to authenticated;

revoke all on function public.fn_evaluar_equipo_practica(uuid, uuid, uuid, uuid[], jsonb, integer, text, date) from public, anon;
grant execute on function public.fn_evaluar_equipo_practica(uuid, uuid, uuid, uuid[], jsonb, integer, text, date) to authenticated;
