-- 259_reporte_bug_captura.sql
-- v2.19: Permite adjuntar una captura de pantalla opcional en "Reportar un problema"
-- y verla en Monitoreo -> Reportes de bugs (solo super_admin).

alter table public.app_errors
  add column if not exists screenshot_path text;

comment on column public.app_errors.screenshot_path is
  'Ruta opcional dentro del bucket privado capturas-bugs (<uid>/<timestamp>.<ext>).';

insert into storage.buckets (id, name, public)
values ('capturas-bugs', 'capturas-bugs', false)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'autenticados: subir captura bug propia'
  ) then
    create policy "autenticados: subir captura bug propia"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'capturas-bugs'
        and split_part(name, '/', 1) = (select auth.uid())::text
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'super o autor: ver captura bug'
  ) then
    create policy "super o autor: ver captura bug"
      on storage.objects for select
      to authenticated
      using (
        bucket_id = 'capturas-bugs'
        and (
          split_part(name, '/', 1) = (select auth.uid())::text
          or (select public.is_super())
        )
      );
  end if;
end $$;
