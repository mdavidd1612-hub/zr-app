# Instrucciones para el Técnico — Base de Datos Staging

**Rama:** `develop` (`mdavidd1612-hub/zr-app`)  
**Entorno:** Supabase **Staging** (no tocar Producción)  
**App de pruebas:** `https://zr-app-git-develop-mt-projects12.vercel.app`

---

## 1. Migración pendiente por aplicar en Staging

### `supabase/migrations/250_profesor_crea_evaluaciones_manuales.sql`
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
- **Qué hace:** Crea la tabla `public.unit_template_uses` para registrar qué profesor/usuario importó una plantilla de unidad, en qué cohorte/módulo y cuándo (para mostrar la trazabilidad en la Biblioteca por Módulo).
- **Cómo aplicarla:** Ejecutar `supabase db push` o correr el archivo `supabase/migrations/251_trazabilidad_plantillas.sql` en el SQL Editor de **Staging**.
