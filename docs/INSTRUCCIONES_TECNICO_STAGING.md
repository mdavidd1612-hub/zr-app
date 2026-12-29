# Instrucciones para el Técnico — Base de Datos Staging

**Rama:** `develop` (`mdavidd1612-hub/zr-app`)  
**Entorno:** Supabase **Staging** (`iazqmnfekulxjcqelzog`, no tocar Producción)  
**App de pruebas:** `https://zr-app-git-develop-mt-projects12.vercel.app`  
**Estado de migraciones (28-dic-2026):** ✅ `251`, `252`, `253`, `254` (que reemplaza y corrige a `250`) y `255_sistema_pagos_mensualidades_bcv` **ya están aplicadas en `zr-staging`**. 🆕 **Pendientes por aplicar en `zr-staging`:** **`256_cierre_zrcash_academia_calendario_permisos.sql`** (`v2.14`), **`257_casos_ia_banco_gamificacion_rubrica_rapida.sql`** (`v2.15`), **`258_material_texto_extraido_ia.sql`** (`v2.17`, más redesplegar Edge Function `generar-casos`) y **`259_reporte_bug_captura.sql`** (`v2.19`). La migración `250` quedó reemplazada por `254` y **no debe aplicarse**.

---

## 1. Historial de migraciones recientes aplicadas en Staging (251–255)

> ✅ **Resuelto:** `250_profesor_crea_evaluaciones_manuales.sql` fue sustituida por **`254_fix_rls_profesor_evaluaciones_manuales.sql`** (ya aplicada en `zr-staging`). No hace falta correr la `250`. Se conservan las notas de referencia abajo para auditoría.
- **Qué hace:** Agrega una política RLS en `public.manual_exam_definitions` para que el **profesor** pueda crear, editar y gestionar evaluaciones manuales (columnas de la tabla de notas estilo Excel) únicamente en los módulos/cohortes que tiene asignados (`cohort_module_teachers` o `cohorts.teacher_id`). Dirección Académica y `super_admin` mantienen control total.
- **Por qué hace falta:** Sin esta política, el nuevo botón **`+ Agregar evaluación`** dentro de la tabla de notas del profesor (`/notas/[cohortId]`) será rechazado por RLS al intentar insertar en `manual_exam_definitions`.

### Cómo aplicarla
Opción A — **Supabase CLI** (enlazado a staging):
```bash
supabase db push
```
Opción B — **SQL Editor de Supabase (Staging):**
Ejecutar directamente el contenido de `supabase/migrations/250_profesor_crea_evaluaciones_manuales.sql`:
```sql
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
```

---

## 2. Verificaciones rápidas recomendadas en Staging

1. **Tablas/funciones usadas por los cambios recientes en `develop`:**
   - Confirmar que existe `public.app_errors` (usada por el botón **"Reportar un problema"** del menú `☰` y por la pestaña **Reportes de bugs** en `/monitoreo`).
   - Confirmar que existe `public.fn_metricas_app` y `public.fn_calendario_general` (migración `233`).
   - Confirmar que `public.cohorts` tiene las columnas `class_weekdays`, `class_start` y `class_end` (migración `233`, usadas ahora al crear cortes nuevos desde `/cohortes`).
2. **Prueba funcional tras aplicar la migración 250:**
   - Entrar como **Profesor** → **Módulo** → **Notas** (`/notas/[cohortId]`) → tocar **`+ Agregar evaluación`**, crear una columna de prueba y verificar que aparece en la tabla Excel sin error de permisos.
   - Entrar como **Super Admin** → **Salud de la app** (`/monitoreo`) → revisar pestañas **Flujos visuales**, **Métricas** y **Reportes de bugs**.

---

## 3. Migración 251 (`supabase/migrations/251_trazabilidad_plantillas.sql`)
- **Qué hace:** Crea la tabla `public.unit_template_uses` (con índice `idx_unit_template_uses_template` y RLS) para registrar qué profesor/usuario importó una plantilla de unidad, en qué cohorte/módulo y cuándo (para mostrar la trazabilidad en la Biblioteca por Módulo).
- **Cómo aplicarla:** Ejecutar `supabase db push` o correr el archivo `supabase/migrations/251_trazabilidad_plantillas.sql` en el SQL Editor de **Staging**.

---

## 4. Migración 252 (`supabase/migrations/252_lugares_practica_salones.sql`)
- **Qué hace:** Agrega `room_type` (`'teoria' | 'practica'`, default `'teoria'`) en `public.rooms` y `practice_room_id` en `public.cohort_room_days` para distinguir salones teóricos y lugares de prácticas y permitir ambos en un mismo día de clase.
- **Cómo aplicarla:** Ejecutar `supabase db push` o correr el archivo `supabase/migrations/252_lugares_practica_salones.sql` en el SQL Editor de **Staging**.

---

## 5. Migración 253 (`supabase/migrations/253_competencias_modulo.sql`)
- **Qué hace:** Crea la tabla `public.module_competencies` (con RLS: lectura para `authenticated`, gestión completa para `super_admin` y `direccion_academica`) para almacenar las competencias por módulo editables por Dirección Académica y Super Admin y visibles en logros del estudiante.
- **Cómo aplicarla:** Ejecutar `supabase db push` o correr el archivo `supabase/migrations/253_competencias_modulo.sql` en el SQL Editor de **Staging**.

---

## 6. Checklist de Notificaciones Push (VAPID) — Supabase Staging y Vercel (`develop`)

El código cliente (`lib/push-subscribe.ts`), la Edge Function (`supabase/functions/send-push/index.ts`) y el cron cada 5 minutos (`supabase/migrations/019_push_cron.sql`, job `send-push-cada-5-min`) ya existen en el repositorio. Para activar Web Push en **Staging (`develop`)** sin tocar Producción:

1. **Generar el par de claves VAPID** (una sola vez para Staging; Producción debe usar su propio par distinto):
   ```bash
   npx web-push generate-vapid-keys
   ```
   > **Seguridad:** nunca guardar `VAPID_PRIVATE_KEY` en el repositorio ni en variables `NEXT_PUBLIC_*`.

2. **Configurar variable en Vercel (entorno Preview / rama `develop`):**
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = `<clave pública generada>`

3. **Configurar secretos en Supabase Staging (`iazqmnfekulxjcqelzog`):**
   - En **Project Settings → Edge Functions → Secrets** (o vía CLI enlazado a Staging):
     ```bash
     supabase secrets set VAPID_PUBLIC_KEY="<clave pública>" VAPID_PRIVATE_KEY="<clave privada>"
     ```
   - Verificar en **Project Settings → Vault** que existan los secretos usados por `019_push_cron.sql`:
     - `project_url` → `https://iazqmnfekulxjcqelzog.supabase.co`
     - `service_role_key` → clave `service_role` de `zr-staging`
   - Confirmar que la Edge Function `send-push` está desplegada en Staging (`supabase functions deploy send-push --no-verify-jwt` si hiciera falta).

4. **Redesplegar `develop` en Vercel:**
   - Disparar un redeploy de `develop` (sin caché si aplica) para que Next.js incruste `NEXT_PUBLIC_VAPID_PUBLIC_KEY` en el bundle cliente.

5. **Verificación en Staging:**
   - Abrir la app en un teléfono/navegador compatible → **Perfil** → activar notificaciones (no debe salir *"Notificaciones no configuradas"*).
   - Confirmar en `/monitoreo` que **"Personas con avisos activados"** sube de `0` y **"Avisos push sin enviar"** baja tras el ciclo de 5 min de `send-push`.

---

## 7. Migración 256 — Pendiente de aplicar en Staging (`v2.14`)

**Archivo:** `supabase/migrations/256_cierre_zrcash_academia_calendario_permisos.sql`

- **Qué hace:**
  1. **Permisos completos multi-rol (`profile_roles`):** funciones `es_super_activo()`, `es_academico_activo()` y actualización de `is_academico()` + políticas RLS en `sedes`, `rooms`, `programs` (académico y finanzas) y `cohorts` para que Dirección Académica y Super Admin modifiquen todo sin bloqueos ocultos.
  2. **Academia y Programas:** RPC `crear_programa_academico` (crea programas completos con clonación opcional de malla y `default_monthly_fee_usd`, o cursos cortos) y RPC `reordenar_modulo_programa` (intercambio atómico de `order_index` sin colisión UNIQUE).
  3. **Motor interactivo del Calendario:** RPC `fn_autoplanificar_cohorte` y RPC `fn_editar_tramo_calendario` (`estirar`, `mover`, `picar` con semanas de vacaciones y `unir`, con encadenamiento automático de módulos siguientes).
  4. **Cierre financiero ZR Cash:** columnas `student_billing_profiles.credit_balance_usd` (saldo a favor) y `payment_reports.receipt_folio` (folio de recibo digital `ZRC-AAAAMM-XXXXXX`), RPC `generar_cargos_mes`, bloqueo en `aprobar_reporte_pago` contra referencias electrónicas duplicadas, trigger `trg_penalizar_nivel_cashea_mora` y autogeneración mensual en `fn_ciclo_recordatorios_mensualidad`.
  5. **Dudas y Banco Aleatorio de Exámenes:** triggers en `doubt_responses` que pasan la duda a `'respondida'` automáticamente y evitan choque `uq_doubt_one_official`, más actualización de `fn_validate_exam_publish` y `fn_submit_expired_attempts` para exámenes con sorteo `questions_per_attempt`.

- **Cómo aplicarla en Supabase Staging (`iazqmnfekulxjcqelzog`):**
  - Ejecutar `supabase db push` (verificando que esté enlazado a `zr-staging`) **o** pegar y correr el contenido íntegro de `supabase/migrations/256_cierre_zrcash_academia_calendario_permisos.sql` en el **SQL Editor** de Supabase Staging.

---

## 8. Migración 257 + Edge Function `generar-casos` (`v2.15`)

**Archivo:** `supabase/migrations/257_casos_ia_banco_gamificacion_rubrica_rapida.sql`

- **Qué hace:** Banco de casos IA por lotes en `practice_cases` (opción múltiple de diagnóstico, medición inicial, dificultad, XP, fecha programada), tabla `student_case_gamification` (XP, racha diaria, insignias), RPCs `fn_responder_caso_diario`, `fn_ranking_casos_cohorte` y `fn_evaluar_equipo_practica` (evaluación rápida por equipo 2–6 estudiantes reutilizando el cálculo 70/30).
- **Edge Function a redesplegar en Staging:** `supabase functions deploy generar-casos --no-verify-jwt` (ahora soporta `mode: 'banco'` con lotes de 5/10/15 casos basados en resumen, competencias y unidades del módulo).

---

## 9. Migración 258 — Extracción ligera de PDF/PPTX/DOCX para Casos IA (`v2.17`)

**Archivo:** `supabase/migrations/258_material_texto_extraido_ia.sql`

- **Qué hace:** Agrega `content_items.extracted_text` (`text`, nullable) para guardar un extracto de hasta ~4000 caracteres leído en el navegador al subir PDF, PPTX, DOCX o TXT. La Edge Function `generar-casos` lo consume automáticamente en `mode: 'banco'` para crear casos basados en el contenido real de las guías y presentaciones.
- **Cómo aplicarla:** Correr `supabase db push` o pegar `258_material_texto_extraido_ia.sql` en el SQL Editor de `zr-staging`, y luego redesplegar `supabase functions deploy generar-casos --no-verify-jwt`.

---

## 10. Migración 259 — Capturas de pantalla en Reportes de bugs (`v2.19`)

**Archivo:** `supabase/migrations/259_reporte_bug_captura.sql`

- **Qué hace:** Agrega `app_errors.screenshot_path`, crea el bucket privado `capturas-bugs` y políticas RLS (cada usuario sube solo en su carpeta `<uid>/`; solo el autor o `super_admin` pueden leer).
- **Cómo aplicarla:** Correr `supabase db push` o pegar `259_reporte_bug_captura.sql` en el SQL Editor de `zr-staging`.
