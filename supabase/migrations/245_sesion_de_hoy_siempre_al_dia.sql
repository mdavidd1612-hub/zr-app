-- 245: la sesión de clase de hoy sigue al calendario aunque se cambie después de las 4 a. m.
-- (bug del coordinador, 21-nov-2026, PTMA-2026-III en staging).
--
-- Antes: la sesión del día la creaba solo el cron de las 4:00 a. m. (fn_generar_sesion_semanal).
-- Si después se movía el calendario de módulos, una clase o los datos del corte, hoy quedaba sin
-- sesión: el escaneo decía "No tienes clase programada hoy" y Asistencia/QR no la mostraban.
-- Además, la sesión de un día que dejó de tener clase (p. ej. el corte se corrió una semana)
-- se quedaba como columna fantasma en Asistencia.
--
-- Ahora:
--   * fn_asegurar_sesion_de_hoy(corte): crea la sesión de hoy si el calendario dice que hay clase.
--     La llaman los disparadores de abajo y las Edge Functions de escaneo si no la encuentran.
--   * fn_limpiar_sesiones_sin_clase(corte): borra sesiones de los últimos 30 días o futuras cuyo día
--     ya no tiene clase, solo si no tienen NADA colgando (asistencia, justificación, feedback,
--     código de check-in ni reprogramación). Nunca toca una sesión con datos.
--   * Disparadores en cohort_module_calendar, cohort_class_exceptions y cohorts.

create or replace function public.fn_asegurar_sesion_de_hoy(p_cohort uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_id uuid;
  v_mod uuid;
  v_teacher uuid;
  v_status text;
  v_ultima int;
begin
  select id into v_id from public.class_sessions where cohort_id = p_cohort and session_date = v_hoy limit 1;
  if v_id is not null then return v_id; end if;

  select teacher_id, status::text into v_teacher, v_status from public.cohorts where id = p_cohort;
  if v_status is distinct from 'activa' then return null; end if;

  v_mod := public.fn_clase_del_dia(p_cohort, v_hoy);
  if v_mod is null then return null; end if;

  select max(week_number) into v_ultima from public.class_sessions where cohort_id = p_cohort;
  insert into public.class_sessions (cohort_id, module_id, teacher_id, session_date, week_number, status)
  values (p_cohort, v_mod, v_teacher, v_hoy, coalesce(v_ultima, 0) + 1, 'programada')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.fn_limpiar_sesiones_sin_clase(p_cohort uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_n int;
begin
  delete from public.class_sessions s
   where s.cohort_id = p_cohort
     and s.session_date >= v_hoy - 30
     and public.fn_clase_del_dia(p_cohort, s.session_date) is null
     and not exists (select 1 from public.attendance_events a where a.session_id = s.id)
     and not exists (select 1 from public.attendance_justifications j where j.session_id = s.id)
     and not exists (select 1 from public.feedback_micro f where f.session_id = s.id)
     and not exists (select 1 from public.session_checkin_codes k where k.session_id = s.id)
     and not exists (select 1 from public.class_sessions r where r.rescheduled_from = s.id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create or replace function public.fn_trg_sesiones_siguen_calendario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cohort uuid;
begin
  if tg_table_name = 'cohorts' then
    v_cohort := new.id;
  elsif tg_op = 'DELETE' then
    v_cohort := old.cohort_id;
  else
    v_cohort := new.cohort_id;
  end if;

  perform public.fn_limpiar_sesiones_sin_clase(v_cohort);
  perform public.fn_asegurar_sesion_de_hoy(v_cohort);

  -- Si el UPDATE movió una fila de calendario a otro corte, también el corte viejo.
  if tg_op = 'UPDATE' and tg_table_name <> 'cohorts' and old.cohort_id is distinct from new.cohort_id then
    perform public.fn_limpiar_sesiones_sin_clase(old.cohort_id);
    perform public.fn_asegurar_sesion_de_hoy(old.cohort_id);
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sesiones_siguen_calendario on public.cohort_module_calendar;
create trigger trg_sesiones_siguen_calendario
  after insert or update or delete on public.cohort_module_calendar
  for each row execute function public.fn_trg_sesiones_siguen_calendario();

drop trigger if exists trg_sesiones_siguen_excepciones on public.cohort_class_exceptions;
create trigger trg_sesiones_siguen_excepciones
  after insert or update or delete on public.cohort_class_exceptions
  for each row execute function public.fn_trg_sesiones_siguen_calendario();

drop trigger if exists trg_sesiones_siguen_corte on public.cohorts;
create trigger trg_sesiones_siguen_corte
  after insert or update of class_weekdays, status, current_module_id on public.cohorts
  for each row execute function public.fn_trg_sesiones_siguen_calendario();

revoke all on function public.fn_asegurar_sesion_de_hoy(uuid) from public, anon;
grant execute on function public.fn_asegurar_sesion_de_hoy(uuid) to authenticated, service_role;
revoke all on function public.fn_limpiar_sesiones_sin_clase(uuid) from public, anon, authenticated;
grant execute on function public.fn_limpiar_sesiones_sin_clase(uuid) to service_role;
revoke all on function public.fn_trg_sesiones_siguen_calendario() from public, anon, authenticated;

-- Poner al día los cortes activos ahora mismo.
do $$
declare c record;
begin
  for c in select id from public.cohorts where status = 'activa' loop
    perform public.fn_limpiar_sesiones_sin_clase(c.id);
    perform public.fn_asegurar_sesion_de_hoy(c.id);
  end loop;
end $$;
