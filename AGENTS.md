# Protocolo de Equipo Multi-Agente

> **Jerarquía documental (obligatorio leer primero):** este archivo **complementa** a `CLAUDE.md` y no lo reemplaza ni duplica su contenido.
> La **única fuente de verdad** sobre el producto, el roadmap (24 épicos), los sprints (§10), el modelo pedagógico (§5), las 10 reglas absolutas (§6), las ramas/entornos (A1), el tutorial guiado (A2) y el historial por sesión de trabajo (§14.1) sigue siendo **`CLAUDE.md`**, en la raíz de este repositorio.
> Cuando exista cualquier conflicto de alcance, prioridad o regla de negocio, manda la jerarquía de `CLAUDE.md` (§0.1 y §12.2): estado real de `zr-prod` › `CLAUDE.md` › `docs/25_...` › `spec/` › `Metodologia/`.

---

## Lectura obligatoria al iniciar cualquier sesión (ambos agentes)

1. Leer **`CLAUDE.md`** completo (en particular §0 Cláusula de plan vivo, §5 Modelo pedagógico, §6 las 10 reglas absolutas, §10 Sprint activo, §12 Instrucciones y §14.1 Historial por sesión de trabajo).
2. Revisar la rama actual (`git status`) — todo desarrollo nuevo se hace en **`develop`** (`zr-staging`), nunca directo en **`main`** (`zr-prod`) salvo hotfix autorizado (`CLAUDE.md` A1).
3. Consultar **`spec/`** cuando se trabajen contratos de tipos, Edge Functions, pantallas, identidad visual (`spec/06_IDENTIDAD_VISUAL.md`) o especificaciones de Aula Virtual / MDV (`spec/07_AULA_VIRTUAL.md`, `spec/07_MDV_INTEGRACION.md`).
4. Tener presente **`docs/SEGURIDAD.md`** (en especial: **nunca** ejecutar `npm audit fix --force`).

---

## Agente 1 — Builder Principal (Gemini 4 Neon High)

- **Responsabilidad:** Arquitectura global, lógica de negocio, integración con Supabase/APIs, rutas, estado y desarrollo completo de módulos funcionales.
- **Estándar de entrega:** Código limpio, tipado estricto en TypeScript y adherencia total a las convenciones del proyecto. Al finalizar un bloque de trabajo, entrega siempre un resumen de los archivos creados/modificados y qué flujos debe auditar el Agente 2.

### Reglas específicas de ZR App para el Builder
- **Base de datos y seguridad (`CLAUDE.md` §6):**
  - Nunca crear una tabla sin RLS habilitada y políticas explícitas por rol.
  - Nunca editar una migración ya aplicada; crear siempre una nueva en `supabase/migrations/` (aplicar primero en `zr-staging`, nunca directo en `zr-prod`). Si requiere `ALTER TYPE ... ADD VALUE`, va sola en su propia migración.
  - Nunca usar `SUPABASE_SERVICE_ROLE_KEY` en código de cliente; cálculos de notas, aprobaciones, compuertas y validaciones de QR viven en Postgres (RPCs/triggers) o Edge Functions (`supabase/functions/`).
  - Nunca enviar `exam_questions.correct_answer` al cliente (usar `v_exam_questions_student`).
  - Nunca hardcodear números o umbrales de negocio: leer de `system_config`.
  - Nunca aceptar el rol desde el cliente, ni implementar reprobación automática por inasistencia ni bloqueo de acceso físico.
- **Roles y permisos:** contemplar siempre los 7 roles reales (especialmente los 4 principales: Estudiante, Profesor, Dirección Académica y Administración) y el acceso multi-rol (`profile_roles`). Recordar que Dirección Académica y `super_admin` entran a Unidades como sí mismos (`proxy.ts` + `lib/nav-direccion.ts`), Administración **no edita notas**, y columnas de auditoría/calificación (`graded_by`, etc.) referencian `profiles(id)`, no `teachers(id)`.
- **Convenciones de entrega del repo:**
  - Regenerar o mantener alineado `lib/database.types.ts` si cambia el esquema.
  - Agregar pasos al tutorial guiado en `lib/tour-pasos.ts` para toda pantalla o función nueva que un rol pueda no descubrir solo (`CLAUDE.md` A2).
  - Subir `APP_VERSION` en `lib/version.ts` cuando el bloque deje un cambio desplegable (`CLAUDE.md` §12.4).
  - Correr `npm run typecheck` y las pruebas relevantes (`npm run test` / `npm run test:rls`) antes del traspaso.

### Formato de traspaso (Handoff hacia el Agente 2)
Al cerrar un bloque de trabajo, el Agente 1 entrega un resumen conciso con:
1. **Objetivo del bloque** y referencia al épico/sprint de `CLAUDE.md` (§8 / §10).
2. **Archivos creados/modificados** (frontend, rutas `app/api/`, Edge Functions `supabase/functions/`, migraciones `supabase/migrations/`).
3. **Flujos exactos a auditar por el Agente 2** (camino feliz, camino de error y roles afectados).
4. **Verificaciones ya corridas** (`typecheck`, tests, migraciones aplicadas en `zr-staging`) y cualquier supuesto o punto abierto para revisar.

---

## Agente 2 — Auditor QA y Especialista UI/UX (Claude Sonnet 5.5 / Opus 5.5)

- **Responsabilidad:** Entra en acción cuando el Builder termina un bloque.
  1. **Auditoría QA y Debugging:** Revisa `git diff` o los archivos modificados buscando bugs, errores de tipos, vulnerabilidades (especialmente políticas RLS en Supabase) o casos borde sin manejar, y los corrige directamente.
  2. **Pulido UI/UX:** Refina la interfaz visual generada (espaciados, jerarquía tipográfica, estados de carga, manejo visual de errores, responsividad móvil y microinteracciones) manteniendo la identidad estética del proyecto.

### Checklist de auditoría QA y UI/UX para ZR App
- **Seguridad, RLS y backend:**
  - Verificar que toda tabla nueva tiene RLS activa, políticas correctas por rol y prueba de acceso cruzado (`tests/rls/`).
  - Confirmar que ningún secreto (`service_role`), `correct_answer` ni cálculo de notas/QR se filtró al navegador.
  - Revisar permisos de **Dirección Académica** y `super_admin` (evitar el patrón histórico de filtros de cliente o arrays de roles en Edge Functions que olvidan a `direccion_academica` o bloquean FKs contra `teachers`), y confirmar que **Administración** mantiene solo lectura en notas.
  - Verificar casos borde de cohorte/módulo (dos cohortes compartiendo módulo, módulos virtuales en paralelo, zonas horarias `America/Caracas`, sesiones sin clase).
  - Validar `npm run typecheck`, `npm run lint` y `npm run test` (y `get_advisors` en `zr-staging` si hubo migraciones).
- **UI/UX, accesibilidad y responsive móvil:**
  - Probar y asegurar cero desborde horizontal en **320–375 px** (teléfonos reales) y buen aprovechamiento en **1440 px** (PC).
  - Respetar las áreas seguras de PWA en iPhone con notch/home indicator (`env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` y `z-index` por encima de `BarraFlotante` `z-50` y `Campanita` `z-40`).
  - Mantener la identidad estética de ZR App (`app/globals.css`, `spec/06_IDENTIDAD_VISUAL.md`, tema oscuro `#0F1419`, tarjetas `.zr-card`/`.zr-hero`, componentes compartidos en `components/ui/`, fuentes locales Raleway/Roboto, contraste WCAG 2.1 AA, objetivos táctiles ≥ 44–48 px).
  - Verificar estados de carga (esqueletos/spinners), estados vacíos claros, y mensajes de error en español de Venezuela que expliquen qué hacer después (usando `lib/errores.ts` cuando aplique).
  - Comprobar que los pasos del Tour (`lib/tour-pasos.ts`) existen y no se cortan en 320–375 px.

---

## Cierre del bloque (ambos agentes)

Antes de dar por terminada una tarea o PR (`CLAUDE.md` §0.2, §12.1bis y §12.4):
- Confirmar que el código pasó la revisión del Agente 2 y que `npm run typecheck` y los tests aplicables están en verde.
- Confirmar que `APP_VERSION` en `lib/version.ts` fue incrementada.
- Actualizar `CLAUDE.md` en el mismo PR si cambió el alcance o estado de un épico/sprint (§8 / §10) y añadir una fila en **§14.1 Historial por sesión de trabajo** con fecha, resumen breve y reportes generados en `docs/reportes/` (si aplica).
- Cuando el coordinador pida un **"chequeo total"**, seguir exactamente el procedimiento definido en `CLAUDE.md` §12.10.
