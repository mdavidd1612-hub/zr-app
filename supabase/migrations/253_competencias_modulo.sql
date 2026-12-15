-- 253: Competencias por módulo (editables por Dirección Académica y Super Admin).
create table if not exists public.module_competencies (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  titulo text not null,
  semana integer check (semana is null or semana >= 1),
  orden integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.module_competencies enable row level security;

create policy "Lectura competencias para autenticados"
  on public.module_competencies for select
  to authenticated
  using (true);

create policy "Gestion competencias direccion y super_admin"
  on public.module_competencies for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'direccion_academica')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('super_admin', 'direccion_academica')
    )
  );
