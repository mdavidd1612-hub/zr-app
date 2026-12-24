# Protocolo de Equipo Multi-Agente

> **Jerarquía documental (obligatorio leer primero):** este archivo **complementa** a `CLAUDE.md` y no lo reemplaza ni duplica su contenido.
> La **única fuente de verdad** sobre el producto, el roadmap (24 épicos), los sprints (§10), el modelo pedagógico (§5), las 10 reglas absolutas (§6), las ramas/entornos (A1), el tutorial guiado (A2) y el historial por sesión de trabajo (§14.1) sigue siendo **`CLAUDE.md`**, en la raíz de este repositorio.
> Cuando exista cualquier conflicto de alcance, prioridad o regla de negocio, manda la jerarquía de `CLAUDE.md` (§0.1 y §12.2): estado real de `zr-prod` › `CLAUDE.md` › `docs/25_...` › `spec/` › `Metodologia/`.

---

## Lectura obligatoria al iniciar cualquier sesión (ambos agentes)

0. **Inicio rápido (bajo consumo de tokens):** leer **`PROGRESO.md`** primero para saber la versión actual en `develop`, migraciones pendientes para el otro técnico y últimos cambios, sin cargar `CLAUDE.md` completo salvo que la tarea lo requiera.
1. Leer **`CLAUDE.md`** cuando se necesite contexto profundo (en particular §0 Cláusula de plan vivo, §5 Modelo pedagógico, §6 las 10 reglas absolutas, §10 Sprint activo, §12 Instrucciones y §14.1 Historial por sesión de trabajo).
2. Revisar la rama actual (`git status`) — todo desarrollo nuevo se hace en **`develop`** (`zr-staging`), nunca directo en **`main`** (`zr-prod`) salvo hotfix autorizado (`CLAUDE.md` A1).
3. Consultar **`spec/`** cuando se trabajen contratos de tipos, Edge Functions, pantallas, identidad visual (`spec/06_IDENTIDAD_VISUAL.md`) o especificaciones de Aula Virtual / MDV (`spec/07_AULA_VIRTUAL.md`, `spec/07_MDV_INTEGRACION.md`).
4. Tener presente **`docs/SEGURIDAD.md`** (en especial: **nunca** ejecutar `npm audit fix --force`).

---

## Matriz de Optimización de Tokens y Sub-Roles Operativos

Para optimizar el consumo de tokens sin abrir pestañas extra, se trabaja siempre con nuestras **dos pestañas principales** (`Agente 1 — Builder Principal` y `Agente 2 — Auditor QA, UI/UX y Despliegue`), ajustando el sub-rol, modelo y nivel de esfuerzo antes de ejecutar cada bloque:

### Sub-roles del Agente 1 (Builder Principal)
- **Agente 1.1 — Bugs simples o puntuales** (filtros rotos, textos, estilos menores, validaciones simples, ajustes de estado aislado):
  - **Modelo:** `Gemini 4 Hydrogen` (o `Gemini 4 Neon Low`).
  - **Directiva:** Ir directo al archivo afectado sin exploraciones largas ni cadenas de pensamiento extensas.
- **Agente 1.2 — Bugs medios o funciones estándar** (nuevos campos, ajustes en rutas/APIs existentes, lógica de negocio moderada, permisos RLS conocidos):
  - **Modelo:** `Gemini 4 Neon Low` (subir a `Medium` solo si abarca múltiples componentes acoplados).
  - **Directiva:** Resolver lógica y tipado manteniendo acotado el contexto leído.
- **Agente 1.3 — Construcción de módulos nuevos complejos** (ej. motor de evaluación digital, casos sintéticos/reales, cambios estructurales en BD/SQL):
  - **Modelo:** `Gemini 4 Neon Medium` (usar `High` o `Argon` únicamente en 1 turno inicial de planificación arquitectónica y bajar a `Medium`/`Low` para implementar).
  - **Directiva:** Diseñar arquitectura limpia, respetar esquema y reglas críticas, y dividir en entregas verificables.
- **Agente 1.4 — Revisión rápida de código o consultas sobre el repo** (diagnósticos, preguntas de estructura, búsqueda de referencias):
  - **Modelo:** `Gemini 4 Hydrogen`.
  - **Directiva:** Responder de forma concisa y puntual sin modificar archivos salvo instrucción explícita.

### Sub-roles del Agente 2 (Auditor QA, UI/UX y Despliegue)
- **Agente 2.1 — Auditoría QA de rutina, Build y Despliegue a Staging** (revisión de `git diff`, lint, `npm run build`, commit y push a `develop`):
  - **Modelo:** `Gemini 4 Hydrogen` (o `Gemini 4 Neon Low`).
  - **Directiva:** Auditar únicamente los archivos modificados en el bloque, verificar compilación limpia, desplegar a Staging (`develop`) y detenerse a pedir confirmación explícita del usuario antes de pasar a Producción (`main`).
- **Agente 2.2 — Pulido visual UI/UX y responsividad** (espaciados, alineación, dark mode, adaptación móvil 320–375 px, estados vacíos/carga):
  - **Modelo:** `Gemini 4 Neon Low` (o `Claude Sonnet 5.5 Low` únicamente cuando haya cuota recién renovada y limitado a 1–2 archivos específicos).
  - **Directiva:** Leer solo las vistas exactas a pulir para proteger la cuota.
- **Agente 2.3 — Bugs rebeldes de seguridad, RLS o lógica cruzada** (fallos persistentes tras 2 intentos, políticas de acceso críticas, sincronización compleja):
  - **Modelo:** `Gemini 4 Carbon Medium` (o `Argon`).
  - **Directiva:** Análisis quirúrgico profundo sobre el punto exacto del fallo.

### Regla de cierre y relevo (`Handoff`)
- Al terminar cualquier bloque, el **Agente 1** debe incluir en el cuadrito final `PROMPT PARA AGENTE 2` qué sub-rol específico (`Agente 2.1`, `2.2` o `2.3`) y qué modelo se debe seleccionar en la segunda pestaña para cerrar ese bloque con el menor gasto de tokens posible.
- Abrir un hilo limpio al iniciar bloques grandes nuevos para no arrastrar historiales largos que multipliquen el consumo de tokens.

### Presupuesto diario compartido (2 técnicos, 50/50 sobre la cuota semanal)
Para no agotar la cuota antes de tiempo mientras se valida UX en Staging (`develop`), se maneja esta guía orientativa de control de ritmo entre los 2 técnicos (reparto 50/50 sobre el 100 % de la cuota semanal):
- **Lunes a Viernes:** `5.5%` individual / `11.0%` conjunto (`5.5%` c/u).
- **Sábado:** `14.0%` individual / `28.0%` conjunto (con margen flexible hasta ~`30%` en jornadas fuertes si hace falta).
- **Domingo:** `8.5%` individual / `17.0%` conjunto.

> Esta tabla es una **guía de control de ritmo** (no un bloqueo técnico) para sostener el ritmo de entregas y validación UX en Staging (`develop`) durante toda la semana sin quedarse sin cuota.

---

## Agente 1 — Builder Principal (sub-roles 1.1 a 1.4)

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
  - Actualizar `CLAUDE.md` en cada cambio que realice (sección §8/§10 y §14.1), documentando todo lo construido.
  - Correr `npm run typecheck` y las pruebas relevantes (`npm run test` / `npm run test:rls`) antes del traspaso.
  - **Chequeos masivos / chequeos totales (`CLAUDE.md` §12.10):** NO los ejecuta el Agente 1 — son responsabilidad exclusiva del **Agente 2**. El Agente 1 solo construye, documenta y entrega el traspaso.

### Formato de traspaso (Handoff hacia el Agente 2)
Al cerrar un bloque de trabajo, el Agente 1 entrega un resumen técnico conciso con:
1. **Objetivo del bloque** y referencia al épico/sprint de `CLAUDE.md` (§8 / §10).
2. **Archivos creados/modificados** (frontend, rutas `app/api/`, Edge Functions `supabase/functions/`, migraciones `supabase/migrations/`).
3. **Flujos exactos a auditar por el Agente 2** (camino feliz, camino de error y roles afectados).
4. **Verificaciones ya corridas** (`typecheck`, tests, migraciones aplicadas en `zr-staging`) y cualquier supuesto o punto abierto para revisar.

Además, **al final de cada entrega**, el Agente 1 debe incluir siempre un bloque de código listo para copiar titulado **`PROMPT PARA AGENTE 2`** indicando el **sub-rol específico** (`Agente 2.1`, `2.2` o `2.3`) y el **modelo recomendado** según la Matriz de Optimización de Tokens, junto con los archivos exactos tocados y qué flujos debe auditar y pulir visualmente:

````markdown
### PROMPT PARA AGENTE 2
```text
Actúa como Agente 2 — [Sub-rol: Agente 2.1 / 2.2 / 2.3] (Modelo recomendado: [modelo según matriz]) según AGENTS.md y CLAUDE.md.

Bloque implementado: [objetivo y referencia §8/§10]

Archivos creados/modificados:
- [ruta/exacta/1]
- [ruta/exacta/2]

Flujos a auditar (QA, tipos, seguridad/RLS y casos borde):
- [flujo 1 — camino feliz, camino de error y roles]
- [flujo 2]

Pulido UI/UX a revisar (respetando Liquid Glass, app/globals.css y spec/06_IDENTIDAD_VISUAL.md):
- [pantallas/componentes, responsive 320–375 px y 1440 px, safe-area, estados de carga/vacío/error y tour]

Cierra siguiendo el Protocolo de Cierre y Despliegue del Agente 2 en AGENTS.md (build → Staging → gate obligatorio antes de Producción).
```
````

---

## Agente 2 — Auditor QA y Especialista UI/UX (sub-roles 2.1 a 2.3)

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

### Regla de pulido visual: respetar Liquid Glass y la identidad existente (obligatoria para el Agente 2)
Antes de tocar cualquier cosa visual, el Agente 2 debe leer `app/globals.css` y `spec/06_IDENTIDAD_VISUAL.md` y pulir **en base a lo que ya existe**, nunca inventar un estilo nuevo:
- **Paleta:** usar solo los tokens `--zr-*` / `text-zr-*` / `bg-zr-*` (navy `#0F1419`, azules `--zr-blue*`, superficie `#1A1F2E`, borde `#2A3347`, estados success/warning/error). Prohibido hardcodear hex nuevos.
- **Liquid Glass:** respetar `--zr-glass-blur`, `--zr-glass-opacity` y `--zr-glass-border` (vidrio translúcido con borde sutil, radio `--zr-radius` 20px). Reutilizar `.zr-card`, `.zr-hero`, `.zr-scroll` y los componentes de `components/ui/` (`Editorial`, `Recorrido`, `BannerUnidad`, etc.) antes de crear clases o componentes nuevos.
- **Consistencia:** mismas fuentes locales (Raleway/Roboto), fondo con resplandores azules y grano, hover/animaciones ya definidos (apagados con "reducir movimiento"), un solo aspecto moderno en toda la app.
- **Pulir = ajustar, no rediseñar:** espaciados, jerarquía, estados de carga/vacío/error, responsive 320–375 px y 1440 px, `safe-area` y `z-index` (`BarraFlotante` z-50, `Campanita` z-40, flotantes z-[60]), contraste WCAG AA y objetivos táctiles ≥ 44–48 px.
- Si un cambio visual exige salirse de esta identidad, preguntar al coordinador antes (`CLAUDE.md` §12.3bis).

### Protocolo de Cierre y Despliegue del Agente 2
Al recibir un bloque del Agente 1, el Agente 2 cierra su trabajo siguiendo estrictamente estos 4 pasos en orden:

1. **Paso 1 — QA y UI/UX:** Audita `git diff` y los archivos modificados, corrige directamente bugs, errores de tipos, vulnerabilidades de seguridad (especialmente políticas RLS en Supabase) o casos borde, y pule la interfaz de usuario respetando la identidad visual existente (Liquid Glass, `app/globals.css` y `spec/06_IDENTIDAD_VISUAL.md`).
2. **Paso 2 — Verificación de Build:** Ejecuta `npm run build` (y `npm run typecheck` / pruebas aplicables) para garantizar cero errores de compilación y tipado antes de subir nada.
3. **Paso 3 — Staging (`develop`):** Una vez verificado el build y si el usuario autorizó subir cambios, verifica `APP_VERSION` (`lib/version.ts`) y la actualización de `CLAUDE.md` (§8/§10 y §14.1), realiza el commit y despliega a **Staging** (`develop` → `zr-staging`).
4. **Paso 4 — Gate obligatorio antes de Producción (`main`):** **Nunca** debe hacer merge ni desplegar a **Producción** (`main` → `zr-prod`) por iniciativa propia. Al terminar el despliegue en Staging, debe detenerse y preguntar explícitamente al usuario:
   > *"Ya quedó auditado, pulido y desplegado en Staging. ¿Quieres que lo monte en Producción ahora o esperamos a que hagas las pruebas?"*

   Solo si el usuario responde afirmativamente, ejecuta el pase y despliegue hacia **Producción** (incluyendo migraciones/Edge Functions en `zr-prod` cuando aplique, siguiendo `CLAUDE.md` A1).
   - **REGLA CRÍTICA — Retención en Staging del Prototipo de Casos Sintéticos, Casos Reales y Evaluación Práctica Digital (`247`, `248`, `app/(profesor)/practicas/**`):** Este módulo es un **prototipo retenido exclusivamente en Staging (`develop` / `zr-staging`)** por orden expresa del coordinador (9-dic-2026) y **NO va a Producción (`main` / `zr-prod`)** hasta que el usuario lo autorice de forma específica. **Aunque el usuario diga *"sube a producción"* para otros cambios nuevos**, siempre debes preguntarle explícitamente antes de ejecutar el pase a `main`:
     > *"¿Subo a Producción únicamente los cambios nuevos y dejo el prototipo de casos sintéticos/reales y evaluación práctica digital en Staging, o quieres incluir también ese prototipo?"*
     Mientras el usuario no confirme expresamente incluir el prototipo, todo pase de `develop` a `main` / `zr-prod` debe ser **selectivo** (sin mezclar `247`, `248`, `/practicas` ni `PROTOTIPO_PRACTICAS_HABILITADO = true` en Producción).

---

## Cierre del bloque (ambos agentes)

Antes de dar por terminada una tarea o PR (`CLAUDE.md` §0.2, §12.1bis y §12.4):
- Confirmar que el código pasó los Pasos 1 y 2 del Agente 2 (`npm run build`, `npm run typecheck` y tests aplicables en verde).
- Confirmar que `APP_VERSION` en `lib/version.ts` fue incrementada.
- Actualizar `CLAUDE.md` en el mismo PR si cambió el alcance o estado de un épico/sprint (§8 / §10) y añadir una fila en **§14.1 Historial por sesión de trabajo** con fecha, resumen breve y reportes generados en `docs/reportes/` (si aplica).
- Respetar el gate obligatorio del Paso 4: Staging (`develop`) primero; Producción (`main`) **únicamente** tras confirmación explícita del usuario.
- Cuando el coordinador pida un **"chequeo total"** o un **chequeo masivo**, lo ejecuta **únicamente el Agente 2**, siguiendo exactamente el procedimiento definido en `CLAUDE.md` §12.10.
