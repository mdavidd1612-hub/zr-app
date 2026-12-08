# Chequeo total de Producción (`zr-prod`) — 8-dic-2026 (v2.01 → v2.03)

Chequeo masivo ejecutado por el **Agente 2 (Auditor QA y Especialista UI/UX)** siguiendo `CLAUDE.md` §12.10 y `AGENTS.md`, tras el despliegue a **Producción** (`main` → `https://zr-app-ebon.vercel.app`, base `zr-prod` `hagbqhnittynxebdssua`).

> **Regla de seguridad cumplida al 100 % (`CLAUDE.md` §12.10):** en producción **no** se crearon, editaron ni borraron datos reales, y **no** se cambiaron contraseñas de ninguna cuenta real. Las validaciones por perfil sobre datos reales se ejecutaron mediante simulación transaccional de solo lectura (`SET LOCAL ROLE authenticated` + `request.jwt.claims` con `ROLLBACK`) junto con verificación real en navegador sobre el dominio productivo.

---

## 1. Resumen del pase a Producción y estado general

- **Migraciones aplicadas en `zr-prod`:** `244_quitar_asistencia_marcada_por_error` y `245_sesion_de_hoy_siempre_al_dia` (las únicas dos que estaban en `zr-staging` por encima de la `243`).
- **Integridad de datos antes vs. después:** **100 % intacta** (`36` estudiantes, `47` perfiles, `2` cohortes activas `PTMA-2026-II` y `PTMA-2026-III`, `16` unidades, `51` ítems de unidad, `42` materiales publicados —`28` PDFs, incluido `Manual OEM` de `13.66 MiB` / `14.32 MB`—, `29` evaluaciones, `350` notas, `19` sesiones de clase y `325` asistencias).
- **Edge Functions en `zr-prod`:** las **18 funciones** en estado `ACTIVE`; `checkin-session` actualizada a versión 8 conservando `verify_jwt: true`, la validación de `payment_status === 'no_solvente'` y el respaldo `fn_asegurar_sesion_de_hoy`.
- **Frontend y PWA en `https://zr-app-ebon.vercel.app`:**
  - `/sw.js` sirviendo `CACHE_NAME = 'zr-app-v3'` con separación estricta HTML vs. RSC (`esRespuestaHtml`) y Service Worker registrado activamente (`swActivo: true`).
  - `/pdf.worker.min.mjs` sirviendo `200 OK` local (`application/javascript`, cero dependencia de `cdnjs.cloudflare.com`).
  - `/manifest.webmanifest` (`200 OK`, shortcut `/perfil`), `/logo-zr-mecademy.png` (`200 OK`) e `/icon-192.png` (`200 OK`).
  - Pantallas públicas (`/login`, `/recuperar`, `/descargar`) probadas en **320 px, 360 px y 1440 px**: **0 desbordes horizontales** y **0 errores de consola**.
  - **21 rutas privadas** de los 7 roles verificadas sin sesión: **100 % redirigen limpiamente a `/login`** (`proxy.ts` activo).

---

## 2. Verificación de los perfiles en `zr-prod` (RLS, aislamiento por corte, vistas y rutas)

Se verificó la matriz de acceso real en `zr-prod` bajo `ROLE authenticated` con el `sub` de cuentas reales existentes en cada rol (sin modificar datos ni sesiones) y el código desplegado en `main` (idéntico al validado con 173 cargas de pantalla en `zr-staging`):

| Perfil | Verificación en `zr-prod` (RLS + funciones + rutas protegidas) | Resultado |
|---|---|---|
| **Estudiante (`PTMA-2026-II`)** | Ve exactamente **5 unidades** de su corte y **0 unidades** de `PTMA-2026-III`; **37 materiales** publicados; **16 notas propias** y **0 notas ajenas**; **6 clases** en `fn_agenda_clases()`; **0 filas** en `exam_questions` directas y `audit_log`; `student_qr_secrets` denegado por GRANT (`42501`). Rutas `/unidades`, `/descargas`, `/notas`, `/examenes`, `/perfil` protegidas por `proxy.ts`. | ✅ |
| **Estudiante (`PTMA-2026-III`)** | Ve exactamente **3 unidades** de su corte y **0 unidades** de `PTMA-2026-II`; **5 materiales** publicados; **0 notas ajenas**; **6 clases** en `fn_agenda_clases()`. Aislamiento entre cortes del mismo programa confirmado. | ✅ |
| **Profesor** | `mis_asignaciones_docente()` = `1`, `modulos_que_imparto()` = `1`, lectura de `16` unidades, escritura restringida exclusivamente a los módulos que dicta (`migr. 227` y `242`), `fn_agenda_clases()` = `6`. Rutas `/hoy`, `/unidades-docente`, `/crear-examen`, `/notas-docente` protegidas. | ✅ |
| **Dirección Académica** | `mis_asignaciones_docente()` = `28`, `16` unidades visibles/editables, `fn_calendario_general` = `6` clases en ventana de 30 días, `fn_metricas_app()` (`/monitoreo`) responde OK, administración completa de evaluaciones y calificación de entregas. | ✅ |
| **Administración** | Lee `36` estudiantes, `fn_calendario_general` (`6` clases) y `350` notas en **solo lectura**; políticas RLS de `manual_exam_scores`, `manual_exam_definitions` y `submissions` bloquean toda escritura de notas para `admin` (`migr. 229`). `fn_quitar_asistencia` (`migr. 244`) disponible solo para asistencias del día sin refrigerio y con rastro en `audit_log`. | ✅ |
| **Super Admin** | Lee `37` llaves de `system_config`, `10 520` registros de `audit_log` y `fn_metricas_app()` OK. Rutas `/monitoreo`, `/configuracion` y `/catalogo` operativas. | ✅ |
| **Vendedor** | Ve `2` cohortes activas para inscripción, **0 notas** (`manual_exam_scores` = `0`) y **0 preguntas de examen** (`exam_questions` = `0`). Rutas `/inscribir`, `/mis-inscripciones` y `/programas` protegidas. | ✅ |
| **ZR Coffee** | No existen cuentas con rol `zr_coffee` creadas actualmente en `zr-prod` (solo en `zr-staging`, donde sus 3 pantallas pasaron 9/9 cargas sin errores); tablas `zr_coffee_*` con RLS activa y rutas `/zr-coffee` y `/zr-coffee/refrigerio` protegidas por `proxy.ts`. | ✅ |

---

## 3. Verificación puntual del caso reportado en iPhone (`Manual OEM`)

- **Registro confirmado en `zr-prod`:** `content_items.id = 8e42af8c-c0a9-424d-9422-3818ec4c84cc`, título **`Manual OEM`**, enlazado a **`Unidad 00: Plan de evaluación // Manual OEM`** (`unit_id = 96e0136e-b484-467b-a320-1fc3512f48ee`), `application/pdf`, `14 320 615` bytes (`13.66 MiB`), `is_published = true`, `approval_status = 'aprobado'`.
- **Estado tras el despliegue:** la ruta ahora renderiza con `VisorPdf.tsx` usando `/pdf.worker.min.mjs` local, streaming por rangos (`disableAutoFetch: true`), tope de `4.5 MP` / `dpr ≤ 2` en móvil y reciclaje activo de `<canvas>` (`width/height = 0` + `pagina.cleanup()`) fuera del viewport.

---

## 4. Seguridad, Storage, Advisors y Cron Jobs en `zr-prod`

- **Tablas sin RLS en `public`:** `0`.
- **Columna `correct_answer` en `v_exam_questions_student`:** `0` (nunca expuesta al cliente).
- **Buckets de Storage:** `contenido` (privado, límite `500 MB`), `tareas` (privado, políticas `INSERT`/`SELECT` estudiante y `SELECT`/`DELETE` staff), `consentimientos` (privado), `avatars` (privado, `3 MB`, solo imágenes), `banners-unidad` (público decorativo).
- **Advisors de seguridad (`get_advisors`):** idéntico perfil base a `zr-staging` (`1 INFO` en `student_qr_secrets` sin políticas de cliente a propósito, `SECURITY DEFINER` intencionales en vistas de examen/feedback). Ninguna regresión introducida.
- **Cron jobs (`cron.job`):** **14 tareas activas** (`aula-virtual-cerrar-intentos-vencidos`, `avanzar-modulos-por-calendario`, `avisos-de-clase-cada-5-min`, `generar-casos-de-la-semana`, `generar-sesion-del-sabado`, `notificar-hora-refrigerio-cada-5-min`, `recalcular-puntualidad-nocturno`, `recordar-cargar-notas-sabado`, `recordar-entregas-cada-hora`, `recordar-solvencia-pendiente-diario`, `resumen-semanal-lunes`, `send-push-cada-5-min`, `unidades-abiertas-cada-10-min`, `vencer-solvencia-pendiente-diario`).

---

## 5. Hallazgos corregidos en este cierre (v2.03)

1. **`supabase/functions/checkin-session/index.ts`:** al subir el soporte de `fn_asegurar_sesion_de_hoy` (migración 245), se preservó explícitamente el bloqueo en servidor de `payment_status === 'no_solvente'` que tenía `zr-prod`, dejando código y despliegue idénticos en ambos entornos.
2. **`components/ui/ReportarErrores.tsx`:** al auditar `app_errors` en `zr-prod` se detectó que los 10 eventos recientes eran errores inyectados por el WebView de WhatsApp en iOS (`WebViewJavascriptBridge is not defined`) y rechazos internos de autofocus de cámara en Android (`setPhotoOptions failed` / `The associated Track is in an invalid state`). Se filtraron en cliente para que `/monitoreo` refleje solo errores propios de ZR App.

---

## 6. Lo que NO se pudo revisar en Producción

- **Inicio de sesión interactivo en navegador con cuentas reales de producción:** por regla de seguridad (§12.10) no se usan ni se resetean contraseñas de usuarios reales en `zr-prod`. La UI autenticada por rol se probó exhaustivamente con el mismo commit sobre `zr-staging` (173 cargas en 7 perfiles), y los datos/permisos reales de `zr-prod` se verificaron por simulación RLS de solo lectura.
- **Teléfono físico (iPhone / Android) y cámara real:** pendiente abrir `Manual OEM` desde un iPhone físico en `https://zr-app-ebon.vercel.app` para dar confirmación visual final en dispositivo.
