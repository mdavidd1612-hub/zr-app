# Índice Maestro de Documentación — ZR App

Estándar de organización documental para mantener el proyecto escalable y evitar duplicados o contradicciones.

---

## 1. Documentos activos (fuente de verdad)

| Documento | Propósito | Frecuencia de actualización |
|---|---|---|
| [`../PROGRESO.md`](../PROGRESO.md) | Relevo rápido entre sesiones y técnicos (<100 líneas) | Al cierre de cada bloque en `develop` |
| [`../CLAUDE.md`](../CLAUDE.md) | Plan maestro: reglas técnicas, 24 épicos, 10 sprints e historial | Al cerrar sprints, auditorías o decisiones de arquitectura |
| [`INSTRUCCIONES_TECNICO_STAGING.md`](INSTRUCCIONES_TECNICO_STAGING.md) | Comandos exactos de migraciones, Edge Functions y secretos en Staging | Cada vez que hay una migración o función nueva |
| [`SEGURIDAD.md`](SEGURIDAD.md) | Checklist y políticas de seguridad / LOPNNA | Ante cambios de RLS, Auth o Storage |
| [`roles-y-permisos-sistema-inscripciones.md`](roles-y-permisos-sistema-inscripciones.md) | Matriz de roles y permisos de inscripción | Ante cambios en roles |

---

## 2. Reportes y auditorías recientes (`docs/reportes/`)

Los reportes son fotografías fechadas (`YYYY-MM-DD`); no se editan retroactivamente.

- [`reportes/auditoria_plan_maestro_2026-12-22.md`](reportes/auditoria_plan_maestro_2026-12-22.md) — Auditoría vigente del Plan Maestro (24 épicos, 10 sprints y brecha Staging vs Producción).
- [`reportes/chequeo_total_produccion_2026-12-08.md`](reportes/chequeo_total_produccion_2026-12-08.md) y [`reportes/chequeo_total_staging_2026-12-08.md`](reportes/chequeo_total_staging_2026-12-08.md) — Chequeos integrales de ambos entornos.
- [`reportes/plan_paso_a_produccion_2026-11-20.md`](reportes/plan_paso_a_produccion_2026-11-20.md) y [`reportes/paso_a_produccion_2026-11-21.md`](reportes/paso_a_produccion_2026-11-21.md) — Referencia del proceso de pase a Producción.

---

## 3. Especificaciones técnicas (`spec/`)

- [`../spec/01_SETUP.md`](../spec/01_SETUP.md) · [`02_CONTRATOS.md`](../spec/02_CONTRATOS.md) · [`03_EDGE_FUNCTIONS.md`](../spec/03_EDGE_FUNCTIONS.md) · [`04_PANTALLAS.md`](../spec/04_PANTALLAS.md) · [`05_PRUEBAS.md`](../spec/05_PRUEBAS.md) · [`06_IDENTIDAD_VISUAL.md`](../spec/06_IDENTIDAD_VISUAL.md) · [`07_AULA_VIRTUAL.md`](../spec/07_AULA_VIRTUAL.md).

---

## 4. Documentos históricos / archivo (`docs/archivo/` y `docs/00_*..26_*`)

- **`docs/archivo/`:** documentos antiguos retirados de la raíz (`ESTADO.md`, `CONTEXTO.md`, `GUIA_PRUEBA_FLUJO.md`, `INFORME_MOCKUPS_FLUJO_COMPLETO.md`, `plan-ejecucion-sistema-inscripciones.md`). Se conservan solo como histórico; **no usar como fuente de verdad**.
- **`docs/00_*` a `docs/26_*` y `CLAUDE_AGENTS_viejo_2026-10-30.md`:** iteraciones históricas previas a la consolidación en `CLAUDE.md`.
- **`docs/fuentes/`:** documentos originales (PDF/DOCX) recibidos de negocio/dirección.

---

## Regla de higiene documental

1. **No crear `.md` sueltos en la raíz.** Todo reporte nuevo va en `docs/reportes/<tema>_YYYY-MM-DD.md`; toda especificación o diseño va en `docs/superpowers/specs/` o `spec/`.
2. **Una sola fuente por dato:** estado vivo → `PROGRESO.md`; plan maestro → `CLAUDE.md`; pasos de Staging → `docs/INSTRUCCIONES_TECNICO_STAGING.md`.
