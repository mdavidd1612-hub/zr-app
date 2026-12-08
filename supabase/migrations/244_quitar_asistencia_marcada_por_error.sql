-- 244: quitar una asistencia marcada por error (pedido del coordinador, 21-nov-2026).
-- Dirección Académica marcó a mano a un estudiante que no vino y no había forma
-- de deshacerlo: attendance_events no tiene política de DELETE (a propósito, nadie
-- debe borrar asistencia libremente).
--
-- Este RPC es la única puerta para quitarla, con límites:
--   * solo admin, Dirección Académica o super_admin (is_admin_up);
--   * solo asistencias de la clase de HOY (hora de Caracas): una fecha pasada no se toca;
--   * no si ya se le entregó el refrigerio (ya consta que estuvo);
--   * queda constancia en audit_log (quién la quitó y qué fila era).
-- El disparador de puntualidad ya recalcula solo al borrar.

create or replace function public.fn_quitar_asistencia(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ev public.attendance_events%rowtype;
  v_fecha date;
begin
  if not public.is_admin_up() then
    raise exception 'Solo administración o Dirección Académica pueden quitar una asistencia.';
  end if;

  select * into v_ev from public.attendance_events where id = p_event_id;
  if not found then
    raise exception 'Esa asistencia ya no existe.';
  end if;

  select session_date into v_fecha from public.class_sessions where id = v_ev.session_id;
  if v_fecha is distinct from (now() at time zone 'America/Caracas')::date then
    raise exception 'Solo se puede quitar una asistencia del día de hoy.';
  end if;

  if v_ev.snack_claimed_at is not null then
    raise exception 'A este estudiante ya se le entregó el refrigerio; no se puede quitar su asistencia.';
  end if;

  insert into public.audit_log (actor_profile_id, action, entity, entity_id, before, after)
  values (auth.uid(), 'delete', 'attendance_events', v_ev.id, to_jsonb(v_ev), null);

  delete from public.attendance_events where id = p_event_id;
end;
$$;

revoke all on function public.fn_quitar_asistencia(uuid) from public, anon;
grant execute on function public.fn_quitar_asistencia(uuid) to authenticated;
