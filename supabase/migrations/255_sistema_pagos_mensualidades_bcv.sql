-- 255_sistema_pagos_mensualidades_bcv.sql
-- Sistema completo de Mensualidades, Abonos, Tasa BCV histórica, Reporte de
-- Comprobantes (Captures), Alertas escalonadas del mes (días 15, 20-25, fin de
-- mes) y Planes Fraccionados estilo Cashea para ZR App.

create or replace function public.es_admin_finanzas()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin', 'super_admin')
  )
  or exists (
    select 1 from public.profile_roles pr
    where pr.profile_id = (select auth.uid())
      and pr.role in ('admin', 'super_admin')
  );
$$;

create or replace function public.puede_leer_finanzas()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_admin_finanzas()
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'direccion_academica'
  )
  or exists (
    select 1 from public.profile_roles pr
    where pr.profile_id = (select auth.uid())
      and pr.role = 'direccion_academica'
  );
$$;

-- ============================================================================
-- 1. Histórico y caché de tasas oficiales BCV (Bs. por 1 USD)
-- ============================================================================
create table if not exists public.exchange_rates (
  rate_date date primary key,
  usd_to_ves numeric(12, 4) not null check (usd_to_ves > 0),
  source text not null default 'bcv',
  updated_at timestamptz not null default now()
);

alter table public.exchange_rates enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exchange_rates' and policyname = 'Lectura tasas BCV para autenticados') then
    create policy "Lectura tasas BCV para autenticados"
      on public.exchange_rates for select
      to authenticated
      using (true);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'exchange_rates' and policyname = 'Admin gestiona tasas BCV') then
    create policy "Admin gestiona tasas BCV"
      on public.exchange_rates for all
      to authenticated
      using (public.es_admin_finanzas())
      with check (public.es_admin_finanzas());
  end if;
end $$;

create or replace function public.cachear_tasa_bcv(
  p_rate_date date,
  p_usd_to_ves numeric,
  p_source text default 'bcv'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_rate_date is null or coalesce(p_usd_to_ves, 0) <= 0 then
    return;
  end if;

  insert into public.exchange_rates (rate_date, usd_to_ves, source, updated_at)
  values (p_rate_date, round(p_usd_to_ves, 4), coalesce(p_source, 'bcv'), now())
  on conflict (rate_date) do update
  set usd_to_ves = excluded.usd_to_ves,
      source = excluded.source,
      updated_at = now()
  where public.exchange_rates.source <> 'manual';
end;
$$;

-- ============================================================================
-- 2. Cuentas receptoras de la academia (Pago Móvil, Transferencias, Binance…)
-- ============================================================================
create table if not exists public.payment_accounts (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('pago_movil', 'transferencia', 'binance', 'zelle', 'efectivo', 'otro')),
  label text not null,
  bank_name text,
  account_holder text,
  rif_or_id text,
  phone_or_account text,
  instructions text,
  currency text not null default 'VES' check (currency in ('VES', 'USD')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.payment_accounts enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_accounts' and policyname = 'Lectura cuentas de pago activas para autenticados') then
    create policy "Lectura cuentas de pago activas para autenticados"
      on public.payment_accounts for select
      to authenticated
      using (is_active = true or public.puede_leer_finanzas());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_accounts' and policyname = 'Admin gestiona cuentas de pago') then
    create policy "Admin gestiona cuentas de pago"
      on public.payment_accounts for all
      to authenticated
      using (public.es_admin_finanzas())
      with check (public.es_admin_finanzas());
  end if;
end $$;

insert into public.payment_accounts (channel, label, bank_name, account_holder, rif_or_id, phone_or_account, instructions, currency, sort_order)
select * from (values
  ('pago_movil', 'Pago Móvil ZR Mecademy', 'Banesco (0134)', 'ZR Mecademy', 'J-50000000-0', '0412-8217792', 'Paga el monto exacto en Bolívares a la tasa BCV vigente y guarda el capture con el número de referencia.', 'VES', 1),
  ('transferencia', 'Cuenta Corriente Nacional', 'Banco Nacional de Crédito - BNC (0191)', 'ZR Mecademy', 'J-50000000-0', '0191-0000-00-0000000000', 'Transferencia nacional en Bolívares a tasa BCV del día.', 'VES', 2),
  ('binance', 'Binance Pay (USDT)', 'Binance', 'ZR Mecademy Oficial', 'Pay ID / Correo', 'pagos@zrmecademy.com', 'Envía USDT (1 USDT = 1 USD) y adjunta el capture con el Order ID.', 'USD', 3),
  ('efectivo', 'Taquilla / Efectivo en Sede', 'Sede ZR', 'Administración ZR', null, 'Recepción de sede', 'Entrega en administración y reporta o pide tu recibo digital.', 'USD', 4)
) as v(channel, label, bank_name, account_holder, rif_or_id, phone_or_account, instructions, currency, sort_order)
where not exists (select 1 from public.payment_accounts limit 1);

-- ============================================================================
-- 3. Perfil financiero por estudiante (cuota mensual USD + nivel estilo Cashea)
-- ============================================================================
alter table public.programs
  add column if not exists default_monthly_fee_usd numeric(10, 2) not null default 100.00;

create table if not exists public.student_billing_profiles (
  student_id uuid primary key references public.students(id) on delete cascade,
  monthly_fee_usd numeric(10, 2) not null default 100.00 check (monthly_fee_usd >= 0),
  cashea_mode_enabled boolean not null default false,
  punctuality_level integer not null default 1 check (punctuality_level between 1 and 6),
  on_time_payments_count integer not null default 0,
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.student_billing_profiles enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_billing_profiles' and policyname = 'Estudiante lee su propio perfil financiero') then
    create policy "Estudiante lee su propio perfil financiero"
      on public.student_billing_profiles for select
      to authenticated
      using (student_id = (select auth.uid()) or public.puede_leer_finanzas());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_billing_profiles' and policyname = 'Admin gestiona perfiles financieros') then
    create policy "Admin gestiona perfiles financieros"
      on public.student_billing_profiles for all
      to authenticated
      using (public.es_admin_finanzas())
      with check (public.es_admin_finanzas());
  end if;
end $$;

-- ============================================================================
-- 4. Estado de cuenta mensual / cargos por estudiante
-- ============================================================================
create table if not exists public.student_charges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  period_month text not null,
  charge_type text not null default 'mensualidad'
    check (charge_type in ('mensualidad', 'inscripcion', 'herramientas', 'cuota_cashea', 'otro')),
  concept text not null,
  amount_usd numeric(10, 2) not null check (amount_usd >= 0),
  paid_usd numeric(10, 2) not null default 0 check (paid_usd >= 0),
  due_date date,
  installment_number integer,
  total_installments integer,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'abonado', 'pagado', 'anulado')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_charges_student_period
  on public.student_charges (student_id, period_month);

alter table public.student_charges enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_charges' and policyname = 'Estudiante lee sus propios cargos') then
    create policy "Estudiante lee sus propios cargos"
      on public.student_charges for select
      to authenticated
      using (student_id = (select auth.uid()) or public.puede_leer_finanzas());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'student_charges' and policyname = 'Admin gestiona cargos de estudiantes') then
    create policy "Admin gestiona cargos de estudiantes"
      on public.student_charges for all
      to authenticated
      using (public.es_admin_finanzas())
      with check (public.es_admin_finanzas());
  end if;
end $$;

-- ============================================================================
-- 5. Reportes de pago y abonos (con capture, banco nacional y tasa BCV)
-- ============================================================================
create table if not exists public.payment_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  charge_id uuid references public.student_charges(id) on delete set null,
  period_month text not null,
  payment_type text not null default 'mensualidad'
    check (payment_type in ('mensualidad', 'inscripcion', 'herramientas', 'otro')),
  concept text,
  payment_channel text not null
    check (payment_channel in ('pago_movil', 'transferencia', 'binance', 'zelle', 'efectivo', 'otro')),
  destination_account_id uuid references public.payment_accounts(id) on delete set null,
  destination_account_label text,
  origin_bank text,
  reference_number text,
  payment_date date not null,
  bcv_rate_applied numeric(12, 4) not null check (bcv_rate_applied > 0),
  original_currency text not null default 'VES' check (original_currency in ('VES', 'USD')),
  reported_amount_ves numeric(14, 2) not null default 0,
  reported_amount_usd numeric(10, 2) not null default 0,
  approved_amount_ves numeric(14, 2),
  approved_amount_usd numeric(10, 2),
  receipt_path text,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'aprobado', 'rechazado')),
  rejection_reason text,
  admin_notes text,
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_reports_status_created
  on public.payment_reports (status, created_at desc);

create index if not exists idx_payment_reports_student
  on public.payment_reports (student_id, created_at desc);

alter table public.payment_reports enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_reports' and policyname = 'Estudiante lee sus reportes de pago') then
    create policy "Estudiante lee sus reportes de pago"
      on public.payment_reports for select
      to authenticated
      using (student_id = (select auth.uid()) or public.puede_leer_finanzas());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_reports' and policyname = 'Estudiante crea su propio reporte de pago') then
    create policy "Estudiante crea su propio reporte de pago"
      on public.payment_reports for insert
      to authenticated
      with check (
        (student_id = (select auth.uid()) and status = 'pendiente')
        or public.es_admin_finanzas()
      );
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_reports' and policyname = 'Admin gestiona todos los reportes de pago') then
    create policy "Admin gestiona todos los reportes de pago"
      on public.payment_reports for update
      to authenticated
      using (public.es_admin_finanzas())
      with check (public.es_admin_finanzas());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_reports' and policyname = 'Admin elimina reportes de pago invalidos') then
    create policy "Admin elimina reportes de pago invalidos"
      on public.payment_reports for delete
      to authenticated
      using (public.es_admin_finanzas());
  end if;
end $$;

-- ============================================================================
-- 6. Bucket privado de Supabase Storage para captures de pago
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('comprobantes-pago', 'comprobantes-pago', false)
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Estudiante sube su capture de pago') then
    create policy "Estudiante sube su capture de pago"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'comprobantes-pago'
        and (
          split_part(name, '/', 1) = (select auth.uid())::text
          or public.es_admin_finanzas()
        )
      );
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Estudiante o admin lee capture de pago') then
    create policy "Estudiante o admin lee capture de pago"
      on storage.objects for select
      to authenticated
      using (
        bucket_id = 'comprobantes-pago'
        and (
          split_part(name, '/', 1) = (select auth.uid())::text
          or public.puede_leer_finanzas()
        )
      );
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Admin actualiza capture de pago') then
    create policy "Admin actualiza capture de pago"
      on storage.objects for update
      to authenticated
      using (bucket_id = 'comprobantes-pago' and public.es_admin_finanzas())
      with check (bucket_id = 'comprobantes-pago' and public.es_admin_finanzas());
  end if;
end $$;

-- ============================================================================
-- 7. RPCs transaccionales: aprobar pago, observar pago y activar plan Cashea
-- ============================================================================
create or replace function public.aprobar_reporte_pago(
  p_report_id uuid,
  p_approved_usd numeric,
  p_approved_ves numeric,
  p_bcv_rate numeric,
  p_admin_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rep public.payment_reports%rowtype;
  v_restante numeric := round(coalesce(p_approved_usd, 0), 2);
  v_cargo record;
  v_aplicar numeric;
  v_deuda_mes numeric;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  if not public.es_admin_finanzas() then
    raise exception 'Solo Administración puede aprobar pagos.';
  end if;

  select * into v_rep from public.payment_reports where id = p_report_id for update;
  if not found then
    raise exception 'Reporte de pago no encontrado.';
  end if;
  if v_rep.status = 'aprobado' then
    raise exception 'Este pago ya fue aprobado anteriormente.';
  end if;

  if v_rep.payment_type = 'mensualidad' and v_rep.charge_id is null then
    if not exists (
      select 1 from public.student_charges
      where student_id = v_rep.student_id
        and period_month = v_rep.period_month
        and charge_type in ('mensualidad', 'cuota_cashea')
        and status <> 'anulado'
    ) then
      insert into public.student_charges (
        student_id, period_month, charge_type, concept, amount_usd, due_date, created_by
      )
      select
        v_rep.student_id,
        v_rep.period_month,
        'mensualidad',
        'Mensualidad ' || v_rep.period_month,
        coalesce(bp.monthly_fee_usd, 100.00),
        (v_rep.period_month || '-15')::date,
        v_uid
      from public.students s
      left join public.student_billing_profiles bp on bp.student_id = s.id
      where s.id = v_rep.student_id;
    end if;
  end if;

  if v_rep.charge_id is not null and v_restante > 0 then
    for v_cargo in
      select * from public.student_charges
      where id = v_rep.charge_id and status not in ('pagado', 'anulado')
      for update
    loop
      v_aplicar := least(v_restante, greatest(0, v_cargo.amount_usd - v_cargo.paid_usd));
      update public.student_charges
      set paid_usd = round(paid_usd + v_aplicar, 2),
          status = case when round(paid_usd + v_aplicar, 2) >= amount_usd then 'pagado' else 'abonado' end,
          updated_at = now()
      where id = v_cargo.id;
      v_restante := round(v_restante - v_aplicar, 2);
    end loop;
  end if;

  if v_restante > 0 then
    for v_cargo in
      select * from public.student_charges
      where student_id = v_rep.student_id
        and status in ('pendiente', 'abonado')
      order by period_month asc, due_date asc nulls last, created_at asc
      for update
    loop
      exit when v_restante <= 0;
      v_aplicar := least(v_restante, greatest(0, v_cargo.amount_usd - v_cargo.paid_usd));
      if v_aplicar > 0 then
        update public.student_charges
        set paid_usd = round(paid_usd + v_aplicar, 2),
            status = case when round(paid_usd + v_aplicar, 2) >= amount_usd then 'pagado' else 'abonado' end,
            updated_at = now()
        where id = v_cargo.id;
        v_restante := round(v_restante - v_aplicar, 2);
      end if;
    end loop;
  end if;

  update public.payment_reports
  set status = 'aprobado',
      approved_amount_usd = round(p_approved_usd, 2),
      approved_amount_ves = round(p_approved_ves, 2),
      bcv_rate_applied = p_bcv_rate,
      admin_notes = coalesce(p_admin_notes, admin_notes),
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_report_id;

  insert into public.student_billing_profiles (student_id, monthly_fee_usd, punctuality_level, on_time_payments_count)
  values (v_rep.student_id, 100.00, 1, 1)
  on conflict (student_id) do update
  set on_time_payments_count = public.student_billing_profiles.on_time_payments_count + 1,
      punctuality_level = least(6, 1 + ((public.student_billing_profiles.on_time_payments_count + 1) / 3)),
      updated_at = now();

  select coalesce(sum(greatest(0, amount_usd - paid_usd)), 0)
  into v_deuda_mes
  from public.student_charges
  where student_id = v_rep.student_id
    and status in ('pendiente', 'abonado');

  if v_deuda_mes <= 0.01 then
    update public.students
    set payment_status = 'solvente',
        payment_pending_until = null
    where id = v_rep.student_id;
  end if;

  insert into public.notifications (profile_id, type, title, body, payload)
  values (
    v_rep.student_id,
    'recordatorio_pago',
    'Pago aprobado ($' || to_char(round(p_approved_usd, 2), 'FM999990.00') || ')',
    case
      when v_deuda_mes <= 0.01 then 'Tu pago fue validado por administración. Estás solvente y al día.'
      else 'Tu abono fue validado. Saldo restante pendiente: $' || to_char(round(v_deuda_mes, 2), 'FM999990.00') || '.'
    end,
    jsonb_build_object('report_id', p_report_id, 'remaining_usd', round(v_deuda_mes, 2))
  );

  return jsonb_build_object(
    'ok', true,
    'remaining_usd', round(v_deuda_mes, 2),
    'solvente', (v_deuda_mes <= 0.01)
  );
end;
$$;

create or replace function public.rechazar_reporte_pago(
  p_report_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rep public.payment_reports%rowtype;
begin
  if v_uid is null or not public.es_admin_finanzas() then
    raise exception 'Solo Administración puede revisar reportes de pago.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Indica el motivo de observación.';
  end if;

  select * into v_rep from public.payment_reports where id = p_report_id for update;
  if not found then
    raise exception 'Reporte no encontrado.';
  end if;

  update public.payment_reports
  set status = 'rechazado',
      rejection_reason = trim(p_reason),
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_report_id;

  insert into public.notifications (profile_id, type, title, body, payload)
  values (
    v_rep.student_id,
    'recordatorio_pago',
    'Pago observado por Administración',
    'Motivo: ' || trim(p_reason) || '. Entra a Mis Pagos para enviar el comprobante corregido.',
    jsonb_build_object('report_id', p_report_id, 'rejected', true)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.activar_plan_cashea_mes(
  p_student_id uuid,
  p_period_month text,
  p_mas_cuotas boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lvl int := 1;
  v_fee numeric := 100.00;
  v_pct_inicial numeric := 50;
  v_num_cuotas int := 2;
  v_inicial numeric;
  v_resto numeric;
  v_cuota numeric;
  v_ultima_cuota numeric;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_cargo_existente record;
  i int;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;
  if v_uid <> p_student_id and not public.es_admin_finanzas() then
    raise exception 'No autorizado para modificar el plan de este estudiante.';
  end if;

  select coalesce(punctuality_level, 1), coalesce(monthly_fee_usd, 100.00)
  into v_lvl, v_fee
  from public.student_billing_profiles
  where student_id = p_student_id;

  if not found then
    v_lvl := 1;
    v_fee := 100.00;
    insert into public.student_billing_profiles (student_id, monthly_fee_usd, cashea_mode_enabled, punctuality_level)
    values (p_student_id, v_fee, true, 1)
    on conflict (student_id) do update set cashea_mode_enabled = true;
  else
    update public.student_billing_profiles
    set cashea_mode_enabled = true, updated_at = now()
    where student_id = p_student_id;
  end if;

  if exists (
    select 1 from public.student_charges
    where student_id = p_student_id
      and period_month = p_period_month
      and charge_type = 'cuota_cashea'
      and status <> 'anulado'
  ) then
    raise exception 'Ya tienes activo tu plan de cuotas Cashea para el periodo %.', p_period_month;
  end if;

  for v_cargo_existente in
    select * from public.student_charges
    where student_id = p_student_id
      and period_month = p_period_month
      and charge_type = 'mensualidad'
      and status <> 'anulado'
    for update
  loop
    if v_cargo_existente.paid_usd > 0 then
      raise exception 'Este mes ya tiene abonos registrados sobre la mensualidad regular.';
    end if;
    v_fee := v_cargo_existente.amount_usd;
    update public.student_charges
    set status = 'anulado', updated_at = now()
    where id = v_cargo_existente.id;
  end loop;

  v_pct_inicial := case v_lvl
    when 1 then 50
    when 2 then 45
    when 3 then 40
    when 4 then 35
    when 5 then 25
    else 20
  end;

  v_num_cuotas := case
    when v_lvl >= 4 and p_mas_cuotas then 3
    when v_lvl >= 4 then 3
    else 2
  end;

  v_inicial := round(v_fee * (v_pct_inicial / 100.0), 2);
  v_resto := greatest(0, round(v_fee - v_inicial, 2));
  v_cuota := round(v_resto / v_num_cuotas, 2);
  v_ultima_cuota := greatest(0, round(v_resto - (v_cuota * (v_num_cuotas - 1)), 2));

  insert into public.student_charges (
    student_id, period_month, charge_type, concept, amount_usd, due_date,
    installment_number, total_installments, created_by
  ) values (
    p_student_id, p_period_month, 'cuota_cashea',
    'Inicial Cashea (' || v_pct_inicial::int || '%) · ' || p_period_month,
    v_inicial, v_hoy, 0, v_num_cuotas, v_uid
  );

  for i in 1..v_num_cuotas loop
    insert into public.student_charges (
      student_id, period_month, charge_type, concept, amount_usd, due_date,
      installment_number, total_installments, created_by
    ) values (
      p_student_id, p_period_month, 'cuota_cashea',
      'Cuota Cashea ' || i || '/' || v_num_cuotas || ' (0% interés) · ' || p_period_month,
      case when i = v_num_cuotas then v_ultima_cuota else v_cuota end,
      v_hoy + (i * 14), i, v_num_cuotas, v_uid
    );
  end loop;

  return jsonb_build_object(
    'ok', true,
    'nivel', v_lvl,
    'inicial_usd', v_inicial,
    'cuotas', v_num_cuotas,
    'monto_cuota_usd', v_cuota
  );
end;
$$;

-- ============================================================================
-- 8. Configuración y motor automático de alertas del mes
-- ============================================================================
insert into public.system_config (key, value, description, is_public) values
  ('finanzas.mensualidad_default_usd', '100'::jsonb, 'Monto mensual base en USD por defecto para nuevos estudiantes.', true),
  ('finanzas.dia_bloqueo_automatico', '0'::jsonb, 'Día del mes siguiente para bloquear automáticamente a no_solvente (0 = bloqueo con 1 clic por Administración; ej. 5 = día 5 automático).', true)
on conflict (key) do nothing;

create or replace function public.fn_ciclo_recordatorios_mensualidad()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_dia int := extract(day from v_hoy)::int;
  v_ultimo_dia int := extract(day from (date_trunc('month', v_hoy) + interval '1 month - 1 day'))::int;
  v_periodo text := to_char(v_hoy, 'YYYY-MM');
  v_periodo_anterior text := to_char(v_hoy - interval '1 month', 'YYYY-MM');
  v_dia_bloqueo int := 0;
  v_titulo text;
  v_cuerpo_prefijo text;
begin
  select coalesce((value #>> '{}')::int, 0)
  into v_dia_bloqueo
  from public.system_config
  where key = 'finanzas.dia_bloqueo_automatico';

  if v_dia_bloqueo > 0 and v_dia = v_dia_bloqueo then
    update public.students s
    set payment_status = 'no_solvente'
    where s.payment_status <> 'no_solvente'
      and exists (
        select 1 from public.student_charges c
        where c.student_id = s.id
          and c.period_month <= v_periodo_anterior
          and c.status in ('pendiente', 'abonado')
          and (c.amount_usd - c.paid_usd) > 0.01
      );
  end if;

  if v_dia = 15 then
    v_titulo := 'Recordatorio de quincena: mensualidad del mes';
    v_cuerpo_prefijo := 'Hola, te recordamos que tienes un saldo pendiente de ';
  elsif v_dia in (20, 25) then
    v_titulo := 'Advertencia: evita el bloqueo de tu plataforma';
    v_cuerpo_prefijo := 'Tu pago del mes sigue pendiente por ';
  elsif v_dia = v_ultimo_dia then
    v_titulo := 'Último aviso del mes: cuenta en riesgo de bloqueo';
    v_cuerpo_prefijo := 'Hoy cierra el mes y aún presentas un saldo vencido de ';
  else
    return;
  end if;

  insert into public.notifications (profile_id, type, title, body, payload)
  select
    c.student_id,
    'recordatorio_pago',
    v_titulo,
    v_cuerpo_prefijo || '$' || to_char(round(sum(c.amount_usd - c.paid_usd), 2), 'FM999990.00')
      || '. Entra a Mis Pagos para ver el monto en Bs. BCV y reportar tu capture.',
    jsonb_build_object('period_month', v_periodo, 'day', v_dia)
  from public.student_charges c
  where c.period_month <= v_periodo
    and c.status in ('pendiente', 'abonado')
    and (c.amount_usd - c.paid_usd) > 0.01
  group by c.student_id;
end;
$$;

revoke execute on function public.fn_ciclo_recordatorios_mensualidad() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'ciclo-recordatorios-mensualidad-zr',
      '30 13 * * *',
      $cron$ select public.fn_ciclo_recordatorios_mensualidad(); $cron$
    );
  end if;
exception when others then
  null;
end $$;

grant select, insert, update, delete on public.exchange_rates to authenticated;
grant select, insert, update, delete on public.payment_accounts to authenticated;
grant select, insert, update, delete on public.student_billing_profiles to authenticated;
grant select, insert, update, delete on public.student_charges to authenticated;
grant select, insert, update, delete on public.payment_reports to authenticated;
