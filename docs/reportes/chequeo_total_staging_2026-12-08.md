# Chequeo total de Staging (`zr-staging`) — 8-dic-2026 (v2.02 → v2.03)

Chequeo masivo ejecutado por el **Agente 2 (Auditor QA y Especialista UI/UX)** siguiendo el procedimiento de `CLAUDE.md` §12.10 y `AGENTS.md`, sobre el entorno de pruebas `zr-staging` (`iazqmnfekulxjcqelzog`) desplegado desde `develop` (`https://zr-app-git-develop-mt-projects12.vercel.app`).

---

## 1. Resumen ejecutivo

- **7 perfiles completos revisados en navegador real** (los 4 principales de §12.10 —Estudiante, Profesor, Dirección Académica y Administración— más Super Admin, Vendedor y ZR Coffee), usando las cuentas de prueba autorizadas con `ZrTest2026` sin cambiar ninguna contraseña.
- **173 cargas de pantalla auditadas** en **320 px** (teléfono compacto), **360 px** (teléfono estándar) y **1440 px** (PC):
  - **0 desbordes horizontales** (`document.documentElement.scrollWidth <= window.innerWidth + 1` fuera de contenedores con scroll propio).
  - **0 errores de consola** (`console.error` / `pageerror`) y **0 respuestas HTTP 5xx**.
  - **0 textos rotos** (`NaN`, `Invalid Date`, `[object Object]`, `Application error`).
- **Flujos críticos de v2.02 verificados de punta a punta en vivo:**
  - **Visor PDF anti-OOM + Zoom + Vista Ampliada (`VisorPdf.tsx`):** carga del worker local `/pdf.worker.min.mjs`, **0 llamadas** a `cdnjs.cloudflare.com`, renderizado efectivo en `<canvas>`, disparo automático de progreso *"¡Material visto!"* (`z-[90]`), controles `+` (`100 % → 125 %`), reset al `100 %`, apertura de **Ampliar** (`role="dialog"`, `z-[85]`), cierre con `Escape` y cero desborde horizontal incluso a **320 px**.
  - **Modo sin conexión real (`context.setOffline(true)`):** descarga de la unidad *"QA Flujo completo 19-nov"* en IndexedDB, precacheo en Service Worker `zr-app-v3`, activación de modo avión, recarga completa de `/descargas` sin internet (sin redirección a `/login` ni `/completar-perfil`), cinta `AvisoSinConexion` activa y renderizado del PDF local en `<canvas>` 100 % offline. La descarga de prueba se quitó al finalizar.
- **2 hallazgos detectados y corregidos durante el pase y chequeo:**
  1. Validación de servidor de `payment_status === 'no_solvente'` restaurada en `supabase/functions/checkin-session/index.ts` y redesplegada en `zr-staging` (v4).
  2. Filtro de ruido externo de WebViews/cámara en `components/ui/ReportarErrores.tsx` para no contaminar `app_errors` ni `/monitoreo`.

---

## 2. Resultado por perfil en `zr-staging`

| Perfil | Cuenta QA | Cargas (360 / 320 / 1440 px) | Desbordes | Errores consola / 5xx | Rutas y acciones verificadas |
|---|---|---:|---:|---:|---|
| **Estudiante** | `V-90000001` | 36 | 0 | 0 / 0 | Login (clave errónea rechazada y clave válida), `/`, `/unidades`, detalle de unidad, PDF con zoom/ampliación y conteo de visto, `/descargas` online y offline real (`setOffline(true)`), `/examenes`, `/calendario`, `/notas`, `/malla`, `/progreso`, `/dudas`, `/contenido`, `/perfil`, `/asistencia`, `/refrigerio`. (`/finanzas` redirige correctamente a `/`). |
| **Profesor** | `V-90000002` | 28 | 0 | 0 / 0 | `/hoy`, `/unidades-docente`, detalle de unidad, vista previa docente de PDF (`registrarProgreso={false}` sin errores de RLS/consola), `/crear-examen`, `/calendario-docente`, `/notas-docente`, `/dudas-docente`, `/feedback-modulo-docente`, `/contenido-docente`, `/rehabilitaciones`, `/perfil-docente`. |
| **Dirección Académica** | `V-90000003` | 40 | 0 | 0 / 0 | `/panel`, `/calendario-general`, `/cohortes`, `/unidades-docente` (entra como sí misma conservando su menú propio), `/material`, `/notas-academicas`, `/notas-academicas/registrar-evaluacion`, `/examenes-academicos`, `/modulos`, `/salones`, `/personal`, `/estudiantes`, `/asistencias`, `/feedback-modulos`, `/dudas-docente`, `/monitoreo`, `/qr`, `/perfil-admin`. |
| **Administración** | `V-10000003` | 26 | 0 | 0 / 0 | `/panel`, `/estudiantes`, `/inscribir`, `/asistencias`, `/qr`, `/finanzas`, `/calendario-general` (solo lectura), `/personal`, `/perfil-admin`. Verificación de permisos: `/unidades-docente` redirige a `/panel` y `/notas-academicas` bloquea acceso con aviso explícito (*"Esta pantalla es solo para Dirección Académica"*). |
| **Super Admin** | `V-10000002` | 22 | 0 | 0 / 0 | `/panel`, `/monitoreo`, `/configuracion`, `/catalogo`, `/calendario-general`, `/cohortes`, `/personal`, `/unidades-docente`, `/notas-academicas`. |
| **Vendedor** | `V-10000005` | 12 | 0 | 0 / 0 | `/carga-ventas` (redirección limpia desde `/inscribir`), `/mis-inscripciones`, `/programas`, `/perfil-vendedor`. |
| **ZR Coffee** | `V-10000006` | 9 | 0 | 0 / 0 | `/zr-coffee`, `/zr-coffee/refrigerio`, `/perfil-zr-coffee`. |

---

## 3. Salud de base de datos, RLS y automatizaciones (`zr-staging`)

- **Tablas sin RLS en `public`:** `0`.
- **Exposición de `correct_answer` en `v_exam_questions_student`:** `0` columnas.
- **Advisors de seguridad (`get_advisors`):** sin hallazgos nuevos (`1 INFO` esperado en `student_qr_secrets` deny-by-default; vistas/funciones `SECURITY DEFINER` intencionales documentadas desde migraciones previas).
- **Edge Functions:** 16 funciones `ACTIVE` (`checkin-session` actualizada a v4 con validación de solvencia + `fn_asegurar_sesion_de_hoy`).
- **Cron jobs (`cron.job`):** 14 tareas programadas activas y alineadas con producción.

---

## 4. Bugs encontrados y corregidos

1. **`checkin-session` sin chequeo de `payment_status === 'no_solvente'` tras commit `4e1a8f0`:**
   - **Dónde:** `supabase/functions/checkin-session/index.ts`.
   - **Causa:** al incorporar `fn_asegurar_sesion_de_hoy` (migración 245), el archivo base en git no tenía el guard de servidor `student.payment_status === 'no_solvente'` que sí corría en `zr-prod`.
   - **Solución:** se unificaron ambas validaciones en `supabase/functions/checkin-session/index.ts` y se redesplegó la Edge Function tanto en `zr-staging` (v4) como en `zr-prod` (v8).
2. **Ruido de WebViews y cámaras Android en `app_errors` (`/monitoreo`):**
   - **Dónde:** `components/ui/ReportarErrores.tsx`.
   - **Causa:** los últimos registros de `app_errors` provenían de `WebViewJavascriptBridge is not defined` (navegador in-app de WhatsApp/Instagram en iOS) y `setPhotoOptions failed` / `The associated Track is in an invalid state` (autofocus opcional `ImageCapture` dentro de `@zxing/browser` en Android), ensuciando el conteo semanal de errores reales de la app.
   - **Solución:** se filtraron esos 3 mensajes externos conocidos en `ReportarErrores.tsx` antes de insertar en `app_errors`.

---

## 5. Lo que NO se pudo revisar (cobertura honesta)

- **Cámara física:** escaneo real de QR de asistencia y refrigerio (el navegador automatizado no dispone de cámara física).
- **Notificaciones Web Push en dispositivo real:** en `zr-staging` siguen pendientes las claves VAPID (§8.30).
- **Hardware físico iOS/Android:** las pruebas de ancho (`320 px`, `360 px`, `1440 px`), gestos y modo offline se ejecutaron sobre Chromium automatizado; conviene validar con un iPhone real el PDF `Manual OEM` (14.3 MB) para confirmar en dispositivo físico el reciclaje anti-OOM de `<canvas>`.
- **Higiene de datos:** la descarga offline creada durante la prueba fue eliminada antes de cerrar; no se alteraron contraseñas ni quedaron registros de prueba nuevos.
