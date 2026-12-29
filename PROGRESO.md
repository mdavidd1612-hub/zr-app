# PROGRESO — ZR App (relevo rápido entre sesiones y técnicos)

> **Para cualquier conversación o agente nuevo:** lee **este archivo primero** (~80 líneas) en lugar de cargar `CLAUDE.md` completo (2.100+ líneas). Consulta `CLAUDE.md` solo si necesitas reglas de negocio profundas o arquitectura histórica.

**Última actualización:** 28-dic-2026  
**Rama de trabajo:** `develop` (`c:\Dev\zr-app-staging`) — **nunca** tocar `main` (`zr-prod`) sin autorización.  
**Staging Vercel:** https://zr-app-git-develop-mt-projects12.vercel.app

---

## Estado actual de versiones

| Entorno | Rama | Versión | Supabase ref | Notas |
|---|---|---|---|---|
| **Staging (pruebas)** | `develop` | **`v2.19`** | `iazqmnfekulxjcqelzog` | Activo para pruebas y UX |
| **Producción** | `main` | `v2.05` (aprox.) | Producción | Prototipo `/practicas` retenido en Staging |

---

## Checklist pendiente para el otro técnico (Supabase Staging)

Detalle exacto y comandos en [`docs/INSTRUCCIONES_TECNICO_STAGING.md`](docs/INSTRUCCIONES_TECNICO_STAGING.md).

- [x] Migraciones `251`, `252`, `253`, `254` (reemplaza `250`) y `255` aplicadas en `zr-staging`.
- [ ] Aplicar **`supabase/migrations/256_cierre_zrcash_academia_calendario_permisos.sql`** (`v2.14`).
- [ ] Aplicar **`supabase/migrations/257_casos_ia_banco_gamificacion_rubrica_rapida.sql`** (`v2.15`).
- [ ] Aplicar **`supabase/migrations/258_material_texto_extraido_ia.sql`** (`v2.17`).
- [ ] Aplicar **`supabase/migrations/259_reporte_bug_captura.sql`** (`v2.19` — capturas en Reportes de bugs).
- [ ] Redesplegar Edge Function **`generar-casos`** en Staging:
  `supabase functions deploy generar-casos --no-verify-jwt`
- [ ] Configurar secretos Push / VAPID en Staging (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` en Vercel) y redeploy de `develop`.

---

## Últimas entregas en `develop`

| Versión | Commit | Resumen corto |
|---|---|---|
| **`v2.19`** | *(actual)* | `ModalReporteBug.tsx` ahora muestra la pantalla detectada (`ruta` + versión) y permite adjuntar una captura opcional (comprimida en navegador). Vista previa en **Monitoreo → Reportes de bugs** + migr. `259` (bucket privado `capturas-bugs`). |
| `v2.18` | `6006558` | Fix visual en `ModalReporteBug.tsx`: ahora se renderiza con `createPortal(..., document.body)` y `z-[90]` para no quedar tapado detrás del encabezado de la página (p. ej. Monitoreo) por el `sticky` de `BarraLateral`. |
| `v2.17` | `0bd089d` | Extracción ligera de texto (`PDF`, `PPTX`, `DOCX`, `TXT`) en el navegador al subir material (`lib/extraer-texto.ts` + migr. `258`), conectada a `generar-casos` para que los **Casos IA** lean dentro de guías y presentaciones. Se crea este `PROGRESO.md` para relevo ligero. |
| `v2.16` | `f30236c` | `generar-casos` (`mode: 'banco'`) lee metadatos de `content_items`, `units` y `assignments` en paralelo. |
| `v2.15` | `7a8284e` | Banco de **Casos IA** en `/material` (`VistaCasosIABiblioteca.tsx`), gamificación (XP, racha, insignias), rúbrica rápida de taller (`EvaluacionRapidaTaller.tsx` individual/equipo), se oculta pestaña "Reales hoy" en `/practicas` + migr. `257`. |
| `v2.14` | `f03fb44` | Editor interactivo de calendario (`estirar`, `mover`, `picar`, `unir`), Academia/Cohortes en 3 pasos, cierre ZR Cash (folio recibo, saldo a favor, referencias duplicadas, compresión de capture), `/hoy` y `/panel` compactos, inscripción en 2 pasos + migr. `256`. |

---

## Qué sigue (próximos pasos)

1. Técnico aplica migraciones **`256`**, **`257`**, **`258`** y redespliega **`generar-casos`** en `zr-staging`.
2. Probar en Staging:
   - Subir un PDF/PPTX corto en Biblioteca o Unidades → generar un lote en **Biblioteca → Casos IA** y verificar que los casos citen el contenido real.
   - Probar flujo **Evaluar en taller** (individual 10 seg y por equipo 2–6).
   - Probar **Calendario** interactivo, **Academia** y **ZR Cash** (`v2.14`).
3. Opcional siguiente bloque: tarjeta **"Reto del día"** en `/hoy` del estudiante cuando haya casos publicados en su módulo.
4. Cuando se autorice pase a Producción (`main`): revisar qué features suben (manteniendo `/practicas` como prototipo hasta validar).

---

## Regla de mantenimiento de este archivo

- Al cerrar cada bloque desplegado a `develop`, actualizar **solo**: versión, tabla de últimas entregas (1 fila nueva, recortar si pasa de 8 filas) y checklist del técnico.
- Mantenerlo por debajo de **100 líneas** para que abrir una conversación nueva sea rápido y consuma pocos tokens.
