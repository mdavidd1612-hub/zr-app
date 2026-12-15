-- =============================================================================
-- ZR APP · MIGRACIÓN 251 · Trazabilidad de uso de plantillas de unidades
-- =============================================================================
-- Registra qué profesor o director usó una plantilla de unidad, en qué
-- programa/cohorte y módulo, y cuándo, para mostrarlo en la Biblioteca por Módulo.
-- =============================================================================

create table if not exists public.unit_template_uses (
  id          uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.unit_templates(id) on delete cascade,
  used_by     uuid not null references public.profiles(id) on delete cascade,
  cohort_id   uuid references public.cohorts(id) on delete set null,
  module_id   uuid references public.modules(id) on delete set null,
  used_at     timestamptz not null default now()
);

create index if not exists idx_unit_template_uses_template
  on public.unit_template_uses (template_id, used_at desc);

alter table public.unit_template_uses enable row level security;

drop policy if exists "staff y profesores: ver y registrar usos de plantillas" on public.unit_template_uses;

create policy "staff y profesores: ver y registrar usos de plantillas"
  on public.unit_template_uses
  for all
  using (auth.uid() is not null)
  with check (used_by = auth.uid());
