-- =============================================================================
-- Migración 246b: Permitir tipo 'comunicado' en public.notifications
-- =============================================================================
-- Separada de 246 para que el cambio de CHECK constraint sobre notifications
-- pueda revisarse y aplicarse de forma aislada junto con 246.
-- =============================================================================

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check check (
    type = any (array[
      'examen_habilitado'::text,
      'nota_publicada'::text,
      'consentimiento_pendiente'::text,
      'feedback_disponible'::text,
      'profesor_pendiente'::text,
      'material_nuevo'::text,
      'modulo_cambiado'::text,
      'hora_clase'::text,
      'hora_refrigerio'::text,
      'notas_registradas'::text,
      'recordatorio_pago'::text,
      'recordatorio_notas'::text,
      'duda_nueva'::text,
      'duda_respondida'::text,
      'tarea_nueva'::text,
      'tarea_calificada'::text,
      'material_aprobado'::text,
      'material_rechazado'::text,
      'examen_por_corregir'::text,
      'tarea_entregada'::text,
      'material_por_aprobar'::text,
      'unidad_desbloqueada'::text,
      'unidad_abierta'::text,
      'recordatorio_entrega'::text,
      'resumen_semanal'::text,
      'clase_movida'::text,
      'comunicado'::text
    ])
  );
