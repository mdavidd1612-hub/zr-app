# PROGRESO — ZR App (relevo rápido entre sesiones y técnicos)

> **Para cualquier conversación o agente nuevo:** lee **este archivo primero** (~80 líneas) en lugar de cargar `CLAUDE.md` completo (2.100+ líneas). Consulta `CLAUDE.md` solo si necesitas reglas de negocio profundas o arquitectura histórica.

**Última actualización:** 29-dic-2026  
**Rama de trabajo:** `develop` (`c:\Dev\ZR App`) — **nunca** tocar `main` (`zr-prod`) sin autorización.  
**Staging Vercel:** https://zr-app-git-develop-mt-projects12.vercel.app

---

## Estado actual de versiones

| Entorno | Rama | Versión | Supabase ref | Notas |
|---|---|---|---|---|
| **Staging (pruebas)** | `develop` | **`v2.21`** | `iazqmnfekulxjcqelzog` | Migraciones `256`–`262` (116 casos PTMA) y `generar-casos` v2 activos en Staging |
| **Producción** | `main` | **`v2.11`** (en `mdavid/main`) | `hagbqhnittynxebdssua` | Subidos bugfixes + hardening (`261`) + capturas bugs (`259`); prototipos en Staging |

---

## Checklist técnico (Supabase Staging)

Detalle en [`docs/INSTRUCCIONES_TECNICO_STAGING.md`](docs/INSTRUCCIONES_TECNICO_STAGING.md).

- [x] Migraciones `251`–`262` aplicadas en `zr-staging` (`259` capturas bugs, `260` solicitudes renumerada, `261` hardening seguridad `anon`/vistas, `262` banco curado de 116 casos sintéticos PTMA/PFTA).
- [x] Edge Function **`generar-casos`** v2 desplegada en Staging (`--no-verify-jwt`, corregido esquema `module_competencies`).
- [ ] Configurar secretos Push / VAPID en Staging (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` en Vercel) y redeploy de `develop`.
- [ ] Activar **Leaked Password Protection** (HaveIBeenPwned) en Supabase Auth (Staging y Producción).

---

## Últimas entregas en `develop`

| Versión | Commit | Resumen corto |
|---|---|---|
| **`v2.21`** | *(actual)* | **Bitácora de Taller PTMA (116 casos curados) + armonía visual en Inicio estudiante** (y **`v2.11`** selectivo en `main`/`zr-prod` con bugfixes, `259` capturas bugs y `261` hardening): storytelling de rangos técnicos (`lib/casos-storytelling.ts`), 14 ilustraciones blueprint cohesivas (`IlustracionCasoSVG.tsx`), `/caso` visual en 2 pasos, Inicio (`app/(app)/page.tsx`) sin duplicados con la barra inferior y migr. `262` con 8–9 casos reales por cada uno de los 14 módulos PTMA. |
| `v2.20` | `28d9d94` | Auditoría integral: sincronizado `develop`, renumerada `260`, aplicadas `256`–`261` en `zr-staging`, cerradas brechas en `proxy.ts`, `/api/exam-review`, `/api/delete-exams`, timeouts BCV y `TextoRico.tsx`. |
| `v2.19` | `d700e70` | `ModalReporteBug.tsx` con pantalla detectada + captura opcional (`capturas-bugs`, migr. `259`). |
| `v2.18` | `ef0c7fa` | Estandarización documental (`README.md`, `docs/INDICE.md`, `docs/archivo/`), WiFi P3, prototipo `/solicitudes` (migr. `260`) y `ModalReporteBug` en portal. |
| `v2.17` | `0bd089d` | Extracción ligera de texto (`PDF`, `PPTX`, `DOCX`, `TXT`) en navegador (`lib/extraer-texto.ts` + migr. `258`) conectada a `generar-casos`. |
| `v2.16` | `f30236c` | `generar-casos` (`mode: 'banco'`) lee metadatos de `content_items`, `units` y `assignments` en paralelo. |
| `v2.15` | `7a8284e` | Banco de **Casos IA** en `/material`, gamificación, rúbrica rápida de taller + migr. `257`. |

---

## Qué sigue (próximos pasos)

1. Probar en Staging: Casos IA con PDF/PPTX, Evaluar en taller, Calendario interactivo, ZR Cash, `/solicitudes` y captura en Reportar un problema.
2. Configurar VAPID en Vercel Staging y activar Leaked Password Protection en Supabase Auth.
3. Cuando se autorice pase a Producción (`main`): pase selectivo manteniendo `/practicas` y `/solicitudes` retenidos en Staging, e incluir `261` (hardening seguridad) en `zr-prod`.

---

## Regla de mantenimiento de este archivo

- Al cerrar cada bloque desplegado a `develop`, actualizar **solo**: versión, tabla de últimas entregas (1 fila nueva, recortar si pasa de 8 filas) y checklist técnico.
- Mantenerlo por debajo de **100 líneas**.
