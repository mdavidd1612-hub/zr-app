-- =============================================================================
-- ZR APP · MIGRACIÓN 254 · Fix política RLS de profesor en manual_exam_definitions
-- =============================================================================
-- Reemplaza la migración 250 (que referenciaba la tabla inexistente
-- public.cohort_module_teachers) usando los helpers reales del proyecto:
-- public.profesor_dicta(cohort_id, module_id) y public.mis_asignaciones_docente().
-- Permite que el profesor cree y gestione evaluaciones manuales únicamente en
-- los módulos/cohortes que dicta. Dirección Académica y super_admin mantienen
-- control total por su propia política.
-- =============================================================================

drop policy if exists "profesor: gestionar manual_exam_definitions de sus modulos" on public.manual_exam_definitions;

create policy "profesor: gestionar manual_exam_definitions de sus modulos"
  on public.manual_exam_definitions
  for all
  to authenticated
  using (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or (
        cohort_id is null
        and exists (
          select 1
          from public.mis_asignaciones_docente() x
          where x.module_id = manual_exam_definitions.module_id
        )
      )
    )
  )
  with check (
    (select public.auth_role()) = 'profesor'::public.user_role
    and (
      (cohort_id is not null and public.profesor_dicta(cohort_id, module_id))
      or (
        cohort_id is null
        and exists (
          select 1
          from public.mis_asignaciones_docente() x
          where x.module_id = manual_exam_definitions.module_id
        )
      )
    )
  );
