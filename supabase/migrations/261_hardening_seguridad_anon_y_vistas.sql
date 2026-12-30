-- =============================================================================
-- 261_hardening_seguridad_anon_y_vistas.sql
--
-- Endurecimiento de seguridad detectado en auditoría (29-dic-2026):
-- 1. Revocar EXECUTE al rol `anon` y `public` en funciones SECURITY DEFINER
--    que nunca deben poder llamarse sin sesión iniciada (tareas de cron,
--    creación de sedes/cursos, eliminación de ventas ZR Coffee, helpers de
--    permisos y vistas de reportes).
-- 2. Revocar SELECT al rol `anon` en las 4 vistas que usan SECURITY DEFINER
--    (`v_exam_questions_student`, `v_feedback_session_summary`,
--     `v_feedback_macro_summary`, `v_feedback_macro_comments`) para que solo
--    usuarios autenticados puedan consultarlas.
-- =============================================================================

-- 1. Vistas: cerrar acceso anónimo (solo usuarios autenticados)
revoke all on public.v_exam_questions_student from public, anon;
grant select on public.v_exam_questions_student to authenticated;

revoke all on public.v_feedback_session_summary from public, anon;
grant select on public.v_feedback_session_summary to authenticated;

revoke all on public.v_feedback_macro_summary from public, anon;
grant select on public.v_feedback_macro_summary to authenticated;

revoke all on public.v_feedback_macro_comments from public, anon;
grant select on public.v_feedback_macro_comments to authenticated;

-- 2. Funciones de cron / internas: revocar a public, anon y authenticated
--    (solo service_role / postgres / pg_cron deben ejecutarlas)
do $$
declare
  fn text;
  fns_solo_cron text[] := array[
    'public.fn_generar_caso_del_dia()',
    'public.fn_generar_sesion_semanal()',
    'public.fn_submit_expired_attempts()',
    'public.fn_notify_hora_refrigerio()'
  ];
begin
  foreach fn in array fns_solo_cron loop
    if to_regprocedure(fn) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', fn);
    end if;
  end loop;
end $$;

-- 3. RPCs y helpers autenticados: revocar a public y anon (mantener authenticated)
do $$
declare
  fn text;
  fns_solo_auth text[] := array[
    'public.crear_curso(text, text, uuid, integer, text)',
    'public.crear_sede_con_programa(text, text, text)',
    'public.fn_zr_coffee_eliminar_venta(uuid)',
    'public.fn_zr_coffee_registrar_venta(uuid, numeric, numeric)',
    'public.profesor_clase_hoy(uuid, date)',
    'public.admin_ve_cohorte(uuid)',
    'public.admin_ve_estudiante(uuid)',
    'public.admin_ve_sede(uuid)',
    'public.can_see_student(uuid)',
    'public.fn_attempt_questions(uuid)',
    'public.es_perfil_personal_academia(uuid)',
    'public.estado_modulo_cohorte(uuid, uuid)',
    'public.cohorte_esta_vacia(uuid)',
    'public.teaches_cohort_module(uuid, uuid)',
    'public.teaches_cohort(uuid)',
    'public.set_student_code_calc(uuid, uuid, date)',
    'public.fn_calendar_ical(uuid)',
    'public.fn_cambiar_mi_rol(public.user_role)',
    'public.fn_log_activity(text, text, uuid, jsonb)',
    'public.fn_marcar_pasos_tour_vistos(text[])',
    'public.fn_marcar_tour_visto()',
    'public.detalle_refrigerios_personal_hoy()',
    'public.detalle_refrigerios_programas_hoy()',
    'public.resumen_refrigerio_hoy()',
    'public.fn_feedback_modulos_docente()',
    'public.fn_unit_required_complete(uuid, uuid)',
    'public.unit_prerequisite_met(uuid, uuid)',
    'public.es_super_activo()',
    'public.es_academico_activo()',
    'public.es_admin_finanzas()'
  ];
begin
  foreach fn in array fns_solo_auth loop
    if to_regprocedure(fn) is not null then
      execute format('revoke execute on function %s from public, anon', fn);
      execute format('grant execute on function %s to authenticated', fn);
    end if;
  end loop;
end $$;
