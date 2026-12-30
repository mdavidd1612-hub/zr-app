# PROGRESO — ZR App (relevo rápido entre sesiones y técnicos)

> **Para cualquier conversación o agente nuevo:** lee **este archivo primero** (~80 líneas) en lugar de cargar `CLAUDE.md` completo (2.100+ líneas). Consulta `CLAUDE.md` solo si necesitas reglas de negocio profundas o arquitectura histórica.

**Última actualización:** 29-dic-2026  
**Rama de trabajo:** `develop` (`c:\Dev\ZR App`) — **nunca** tocar `main` (`zr-prod`) sin autorización.  
**Staging Vercel:** https://zr-app-git-develop-mt-projects12.vercel.app

---

## Estado actual de versiones

| Entorno | Rama | Versión | Supabase ref | Notas |
|---|---|---|---|---|
| **Staging (pruebas)** | `develop` | **`v2.20`** | `iazqmnfekulxjcqelzog` | Migraciones `256`–`261` y `generar-casos` ya aplicados en Staging |
| **Producción** | `main` | `v2.05` (en `mdavid/main`) | `hagbqhnittynxebdssua` | Prototipos `/practicas` y `/solicitudes` retenidos en Staging |

---

## Checklist técnico (Supabase Staging)

Detalle en [`docs/INSTRUCCIONES_TECNICO_STAGING.md`](docs/INSTRUCCIONES_TECNICO_STAGING.md).

- [x] Migraciones `251`–`261` aplicadas en `zr-staging` (`259` capturas bugs, `260` solicitudes renumerada, `261` hardening seguridad `anon`/vistas).
- [x] Edge Function **`generar-casos`** desplegada en Staging (`--no-verify-jwt`).
- [ ] Configurar secretos Push / VAPID en Staging (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` en Vercel) y redeploy de `develop`.
- [ ] Activar **Leaked Password Protection** (HaveIBeenPwned) en Supabase Auth (Staging y Producción).

---

## Últimas entregas en `develop`

| Versión | Commit | Resumen corto |
|---|---|---|
| **`v2.20`** | *(actual)* | Auditoría integral: sincronizado `develop` con `mdavid/develop`, renumerada `260_prototipo_solicitudes_internas`, aplicadas migraciones `256`–`261` + `generar-casos` en `zr-staging`, cerradas brechas en `proxy.ts`, `/api/exam-review`, `/api/delete-exams`, timeouts BCV, `TextoRico.tsx`, `eslint.config.mjs` y limpieza de archivos huérfanos. |
| `v2.19` | `d700e70` | `ModalReporteBug.tsx` con pantalla detectada + captura opcional (`capturas-bugs`, migr. `259`). |
| `v2.18` | `ef0c7fa` | Estandarización documental (`README.md`, `docs/INDICE.md`, `docs/archivo/`), WiFi P3, prototipo `/solicitudes` (migr. `260`) y `ModalReporteBug` en portal. |
| `v2.17` | `0bd089d` | Extracción ligera de texto (`PDF`, `PPTX`, `DOCX`, `TXT`) en navegador (`lib/extraer-texto.ts` + migr. `258`) conectada a `generar-casos`. |
| `v2.16` | `f30236c` | `generar-casos` (`mode: 'banco'`) lee metadatos de `content_items`, `units` y `assignments` en paralelo. |
| `v2.15` | `7a8284e` | Banco de **Casos IA** en `/material`, gamificación, rúbrica rápida de taller + migr. `257`. |
| `v2.14` | `f03fb44` | Editor interactivo de calendario, Academia/Cohortes en 3 pasos, cierre ZR Cash, `/hoy` y `/panel` compactos + migr. `256`. |

---

## Qué sigue (próximos pasos)

1. Probar en Staging: Casos IA con PDF/PPTX, Evaluar en taller, Calendario interactivo, ZR Cash, `/solicitudes` y captura en Reportar un problema.
2. Configurar VAPID en Vercel Staging y activar Leaked Password Protection en Supabase Auth.
3. Cuando se autorice pase a Producción (`main`): pase selectivo manteniendo `/practicas` y `/solicitudes` retenidos en Staging, e incluir `261` (hardening seguridad) en `zr-prod`.

---

## Regla de mantenimiento de este archivo

- Al cerrar cada bloque desplegado a `develop`, actualizar **solo**: versión, tabla de últimas entregas (1 fila nueva, recortar si pasa de 8 filas) y checklist técnico.
- Mantenerlo por debajo de **100 líneas**.
