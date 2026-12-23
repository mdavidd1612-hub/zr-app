# Auditoría del Plan Maestro, Evaluación del Norte y Mapa de Faltantes — ZR App

**Fecha:** 22 de diciembre de 2026  
**Alcance:** Comparación directa de `CLAUDE.md` (24 épicos · 10 sprints) contra el código real en `develop` (`v2.13`) y Producción (`main`, `v2.05`).  
**Métricas reales del repositorio hoy:** `250` archivos de migración SQL (hasta `255_sistema_pagos_mensualidades_bcv.sql`), `18` Edge Functions, `95` pantallas (`page.tsx`), CI activo en `.github/workflows/ci.yml`.

---

## 1. Evaluación Honesta del Norte Estratégico

El documento maestro (`CLAUDE.md` §1.1) fija **3 objetivos permanentes**:
1. **(A) Automatizar** procesos manuales.
2. **(F) Facilitar flujos** del día a día.
3. **(E) Ayudar al estudiante a aprender mejor, de forma medible.**

### Veredicto actual del rumbo:
- **En (A) Automatizar y (F) Facilitar flujos vamos muy adelantados (~85%):** Se adelantaron piezas completas de los Sprints 7 y 8 (fusión de exámenes/tareas a Notas, Comunicados académicos con libro flotante, **ZR Cash** con tasa BCV actual/histórica y experiencia Cashea, rediseño del panel del profesor `/hoy`, tablas multi-resolución, refrigerio para personal).
- **En (E) Aprender mejor de forma medible vamos rezagados (~35%):** El corazón pedagógico que diferencia a ZR App de una app administrativa —el **ciclo semanal L–V** (Sprint 5), la **evaluación práctica digital en sábado real** (Sprint 6), la **encuesta de motivación y línea base** (Sprint 0) y los **indicadores 5, 6 y 7**— todavía está apagado (`CASOS_HABILITADO = false`), en prototipo retenido en Staging (`/practicas`), o sin construir.
- **Riesgo de dispersión:** Hay **8 versiones acumuladas en Staging (`v2.06` → `v2.13`)** que aún no llegan a Producción (`v2.05`). Mientras más grande sea la brecha entre `develop` y `main`, más riesgoso y costoso será el próximo pase a Producción.

---

## 2. Qué Llevamos Hecho (Producción vs. Staging)

### ✅ En Producción (`main` / `v2.05`) — Operativo con usuarios reales
- **Operación base:** 7 roles + multi-rol (`/elegir-rol`), flujo de inscripción Vendedor → Admin → planilla PDF/Excel → validación → primer acceso → carnet digital.
- **Asistencia y Cantina:** 2 QR separados (asistencia y refrigerio), ZR Coffee independiente.
- **Aula Virtual (Épico F):** Unidades con compuerta por certificación, visor PDF progresivo anti-OOM con zoom 300%, modo sin conexión (IndexedDB + `sw.js` v3), control opt-in de descarga (`allow_download`), bloques de texto, enlaces YouTube/Drive, mini-chequeo en videos/audios, tareas PDF, dudas por unidad + resumen IA.
- **Evaluaciones y Notas (Épicos H y J):** Exámenes con timer de servidor, calificación de redacciones, importación masiva Word/Excel/CSV, fusión automática a Notas, drag-and-drop de columnas.
- **Dirección y Calendario (Épicos N, V y U):** Cohortes, módulos, salones, calendario general (5 rangos, mover clases con choques), Comunicados académicos (N.11), Feedback micro/macro, Salud del sistema (`/monitoreo` con indicadores 1–4 y 8).

### 🟡 Adelantado solo en Staging (`develop` / `v2.06`–`v2.13`) — Listo para pulir y decidir pase
1. **ZR Cash (`v2.12`–`v2.13`, migr. 255):** Mis Pagos para estudiante, tasa BCV oficial/histórica (regla viernes→lunes), reporte con capture y bancos nacionales, validación admin con conversión `Bs. ↔ USD`, experiencia Cashea por niveles (1–6) + Modo Más Cuotas + Splash `ZR App → ZR Cash`.
2. **Panel Profesor `/hoy` (`v2.12`) y Tablas de Notas multi-resolución:** Tarjeta accionable, asistencia en vivo desplegable, bandeja de pendientes, vista Tarjetas en móvil y permiso de profesor para crear evaluaciones (migr. 254).
3. **Refrigerios de Personal y Profesores + Ticket Liquid Glass (`v2.08`–`v2.09`, migr. 249)** y **Escáner QR unificado (`v2.10`)**.
4. **Comunicados flotantes estilo libro (`v2.09`)**, **Biblioteca dual con trazabilidad de plantillas (migr. 251)**, **Lugares de práctica en salones (migr. 252)**, **Competencias por módulo + Logros en perfil (migr. 253)** y **Descarga offline reparada en iOS (`v2.11`)**.
5. **Prototipo de Casos + Evaluación Práctica (`/practicas`, migr. 247–248):** Retenido explícitamente en Staging hasta autorización expresa.

---

## 3. Inventario Exacto de Qué NO Está Trabajado Todavía (Sin Dejar Nada Fuera)

### A. Crítico / Alto impacto (P0–P1 — Sprints 0, 5, 6, 7 y 8)
| Área | Código | Qué falta exactamente |
|---|---|---|
| **Medición / Piloto** | `U.1`, `U.3`, `U.4` | Línea base práctica, **encuesta de motivación 6 ítems** (semanas 0, 6 y 12 en la app) y carga/export histórico de Odoo. |
| **Ciclo semanal L–V** | `E.1`–`E.7`, `G.2`–`G.7` | Activar flujo guiado diario del estudiante (Lunes guía, Martes sintético, Miércoles real, Jueves duda, **Viernes diagnóstica de 3 preguntas sin peso `E.7`**) y habilitar casos al estudiante tras revisión docente. |
| **Evaluación Práctica real** | `I.1`–`I.6`, `U.9`–`U.11` | Pasar `/practicas` de prototipo a flujo real de sábado conectado a las competencias de los 13 módulos (`I.6`) y alimentar **Indicadores 5 (ítems críticos), 6 (defensa técnica) y 7 (retención diferida)**. |
| **Progreso del estudiante** | `J.6`, `J.8` | Pantalla **"Qué falló y por qué"** con enlace al material de refuerzo (`J.6`) y simulador **What-If grades** (`J.8`). |
| **Exámenes** | `H.11`, `H.12` | Opción en la UI del constructor del profesor para activar **banco aleatorio de N preguntas por intento** (las columnas ya existen en BD). |
| **Lógica trasera ZR Cash** | `O.4`–`O.10` | Generación automática de mensualidades del día 1 por precio de programa, detector de referencias duplicadas, saldo a favor, recibo digital verificable, compresión de captures a ~180 KB, penalización de nivel por mora, **pagos en el calendario (`O.9`)** y definir conexión Odoo (`O.10`). |
| **Panel Profesor y Paneles Staff** | `L.2`, `R.2` | Vista **"Antes de la clase"** (`L.2`: dónde falló el grupo antes del sábado), compactar sección `04` de `/hoy`, unificar `/panel` (Admin/Dirección/Super Admin) al esquema limpio de `/hoy` y corregir el cierre de dudas respondidas (`status = 'respondida'`). |
| **Planificación Academia** | `N.7`, `N.8` | Reordenar módulos (`↑`/`↓`) en `/modulos`, asistente real de 3 pasos al crear corte en `/cohortes` y botón **"Autocompletar planificación de módulos"** en `CalendarioModulos.tsx`. |

### B. Cierre operativo y endurecimiento (P1–P2 — Sprints 9 y 10)
| Área | Código | Qué falta exactamente |
|---|---|---|
| **Dudas completas** | `X.7`, `X.8` | Adjuntar imagen en duda (`X.7`) y alertas automáticas de tiempo de respuesta por profesor (`X.8`). |
| **Gestión masiva e historial** | `N.13`, `N.14`, `M.11` | **Historial de cambios por estudiante** (traslados, bajas, reactivaciones) y **carga masiva de estudiantes por CSV**. |
| **Seguridad y cumplimiento** | `A.7`, `B.9`, `F.18`, `R.7` | **2FA (TOTP)** para admin/dirección/super_admin (`A.7`), conexión/validación formal **INCES** (`B.9`), límite de descargas por cuenta (`F.18`), **VAPID Web Push en Staging**, y auditoría **Lighthouse Accessibility ≥ 90** (`R.7`). |

### C. Backlog Futuro P3 (No entra en v1.0)
- **S** Egresados y comunidad (red social, bolsa de trabajo, CV) · **T** Simulador "el Estudio" y microlearning · **W** Tutor IA socrático · **C.12** Asistencia NFC · **O.11** Pasarela bancaria automática · **B.13** Firma digital en tablet · **F.20** Marca quemada en video.

---

## 4. Próximos Pasos Recomendados (En Orden Lógico)

1. **Paso 1 · Estabilizar y cerrar la brecha Staging → Producción (`v2.14`):**
   - Cerrar los 3 huecos de **ZR Cash** (generación automática de mensualidades día 1, detector de referencias duplicadas y compresión de captures), compactar la sección `04` de `/hoy`, unificar `/panel` y corregir el cierre de `doubts.status = 'respondida'`.
   - Configurar las claves **VAPID** en Staging (`docs/INSTRUCCIONES_TECNICO_STAGING.md` §6) y decidir con **Agente 2** el pase selectivo a Producción (`main`) de todo lo maduro (`v2.06`–`v2.14`, dejando `/practicas` en Staging si aún no se libera).
2. **Paso 2 · Retomar el corazón pedagógico (Sprints 5 y 6 + Medición U):**
   - Construir la **encuesta de motivación de 6 ítems** (`U.3`) y la **diagnóstica del viernes** (`E.7`).
   - Cargar las competencias de los 13 módulos, conectar el prototipo de `/practicas` con el currículo y encender los **Indicadores 5, 6 y 7** en `/monitoreo`, más **"Qué falló y por qué"** (`J.6`).
3. **Paso 3 · Cierre v1.0 (Sprints 9 y 10):**
   - Carga masiva CSV (`N.14`), historial de estudiante (`N.13`), imagen en dudas (`X.7`), banco aleatorio en UI (`H.11`), **2FA para staff** (`A.7`), validación **INCES** (`B.9`) y pulido final de accesibilidad (`R.7`).

---

## 5. Limpieza Documental Realizada Hoy
- ✅ **`CLAUDE.md` actualizado** (§1.2, §8 Mapa de 24 épicos, §10 Estado real de los 10 sprints, §12.4 versión actual y §14.1 historial).
- ✅ **`docs/INSTRUCCIONES_TECNICO_STAGING.md` corregido** (eliminada la contradicción de la migración `250` ya reemplazada por `254`).
- ℹ️ **`ESTADO.md` (raíz):** congelado desde el 1-ago-2026 (lo generaba `scripts/estado.mjs` para la Fase 1 vieja de 86 tareas). Se recomienda retirarlo o sustituir ese script más adelante para que no confunda a nuevas sesiones.
