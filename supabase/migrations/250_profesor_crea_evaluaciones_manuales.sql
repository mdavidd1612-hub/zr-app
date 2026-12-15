-- =============================================================================
-- ZR APP · MIGRACIÓN 250 · Profesor crea evaluaciones manuales de sus módulos
-- =============================================================================
-- Permite que el profesor cree y ajuste evaluaciones (columnas de la tabla
-- estilo Excel) directamente en los módulos que tiene asignados, para poder
-- cargar y publicar notas de punta a punta sin esperar a Dirección Académica.
-- Dirección Académica y super_admin mantienen control total.
-- =============================================================================

drop policy if exists "profesor: gestionar manual_exam_definitions de sus modulos" on public.manual_exam_definitions;

create policy "profesor: gestionar manual_exam_definitions de sus modulos"
  on public.manual_exam_definitions
  for all
  using (
    exists (
      select 1
      from public.cohort_module_teachers cmt
      where cmt.module_id = manual_exam_definitions.module_id
        and (manual_exam_definitions.cohort_id is null or cmt.cohort_id = manual_exam_definitions.cohort_id)
        and cmt.teacher_id = auth.uid()
    )
    or exists (
      select 1
      from public.cohorts c
      where c.id = manual_exam_definitions.cohort_id
        and c.teacher_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.cohort_module_teachers cmt
      where cmt.module_id = manual_exam_definitions.module_id
        and (manual_exam_definitions.cohort_id is null or cmt.cohort_id = manual_exam_definitions.cohort_id)
        and cmt.teacher_id = auth.uid()
    )
    or exists (
      select 1
      from public.cohorts c
      where c.id = manual_exam_definitions.cohort_id
        and c.teacher_id = auth.uid()
    )
  );
