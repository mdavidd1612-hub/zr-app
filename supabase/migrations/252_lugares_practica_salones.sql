-- 252: Distinguir salones teóricos y lugares de prácticas, y permitir ambos en un mismo día de clase.
alter table public.rooms
  add column if not exists room_type text not null default 'teoria'
  check (room_type in ('teoria', 'practica'));

alter table public.cohort_room_days
  add column if not exists practice_room_id uuid references public.rooms(id) on delete set null;
