-- =============================================================================
-- 256_cierre_zrcash_academia_calendario_permisos.sql
--
-- 1. Depuración completa de permisos de modificación (multi-rol profile_roles +
--    acceso completo de Dirección Académica y super_admin a sedes, salones,
--    programas, módulos, cohortes y calendario, más precio mensual para Admin).
-- 2. Creación completa de Programas largos o Cursos cortos, reordenamiento
--    atómico de Módulos y cierre automático de estado en Dudas respondidas.
-- 3. Motor interactivo de Calendario de Módulos: Autoplanificar corte completo,
--    Estirar/Acortar, Mover en cadena, Picar (dividir por vacaciones) y Unir.
-- 4. Cierre de lógica trasera ZR Cash: generación masiva/automática de cargos
--    del mes por precio de programa, bloqueo de referencias duplicadas, saldo a
--    favor (crédito), folio de recibo digital y penalización de nivel por mora.
-- =============================================================================

-- ============================================================================
-- 1. FUNCIONES DE PERMISOS CON SOPORTE MULTI-ROL (profiles + profile_roles)
-- ============================================================================
create or replace function public.es_super_activo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin'
  )
  or exists (
    select 1 from public.profile_roles pr
    where pr.profile_id = (select auth.uid()) and pr.role = 'super_admin'
  );
$$;

create or replace function public.es_academico_activo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('direccion_academica', 'super_admin')
  )
  or exists (
    select 1 from public.profile_roles pr
    where pr.profile_id = (select auth.uid()) and pr.role in ('direccion_academica', 'super_admin')
  );
$$;

-- Actualizar is_academico() para contemplar también cuentas multi-rol
create or replace function public.is_academico()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_academico_activo();
$$;

-- Salones (rooms): Dirección Académica y super_admin pueden crear, editar y quitar salones y talleres
drop policy if exists "super: gestionar salones" on public.rooms;
drop policy if exists "academico: gestionar salones" on public.rooms;
create policy "academico: gestionar salones"
  on public.rooms for all
  to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

-- Sedes: Dirección Académica y super_admin pueden ver todas y gestionarlas
drop policy if exists "todos: leer sedes activas" on public.sedes;
create policy "todos: leer sedes activas"
  on public.sedes for select
  to authenticated
  using (activa or public.es_academico_activo());

drop policy if exists "super: gestionar sedes" on public.sedes;
drop policy if exists "academico: gestionar sedes" on public.sedes;
create policy "academico: gestionar sedes"
  on public.sedes for all
  to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

-- Programas: Dirección Académica y super_admin gestionan currículo; Admin Finanzas puede actualizar precio base
drop policy if exists "super: escribir programas" on public.programs;
drop policy if exists "academico o finanzas: escribir programas" on public.programs;
create policy "academico o finanzas: escribir programas"
  on public.programs for all
  to authenticated
  using (public.es_academico_activo() or public.es_admin_finanzas())
  with check (public.es_academico_activo() or public.es_admin_finanzas());

-- Cohortes: asegurar que Dirección Académica y super_admin siempre puedan modificar y crear sin trabas de sede vacía
drop policy if exists "academico: gestionar todas las cohortes" on public.cohorts;
create policy "academico: gestionar todas las cohortes"
  on public.cohorts for all
  to authenticated
  using (public.es_academico_activo())
  with check (public.es_academico_activo());

-- ============================================================================
-- 2. CREACIÓN DE PROGRAMAS COMPLETOS, REORDENAMIENTO DE MÓDULOS Y DUDAS
-- ============================================================================

-- Permitir a Dirección Académica y super_admin usar crear_sede_con_programa
create or replace function public.crear_sede_con_programa(
  p_nombre_sede text,
  p_siglas text,
  p_nombre_programa text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sede_id     uuid;
  v_programa_id uuid;
  v_origen_id   uuid;
begin
  if not public.es_academico_activo() then
    raise exception 'Solo Dirección Académica o super_admin pueden crear sedes y programas.';
  end if;

  insert into public.sedes (nombre)
  values (trim(p_nombre_sede))
  on conflict (nombre) do update set activa = true
  returning id into v_sede_id;

  insert into public.programs (name, siglas, sede_id, tipo, total_modules, total_duration_months)
  values (trim(p_nombre_programa), upper(trim(p_siglas)), v_sede_id, 'programa', 14, 18)
  returning id into v_programa_id;

  select id into v_origen_id
  from public.programs
  where id <> v_programa_id and tipo = 'programa'
  order by created_at asc
  limit 1;

  if v_origen_id is not null then
    insert into public.modules (program_id, order_index, name, description, resumen_largo, duration_weeks, inces_homologado)
    select v_programa_id, order_index, name, description, resumen_largo, duration_weeks, inces_homologado
    from public.modules
    where program_id = v_origen_id
    order by order_index;
  end if;

  return v_programa_id;
end;
$$;

-- Crear un Programa completo o Curso corto en una sede existente, eligiendo si clona módulos o nace limpio
create or replace function public.crear_programa_academico(
  p_nombre text,
  p_siglas text,
  p_sede_id uuid,
  p_tipo text default 'programa',
  p_clonar_de uuid default null,
  p_mensualidad_usd numeric default 100.00,
  p_semanas_curso int default 8,
  p_descripcion text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prog_id uuid;
  v_total_mods int := 0;
begin
  if not public.es_academico_activo() then
    raise exception 'Solo Dirección Académica o super_admin pueden crear programas.';
  end if;
  if coalesce(trim(p_nombre), '') = '' then
    raise exception 'Escribe el nombre del programa.';
  end if;
  -- Debe coincidir con el CHECK real de programs.siglas (^[A-Z]{3,5}$); si no,
  -- 2 o 6 letras pasaban aquí y reventaban después con un error técnico.
  if trim(upper(coalesce(p_siglas, ''))) !~ '^[A-Z]{3,5}$' then
    raise exception 'Las siglas deben tener entre 3 y 5 letras (ej. PTMA, ELEC).';
  end if;

  if p_tipo = 'curso' then
    insert into public.programs (
      name, siglas, sede_id, tipo, total_modules, total_duration_months, default_monthly_fee_usd
    ) values (
      trim(p_nombre), upper(trim(p_siglas)), p_sede_id, 'curso',
      1, greatest(1, ceil(greatest(1, coalesce(p_semanas_curso, 4)) / 4.0)::int),
      greatest(0, coalesce(p_mensualidad_usd, 50.00))
    )
    returning id into v_prog_id;

    insert into public.modules (program_id, order_index, name, description, duration_weeks, inces_homologado)
    values (
      v_prog_id, 1, trim(p_nombre),
      nullif(trim(coalesce(p_descripcion, '')), ''),
      greatest(1, coalesce(p_semanas_curso, 4)),
      false
    );

    return v_prog_id;
  end if;

  insert into public.programs (
    name, siglas, sede_id, tipo, total_modules, total_duration_months, default_monthly_fee_usd
  ) values (
    trim(p_nombre), upper(trim(p_siglas)), p_sede_id, 'programa',
    1, 12, greatest(0, coalesce(p_mensualidad_usd, 100.00))
  )
  returning id into v_prog_id;

  if p_clonar_de is not null then
    insert into public.modules (program_id, order_index, name, description, resumen_largo, duration_weeks, inces_homologado)
    select v_prog_id, order_index, name, description, resumen_largo, duration_weeks, inces_homologado
    from public.modules
    where program_id = p_clonar_de
    order by order_index;

    select count(*) into v_total_mods from public.modules where program_id = v_prog_id;
    if v_total_mods > 0 then
      update public.programs
      set total_modules = v_total_mods,
          total_duration_months = greatest(1, v_total_mods)
      where id = v_prog_id;
    end if;
  end if;

  return v_prog_id;
end;
$$;

-- Reordenamiento atómico de módulos sin chocar con UNIQUE (program_id, order_index)
create or replace function public.reordenar_modulo_programa(
  p_nombre_modulo text,
  p_direccion text, -- 'subir' | 'bajar'
  p_program_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prog record;
  v_actual record;
  v_vecino record;
  v_movidos int := 0;
begin
  if not public.es_academico_activo() then
    raise exception 'Solo Dirección Académica o super_admin pueden reordenar módulos.';
  end if;

  for v_prog in
    select id from public.programs
    where (p_program_id is null or id = p_program_id)
  loop
    select id, order_index into v_actual
    from public.modules
    where program_id = v_prog.id and name = p_nombre_modulo
    limit 1;

    if v_actual.id is not null then
      if p_direccion = 'subir' then
        select id, order_index into v_vecino
        from public.modules
        where program_id = v_prog.id and order_index < v_actual.order_index
        order by order_index desc
        limit 1;
      else
        select id, order_index into v_vecino
        from public.modules
        where program_id = v_prog.id and order_index > v_actual.order_index
        order by order_index asc
        limit 1;
      end if;

      if v_vecino.id is not null then
        update public.modules set order_index = -99999 where id = v_actual.id;
        update public.modules set order_index = v_actual.order_index where id = v_vecino.id;
        update public.modules set order_index = v_vecino.order_index where id = v_actual.id;
        v_movidos := v_movidos + 1;
      end if;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'movidos', v_movidos);
end;
$$;

-- Dudas: al insertar una respuesta de staff, limpiar oficial previa si la nueva es oficial
-- y pasar automáticamente la duda de 'abierta' a 'respondida' para que baje el contador de /hoy.
create or replace function public.fn_before_insert_doubt_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_official then
    update public.doubt_responses
    set is_official = false
    where doubt_id = new.doubt_id and is_official = true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_before_insert_doubt_response on public.doubt_responses;
create trigger trg_before_insert_doubt_response
  before insert on public.doubt_responses
  for each row execute function public.fn_before_insert_doubt_response();

create or replace function public.fn_after_insert_doubt_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_es_staff boolean;
begin
  select exists (
    select 1 from public.profiles p
    where p.id = new.responder_id
      and p.role in ('profesor', 'direccion_academica', 'super_admin', 'admin')
  ) into v_es_staff;

  if v_es_staff then
    update public.doubts
    set status = 'respondida'
    where id = new.doubt_id and status = 'abierta';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_after_insert_doubt_response on public.doubt_responses;
create trigger trg_after_insert_doubt_response
  after insert on public.doubt_responses
  for each row execute function public.fn_after_insert_doubt_response();

-- ============================================================================
-- 3. MOTOR COMPLETO DEL CALENDARIO DE MÓDULOS:
--    Autoplanificar corte, Estirar/Acortar, Mover, Picar (vacaciones) y Unir
-- ============================================================================

create or replace function public.fn_autoplanificar_cohorte(
  p_cohort_id uuid,
  p_fecha_inicio date default null,
  p_module_ids uuid[] default null,
  p_reemplazar boolean default false,
  p_semanas_por_modulo int default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coh public.cohorts%rowtype;
  v_cursor date;
  v_fin date;
  v_dow int;
  v_dias smallint[];
  v_mod record;
  v_semanas int;
  v_insertados int := 0;
begin
  if not public.es_academico_activo() then
    raise exception 'Solo Dirección Académica o super_admin pueden planificar el calendario.';
  end if;

  select * into v_coh from public.cohorts where id = p_cohort_id;
  if not found then
    raise exception 'Corte no encontrado.';
  end if;

  if p_reemplazar then
    delete from public.cohort_module_calendar
    where cohort_id = p_cohort_id and coalesce(modalidad, 'presencial') = 'presencial';
  end if;

  v_dias := coalesce(v_coh.class_weekdays, array[6]::smallint[]);
  if array_length(v_dias, 1) is null then
    v_dias := array[6]::smallint[];
  end if;

  -- Punto de partida: p_fecha_inicio, o el día siguiente al último tramo presencial, o start_date del corte
  if p_fecha_inicio is not null then
    v_cursor := p_fecha_inicio;
  else
    select max(end_date) + 7 into v_cursor
    from public.cohort_module_calendar
    where cohort_id = p_cohort_id and coalesce(modalidad, 'presencial') = 'presencial';

    if v_cursor is null then
      v_cursor := coalesce(v_coh.start_date, (now() at time zone 'America/Caracas')::date);
    end if;
  end if;

  -- Alinear v_cursor al próximo día de clase válido de ese corte
  for i in 0..6 loop
    v_dow := extract(dow from v_cursor)::int;
    exit when v_dow = any(v_dias);
    v_cursor := v_cursor + 1;
  end loop;

  for v_mod in
    select m.id, m.name, m.order_index, greatest(1, coalesce(m.duration_weeks, 4)) as semanas
    from public.modules m
    where m.program_id = v_coh.program_id
      and (p_module_ids is null or m.id = any(p_module_ids))
      and not exists (
        select 1 from public.cohort_module_calendar k
        where k.cohort_id = p_cohort_id and k.module_id = m.id
      )
    order by m.order_index asc
  loop
    v_semanas := coalesce(nullif(p_semanas_por_modulo, 0), v_mod.semanas);
    v_fin := v_cursor + ((v_semanas - 1) * 7);

    insert into public.cohort_module_calendar (cohort_id, module_id, start_date, end_date, modalidad)
    values (p_cohort_id, v_mod.id, v_cursor, v_fin, 'presencial');

    v_insertados := v_insertados + 1;
    v_cursor := v_fin + 7;
  end loop;

  perform public.fn_aplicar_calendario_cohorte(p_cohort_id);

  return jsonb_build_object('ok', true, 'tramos_creados', v_insertados);
end;
$$;

create or replace function public.fn_editar_tramo_calendario(
  p_tramo_id uuid,
  p_accion text,               -- 'estirar' | 'mover' | 'picar' | 'unir'
  p_semanas_delta int default 0,
  p_fecha_corte date default null,
  p_semanas_pausa int default 1,
  p_encadenar boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t record;
  v_sig record;
  v_nuevo_fin date;
  v_nuevo_ini date;
  v_dias_delta int;
  v_fin_parte1 date;
  v_ini_parte2 date;
  v_fin_parte2 date;
  v_gap_dias int;
begin
  if not public.es_academico_activo() then
    raise exception 'Solo Dirección Académica o super_admin pueden editar tiempos del calendario.';
  end if;

  select * into v_t from public.cohort_module_calendar where id = p_tramo_id for update;
  if not found then
    raise exception 'Tramo de calendario no encontrado.';
  end if;

  -- 1) ESTIRAR o ENCOGER duración del tramo (±N semanas)
  if p_accion = 'estirar' then
    if p_semanas_delta = 0 then
      return jsonb_build_object('ok', true);
    end if;
    v_dias_delta := p_semanas_delta * 7;
    v_nuevo_fin := v_t.end_date + v_dias_delta;
    if v_nuevo_fin < v_t.start_date then
      raise exception 'El tramo debe durar al menos 1 semana.';
    end if;

    update public.cohort_module_calendar
    set end_date = v_nuevo_fin
    where id = p_tramo_id;

    if p_encadenar and coalesce(v_t.modalidad, 'presencial') = 'presencial' then
      update public.cohort_module_calendar
      set start_date = start_date + v_dias_delta,
          end_date   = end_date + v_dias_delta
      where cohort_id = v_t.cohort_id
        and id <> p_tramo_id
        and coalesce(modalidad, 'presencial') = 'presencial'
        and start_date > v_t.start_date;
    end if;

  -- 2) MOVER el tramo completo hacia adelante o atrás (±N semanas)
  elsif p_accion = 'mover' then
    if p_semanas_delta = 0 then
      return jsonb_build_object('ok', true);
    end if;
    v_dias_delta := p_semanas_delta * 7;
    v_nuevo_ini := v_t.start_date + v_dias_delta;
    v_nuevo_fin := v_t.end_date + v_dias_delta;

    update public.cohort_module_calendar
    set start_date = v_nuevo_ini,
        end_date   = v_nuevo_fin
    where id = p_tramo_id;

    if p_encadenar and coalesce(v_t.modalidad, 'presencial') = 'presencial' then
      update public.cohort_module_calendar
      set start_date = start_date + v_dias_delta,
          end_date   = end_date + v_dias_delta
      where cohort_id = v_t.cohort_id
        and id <> p_tramo_id
        and coalesce(modalidad, 'presencial') = 'presencial'
        and start_date > v_t.start_date;
    end if;

  -- 3) PICAR / DIVIDIR un tramo en 2 partes insertando N semanas libres (ej. vacaciones)
  elsif p_accion = 'picar' then
    if p_fecha_corte is null then
      raise exception 'Elige la fecha desde donde comienza la pausa o división.';
    end if;
    if p_fecha_corte <= v_t.start_date or p_fecha_corte > v_t.end_date then
      raise exception 'La fecha de corte debe estar entre la segunda semana y el final del tramo (% a %).', v_t.start_date + 7, v_t.end_date;
    end if;

    v_dias_delta := greatest(1, coalesce(p_semanas_pausa, 1)) * 7;
    v_fin_parte1 := p_fecha_corte - 7;
    if v_fin_parte1 < v_t.start_date then
      v_fin_parte1 := v_t.start_date;
    end if;
    v_ini_parte2 := p_fecha_corte + v_dias_delta;
    v_fin_parte2 := v_t.end_date + v_dias_delta;

    -- Desplazar primero los tramos posteriores si encadena
    if p_encadenar and coalesce(v_t.modalidad, 'presencial') = 'presencial' then
      update public.cohort_module_calendar
      set start_date = start_date + v_dias_delta,
          end_date   = end_date + v_dias_delta
      where cohort_id = v_t.cohort_id
        and id <> p_tramo_id
        and coalesce(modalidad, 'presencial') = 'presencial'
        and start_date > v_t.start_date;
    end if;

    -- Acortar primera mitad
    update public.cohort_module_calendar
    set end_date = v_fin_parte1
    where id = p_tramo_id;

    -- Insertar segunda mitad tras las semanas de pausa conservando las semanas restantes
    insert into public.cohort_module_calendar (cohort_id, module_id, start_date, end_date, modalidad)
    values (v_t.cohort_id, v_t.module_id, v_ini_parte2, v_fin_parte2, coalesce(v_t.modalidad, 'presencial'));

  -- 4) UNIR dos tramos consecutivos del mismo módulo eliminando la pausa intermedia
  elsif p_accion = 'unir' then
    select * into v_sig
    from public.cohort_module_calendar
    where cohort_id = v_t.cohort_id
      and module_id = v_t.module_id
      and id <> p_tramo_id
      and start_date > v_t.start_date
    order by start_date asc
    limit 1
    for update;

    if not found then
      raise exception 'No hay un segundo tramo posterior de este mismo módulo para unir.';
    end if;

    v_gap_dias := greatest(0, (v_sig.start_date - v_t.end_date) - 7);

    update public.cohort_module_calendar
    set end_date = v_sig.end_date - v_gap_dias
    where id = p_tramo_id;

    delete from public.cohort_module_calendar where id = v_sig.id;

    if p_encadenar and v_gap_dias > 0 and coalesce(v_t.modalidad, 'presencial') = 'presencial' then
      update public.cohort_module_calendar
      set start_date = start_date - v_gap_dias,
          end_date   = end_date - v_gap_dias
      where cohort_id = v_t.cohort_id
        and id <> p_tramo_id
        and coalesce(modalidad, 'presencial') = 'presencial'
        and start_date > v_sig.start_date;
    end if;
  else
    raise exception 'Acción de calendario no válida: %', p_accion;
  end if;

  perform public.fn_aplicar_calendario_cohorte(v_t.cohort_id);
  select start_date, end_date into v_nuevo_ini, v_nuevo_fin
  from public.cohort_module_calendar where id = p_tramo_id;
  return jsonb_build_object('ok', true, 'start_date', v_nuevo_ini, 'end_date', v_nuevo_fin);
end;
$$;

-- Actualizar validación de publicación de examen para soportar banco aleatorio (questions_per_attempt)
create or replace function public.fn_validate_exam_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_sum numeric;
  v_min_pts numeric;
  v_max_pts numeric;
begin
  if new.status = 'habilitado' and old.status = 'oculto' then
    select count(*), coalesce(sum(points), 0), min(points), max(points)
      into v_count, v_sum, v_min_pts, v_max_pts
    from public.exam_questions where exam_id = new.id;

    if v_count = 0 then
      raise exception 'No se puede publicar un examen sin preguntas.';
    end if;

    if new.questions_per_attempt is not null and new.questions_per_attempt < v_count then
      if new.questions_per_attempt < 1 then
        raise exception 'La cantidad de preguntas por intento debe ser al menos 1.';
      end if;
      if v_min_pts <> v_max_pts then
        raise exception 'Para sortear % preguntas de un banco de %, todas las preguntas deben valer la misma cantidad de puntos.',
          new.questions_per_attempt, v_count;
      end if;
      if round(v_min_pts * new.questions_per_attempt, 2) <> round(new.max_score, 2) then
        raise exception 'Con % preguntas sorteadas de % pts cada una, cada intento suma % pts y debe coincidir con el puntaje máximo (%).',
          new.questions_per_attempt, v_min_pts, round(v_min_pts * new.questions_per_attempt, 2), new.max_score;
      end if;
    elsif v_sum <> new.max_score then
      raise exception
        'La suma de los puntos de las preguntas (%) no coincide con el puntaje máximo del examen (%).',
        v_sum, new.max_score;
    end if;

    new.published_at := now();
  end if;
  return new;
end;
$$;

-- Actualizar fn_submit_expired_attempts para no insertar respuestas vacías a preguntas fuera del sorteo
create or replace function public.fn_submit_expired_attempts()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt record;
begin
  for v_attempt in
    select id, exam_id
    from public.exam_attempts
    where status = 'en_progreso' and expires_at is not null and expires_at < now()
  loop
    update public.exam_answers ea
    set awarded_points = case when ea.answer = eq.correct_answer then eq.points else 0 end,
        auto_graded = true,
        graded_at = now()
    from public.exam_questions eq
    where ea.question_id = eq.id
      and ea.attempt_id = v_attempt.id
      and eq.type in ('opcion_multiple','verdadero_falso')
      and ea.awarded_points is null;

    insert into public.exam_answers (attempt_id, question_id, answer, awarded_points, auto_graded, graded_at)
    select v_attempt.id, q.id, null, 0, true, now()
    from public.fn_attempt_questions(v_attempt.id) q
    where not exists (
      select 1 from public.exam_answers ea
      where ea.attempt_id = v_attempt.id and ea.question_id = q.id
    );

    perform public.fn_close_attempt_if_graded(v_attempt.id);
  end loop;
end;
$$;

-- ============================================================================
-- 4. CIERRE DE LÓGICA FINANCIERA ZR CASH:
--    Saldo a favor, Folio de Recibo Digital, Bloqueo de Referencias Duplicadas,
--    Generación Masiva/Automática de Mensualidades y Penalización por Mora
-- ============================================================================

alter table public.student_billing_profiles
  add column if not exists credit_balance_usd numeric(10, 2) not null default 0 check (credit_balance_usd >= 0);

alter table public.payment_reports
  add column if not exists receipt_folio text;

create index if not exists idx_payment_reports_ref_norm
  on public.payment_reports (payment_channel, lower(trim(reference_number)))
  where reference_number is not null and trim(reference_number) <> '';

-- Generador masivo / mensual de cargos de mensualidad según perfil o precio del programa
create or replace function public.generar_cargos_mes(
  p_period_month text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_periodo text := coalesce(nullif(trim(p_period_month), ''), to_char(v_hoy, 'YYYY-MM'));
  v_default_global numeric := 100.00;
  v_est record;
  v_cuota numeric;
  v_credito numeric;
  v_aplicar_credito numeric;
  v_creados int := 0;
begin
  -- Puede correr desde cron (auth.uid() null) o invocado por Administración
  if auth.uid() is not null and not public.es_admin_finanzas() then
    raise exception 'Solo Administración puede generar los cargos mensuales.';
  end if;

  select coalesce((value #>> '{}')::numeric, 100.00)
  into v_default_global
  from public.system_config
  where key = 'finanzas.mensualidad_default_usd';

  for v_est in
    select
      s.id as student_id,
      bp.monthly_fee_usd as perfil_fee,
      coalesce(bp.credit_balance_usd, 0) as credito_actual,
      pr.default_monthly_fee_usd as prog_fee
    from public.students s
    join public.profiles p on p.id = s.id
    left join public.cohorts c on c.id = s.cohort_id
    left join public.programs pr on pr.id = c.program_id
    left join public.student_billing_profiles bp on bp.student_id = s.id
    where p.status = 'activo'
      and (c.id is null or c.status = 'activa')
  loop
    v_cuota := coalesce(v_est.perfil_fee, v_est.prog_fee, v_default_global, 100.00);

    if v_cuota > 0 and not exists (
      select 1 from public.student_charges sc
      where sc.student_id = v_est.student_id
        and sc.period_month = v_periodo
        and sc.charge_type in ('mensualidad', 'cuota_cashea')
        and sc.status <> 'anulado'
    ) then
      v_credito := greatest(0, coalesce(v_est.credito_actual, 0));
      v_aplicar_credito := least(v_cuota, v_credito);

      insert into public.student_charges (
        student_id, period_month, charge_type, concept,
        amount_usd, paid_usd, due_date, status, created_by
      ) values (
        v_est.student_id,
        v_periodo,
        'mensualidad',
        'Mensualidad ' || v_periodo,
        round(v_cuota, 2),
        round(v_aplicar_credito, 2),
        (v_periodo || '-15')::date,
        case
          when v_aplicar_credito >= v_cuota then 'pagado'
          when v_aplicar_credito > 0 then 'abonado'
          else 'pendiente'
        end,
        auth.uid()
      );

      if v_aplicar_credito > 0 then
        update public.student_billing_profiles
        set credit_balance_usd = round(greatest(0, credit_balance_usd - v_aplicar_credito), 2),
            updated_at = now()
        where student_id = v_est.student_id;
      end if;

      v_creados := v_creados + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'periodo', v_periodo,
    'cargos_creados', v_creados
  );
end;
$$;

-- Actualizar aprobar_reporte_pago: bloquea referencia duplicada, guarda saldo a favor y emite folio de recibo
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
  v_folio text;
  v_prog_fee numeric;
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

  -- Bloquear doble aprobación de un mismo número de referencia electrónica
  if v_rep.payment_channel in ('pago_movil', 'transferencia', 'binance', 'zelle')
     and coalesce(trim(v_rep.reference_number), '') <> ''
  then
    if exists (
      select 1 from public.payment_reports otro
      where otro.id <> v_rep.id
        and otro.status = 'aprobado'
        and otro.payment_channel = v_rep.payment_channel
        and lower(trim(otro.reference_number)) = lower(trim(v_rep.reference_number))
    ) then
      raise exception 'La referencia "%" ya fue aprobada en otro pago de %. Verifica el capture antes de continuar.',
        trim(v_rep.reference_number), v_rep.payment_channel;
    end if;
  end if;

  select pr.default_monthly_fee_usd into v_prog_fee
  from public.students s
  left join public.cohorts c on c.id = s.cohort_id
  left join public.programs pr on pr.id = c.program_id
  where s.id = v_rep.student_id;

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
        coalesce(bp.monthly_fee_usd, v_prog_fee, 100.00),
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

  v_folio := coalesce(
    v_rep.receipt_folio,
    'ZRC-' || to_char(now() at time zone 'America/Caracas', 'YYYYMM') || '-' || upper(substr(replace(v_rep.id::text, '-', ''), 1, 6))
  );

  update public.payment_reports
  set status = 'aprobado',
      approved_amount_usd = round(p_approved_usd, 2),
      approved_amount_ves = round(p_approved_ves, 2),
      bcv_rate_applied = p_bcv_rate,
      receipt_folio = v_folio,
      admin_notes = coalesce(p_admin_notes, admin_notes),
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_report_id;

  -- Actualizar nivel Cashea y acumular cualquier excedente como saldo a favor (credit_balance_usd)
  insert into public.student_billing_profiles (
    student_id, monthly_fee_usd, punctuality_level, on_time_payments_count, credit_balance_usd
  ) values (
    v_rep.student_id, coalesce(v_prog_fee, 100.00), 1, 1, greatest(0, round(v_restante, 2))
  )
  on conflict (student_id) do update
  set on_time_payments_count = public.student_billing_profiles.on_time_payments_count + 1,
      punctuality_level = least(6, 1 + ((public.student_billing_profiles.on_time_payments_count + 1) / 3)),
      credit_balance_usd = round(coalesce(public.student_billing_profiles.credit_balance_usd, 0) + greatest(0, v_restante), 2),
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
    'Recibo ' || v_folio || ' aprobado ($' || to_char(round(p_approved_usd, 2), 'FM999990.00') || ')',
    case
      when v_restante > 0.01 then
        'Pago validado. Estás al día y te quedó un saldo a favor de $' || to_char(round(v_restante, 2), 'FM999990.00') || ' para tu próxima cuota.'
      when v_deuda_mes <= 0.01 then
        'Tu pago fue validado por administración. Estás solvente y al día.'
      else
        'Tu abono fue validado. Saldo restante pendiente: $' || to_char(round(v_deuda_mes, 2), 'FM999990.00') || '.'
    end,
    jsonb_build_object(
      'report_id', p_report_id,
      'receipt_folio', v_folio,
      'remaining_usd', round(v_deuda_mes, 2),
      'credit_usd', round(greatest(0, v_restante), 2)
    )
  );

  return jsonb_build_object(
    'ok', true,
    'receipt_folio', v_folio,
    'remaining_usd', round(v_deuda_mes, 2),
    'credit_usd', round(greatest(0, v_restante), 2),
    'solvente', (v_deuda_mes <= 0.01)
  );
end;
$$;

-- Penalización real de nivel Cashea cuando el estudiante cae en mora ('no_solvente')
create or replace function public.fn_penalizar_nivel_cashea_mora()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.payment_status = 'no_solvente' and coalesce(old.payment_status, '') <> 'no_solvente' then
    update public.student_billing_profiles
    set punctuality_level = greatest(1, punctuality_level - 1),
        updated_at = now()
    where student_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_penalizar_nivel_cashea_mora on public.students;
create trigger trg_penalizar_nivel_cashea_mora
  after update of payment_status on public.students
  for each row execute function public.fn_penalizar_nivel_cashea_mora();

-- Asegurar que el ciclo diario también autogenere las mensualidades el día 1 del mes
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
  -- Día 1 (o al correr en días de aviso): asegurar que existan los cargos del mes
  if v_dia in (1, 15, 20, 25) or v_dia = v_ultimo_dia then
    perform public.generar_cargos_mes(v_periodo);
  end if;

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
      || '. Entra a ZR Cash (Mis Pagos) para ver el monto en Bs. BCV y reportar tu capture.',
    jsonb_build_object('period_month', v_periodo, 'day', v_dia)
  from public.student_charges c
  where c.period_month <= v_periodo
    and c.status in ('pendiente', 'abonado')
    and (c.amount_usd - c.paid_usd) > 0.01
  group by c.student_id;
end;
$$;

revoke execute on function public.fn_ciclo_recordatorios_mensualidad() from public, anon, authenticated;
grant execute on function public.crear_programa_academico(text, text, uuid, text, uuid, numeric, int, text) to authenticated;
grant execute on function public.reordenar_modulo_programa(text, text, uuid) to authenticated;
grant execute on function public.fn_autoplanificar_cohorte(uuid, date, uuid[], boolean, int) to authenticated;
grant execute on function public.fn_editar_tramo_calendario(uuid, text, int, date, int, boolean) to authenticated;
-- generar_cargos_mes deja pasar a quien no tiene sesión (auth.uid() null) para
-- que el cron pueda llamarla. Por eso NUNCA debe poder llamarla `anon` por la
-- API: sin este revoke, cualquiera sin iniciar sesión generaba cargos a todos.
revoke execute on function public.generar_cargos_mes(text) from public, anon;
grant execute on function public.generar_cargos_mes(text) to authenticated;
