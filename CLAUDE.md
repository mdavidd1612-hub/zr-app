# 26 · PAQUETE COMPLETO PARA EL TÉCNICO — ZR APP

> **Qué es este documento:** todo lo que el técnico y su IA necesitan para trabajar en ZR App, en un solo lugar — el "qué construir" y el "cómo construir". Reemplaza y consolida: `docs/24_...`, `docs/25_...`, el `CLAUDE.md` viejo, el plan de sprints, la plantilla de reporte y las instrucciones para la IA.
> **Fecha:** 26 de octubre de 2026 (fusionado con el `docs/26_...` que había quedado aparte el 7 de noviembre de 2026 — ver nota abajo).
> **Autor:** Vita (Pedro para producto, Marco para técnico)
> **Jerarquía:** este archivo (`CLAUDE.md`, en la raíz del repo) es la **única fuente de verdad** — manda en el "qué construir", "en qué orden" y "cómo construir". Es el que toda IA de código lee automáticamente al abrir el repo, por eso es el que se mantiene.
>
> **Nota del 7-nov-2026:** este documento y `docs/26_PAQUETE_COMPLETO_TECNICO_OCT2026.md` se habían separado — cada uno tenía secciones que el otro no tenía (distintas sesiones editaban uno u otro sin saber que existían dos copias). Se reconciliaron en uno solo, aquí en `CLAUDE.md`, porque es el que se carga solo. `docs/26_...` queda como archivo histórico/redirección — no se vuelve a editar.

---

## ÍNDICE

- **PARTE I — Contexto y plan vivo** (§0 a §4)
- **PARTE II — Modelo pedagógico y marco de medición** (§5 a §7)
- **PARTE III — Catálogo de funciones (24 épicos)** (§8)
- **PARTE IV — Flujogramas por rol** (§9)
- **PARTE V — Plan de ejecución con fechas reales** (§10)
- **PARTE VI — Plantilla de reporte del técnico** (§11)
- **PARTE VII — Instrucciones para la IA del técnico** (§12)
- **PARTE VIII — Preguntas abiertas y decisiones tomadas** (§13)
- **PARTE IX — Historial** (§14)

---

# PARTE I — CONTEXTO Y PLAN VIVO

## 0. CLÁUSULA DE PLAN VIVO

### 0.1 Jerarquía de decisión

Cuando algo no coincide con este documento:

1. **No te detengas en seco diciendo "no coincide con el roadmap".** Esa reacción es la que hizo que el técnico pidiera reconstruir el documento maestro.
2. **Di en una línea** qué contradice.
3. **Pregunta a Pedro (producto) o Marco (técnico)** si procedes.
4. **Si dicen "procede", procedes.** Y en el mismo PR actualizas este documento (§8 el épico, §10 el sprint si cambia alcance).

### 0.2 Regla de actualización

Este documento se actualiza **en el mismo PR** que la función. Un PR que agrega función sin actualizar este documento está incompleto.

### 0.3 Qué significa "plan vivo"

Esto es la mejor foto del plan hoy, no una ley. Fechas, prioridades, épicos y funciones pueden cambiar. Lo que no cambia:
- La metodología pedagógica (§5).
- El marco de medición (§7).
- La estructura del documento.

---

## 1. QUÉ ES ZR APP

PWA (web instalable) para la academia técnica ZR Mecademy, Venezuela. Clases los sábados. ~20 estudiantes activos hoy (grupo piloto), planificado para múltiples cohortes simultáneas. Edades 15-25.

Es un **aula virtual completa** que cubre: identidad, inscripción, asistencia, materiales (E-Learning), exámenes, evaluación práctica, notas, feedback, finanzas por cuotas, cantina interna (ZR Coffee), métricas de dirección. **7 roles reales**.

### 1.1 Los 3 objetivos permanentes

Toda función debe mover al menos uno:

1. **Automatizar** procesos manuales (A)
2. **Facilitar flujos** del día a día (F)
3. **Ayudar al estudiante a aprender mejor**, medible (E)

### 1.2 Estado actual (actualizado 22-dic-2026)

**Producción (`main` / `zr-prod`, `v2.05`) y Staging (`develop` / `zr-staging`, `v2.14`) operativos en paralelo.**
- **251 archivos de migración** en el repo (hasta `256_cierre_zrcash_academia_calendario_permisos.sql`), **7 roles reales**, **18 Edge Functions**, **95 pantallas (`page.tsx`)** y CI activo en `.github/workflows/ci.yml`.
- **En Producción (`v2.05`):** Aula Virtual / Unidades completas, visor PDF progresivo anti-OOM + zoom + modo sin conexión real (IndexedDB + `sw.js` v3), control opt-in de descarga (`allow_download`), Comunicados académicos (N.11), Notas fusionadas con exámenes/tareas, Calendario general, Asistencia/Refrigerio QR, ZR Coffee y Finanzas básica.
- **Adelantado en Staging (`v2.06`–`v2.14`, pendiente de pase a Producción):** **ZR Cash completo** (pagos BCV actual/histórico, generación de mensualidades en lote, detector de referencias repetidas, saldo a favor, recibo digital con folio, vencimientos en calendario del estudiante y experiencia Cashea por niveles), **Editor interactivo de Calendario y Planificación** (estirar, mover, picar vacaciones, unir y auto-planificar en todas las vistas), **Creador de Programas completos + asistente de 3 pasos de Cortes + reordenamiento de módulos**, permisos multi-rol depurados para Dirección Académica, paneles `/hoy` y `/panel` compactos sin cascadas de red, inscripción guiada en 2 pasos, banco aleatorio de preguntas en exámenes y prototipo aislado de Casos + Evaluación Práctica (`/practicas`, retenido en Staging por orden del 9-dic-2026).

**Alerta de escalabilidad:** la infraestructura debe sostener múltiples cohortes simultáneas desde ya. No construir pensando en 20 estudiantes; construir pensando en 200.

---

## 2. ROLES Y RESPONSABILIDADES

### 2.1 Los 7 roles

| Rol | Qué hace |
|---|---|
| **Estudiante** | Carnet, QR, materiales, casos, exámenes, notas, dudas, feedback, estado de cuenta |
| **Profesor** | Asistencia, materiales de su módulo, casos manuales, evaluación práctica, notas, dudas, feedback agregado |
| **Admin** | Operativo diario: validar inscripciones, mostrar QR, ficha de estudiantes, validar capturas de pago |
| **Dirección Académica** | **Todo lo académico**: profesores, cohortes, módulos, salones, horarios, currículo, comunicados, aprobación de contenido, salud del sistema |
| **Super Admin** | Todo + editar `system_config` |
| **Vendedor** | Captura inicial de leads (pre-inscripción) |
| **ZR Coffee** | Inventario y ventas de la cantina (independiente) |

### 2.2 Multi-rol

Una persona puede tener varios roles (`profile_roles`, muchos a muchos). Pantalla `/elegir-rol`.

### 2.3 División Admin vs Dirección Académica

- **Admin**: operativo del día. Ficha de alumno, asistencia de hoy, validar capturas de pago, mostrar QR.
- **Dirección Académica**: todo lo académico. Cohortes, módulos, profesores, salones, horarios, currículo, comunicados, aprobación de contenido, los 8 indicadores.
- **Mostrar QR en pantalla**: admin, dirección y super_admin.

---

## 3. FLUJO DE INSCRIPCIÓN (crítico, nuevo)

Reemplaza la idea de "consentimiento parental digital" por el modelo real que ya usa la academia.

```
LEAD (fuera del taller o en primera visita)
  ↓ Vendedor abre la app, crea perfil con:
  ↓   - Nombre, correo, cédula
  ↓   - Si menor: datos del padre
  ↓ Estudiante queda "pre-inscrito"
  ↓
IMPRESIÓN
  ↓ Sistema genera documento de inscripción
  ↓ Admin lo imprime
  ↓
DÍA DE INSCRIPCIÓN (físico)
  ↓ Estudiante llega (con el padre si menor)
  ↓ Firman la hoja física
  ↓ Pagan la inscripción
  ↓
VALIDACIÓN POR ADMIN
  ↓ Admin verifica firma + pago
  ↓ Marca estudiante como "activo"
  ↓ Sistema genera clave temporal
  ↓ Admin entrega credenciales
  ↓
PRIMER ACCESO
  ↓ Estudiante descarga la PWA desde la web
  ↓ Entra con correo + cédula + clave temporal
  ↓ Cambia la clave
  ↓ Completa perfil (datos INCES, foto)
  ↓ Acepta T&C
  ↓ Sistema emite carnet digital con QR
  ↓
LISTO para primera clase
```

**Futuro:** convertir la hoja física en firma digital en tablet (B.13).

---

## 4. QUÉ NO SE CONSTRUYE (decisiones de producto)

- Mensajería privada entre usuarios.
- Reprobación automática por inasistencia.
- Bloqueo de acceso físico al taller.
- Google Classroom.
- Comparación entre estudiantes visible para ellos.
- Red social (en el futuro sí, no ahora).

Estas no se construyen ahora. Si Pedro cambia alguna, se actualiza este documento.

---

# PARTE II — MODELO PEDAGÓGICO Y MARCO DE MEDICIÓN

## 5. MODELO PEDAGÓGICO

Las 4 reglas, los 4 estados de dominio, el ciclo semanal, los 5 niveles de IA. Esto es la pedagogía que la app refleja. Rescatado de `metodologia/01_MODELO.md`.

### 5.1 Las 4 reglas del modelo

**Regla 1 — La nota nace el sábado.** El trabajo digital de lunes a viernes no produce nota. Es registro y evidencia de participación. La nota sale del examen y la evaluación práctica del sábado.

**Regla 2 — Los puntos críticos no promedian.** Un ítem crítico es un paso que en el taller real mata a alguien (no usar guantes con electrolito, no desconectar borne negativo primero). Fallar uno **no baja la nota**: marca la evaluación como "requiere refuerzo" y genera una alerta al profesor.

**Regla 3 — Repetir no castiga.** El número de intento se registra pero **no afecta la nota final**. La nota es el estado de dominio alcanzado, no el promedio de los tramos.

**Regla 4 — La compuerta es señal, no bloqueo.** Un estudiante que llega al sábado sin trabajar la semana queda señalado al profesor, pero no se le prohíbe entrar. Nadie se queda fuera del taller por no haber abierto la app.

### 5.2 Los 4 estados de dominio

| Estado | Cuándo | Qué significa |
|---|---|---|
| **Dominada** | nota ≥ 16 | Lo hace solo y lo sabe explicar |
| **En desarrollo** | nota ≥ umbral de aprobación | Aprueba, le falta soltura |
| **Requiere refuerzo** | por debajo del umbral | Hay que volver sobre esto |
| **Pendiente** | todavía no se evalúa | No ha llegado su sábado |

**Umbrales:** 12 por defecto, 10 solo primer módulo. De `system_config`, nunca hardcoded.

**Fórmulas:**
- Nota práctica = `checklist × 70% + defensa técnica × 30%`, sobre 20
- Nota del módulo = `teórico × 50% + práctica × 50%`

### 5.3 El ciclo semanal — una tarea por día

| Día | Qué hace el estudiante | Peso |
|---|---|---|
| Lunes | Lee la guía de la semana | Ninguno |
| Martes | Caso **sintético** | Ninguno |
| Miércoles | Caso **real** del taller | Ninguno |
| Jueves | Manda su duda de la semana | Ninguno |
| Viernes | Diagnóstica corta de 3 preguntas | Ninguno |
| Sábado | Clase + evaluación práctica + examen | **Todo** |

**La duda del jueves es el guion de la clínica del sábado.** El profesor la recibe agrupada por tema. No es anónima (necesita saber a quién volver).

### 5.4 El caso en 4 pasos

Hipótesis → qué medirías → razonamiento → **qué tan seguro estás**.

La referencia no se revela hasta completar los 4. Al revelarla se le devuelve la calibración.

El cruce que más enseña: **acertó = NO, confianza = ALTA** → *"Estabas seguro y no era."*

### 5.5 Los 5 niveles de IA

| Nivel | Qué se permite | Dónde |
|---|---|---|
| **N0** | Sin IA | Exámenes y evaluación práctica del sábado |
| **N1** | IA como tutor — explica, no resuelve | Guía de la semana |
| **N2** | IA como asistente — ayuda a redactar | Razonamiento del caso |
| **N3** | IA como copiloto — se usa y **se declara** | Trabajos largos |
| **N4** | IA como **objeto de auditoría** — el estudiante la critica | Avanzado |

El control real es presencial. El sábado se evalúa sin dispositivos.

---

## 6. 10 REGLAS ABSOLUTAS TÉCNICAS

Del `CLAUDE.md` existente. Siguen vigentes.

1. **Nunca escribas una tabla sin RLS.**
2. **Nunca calcules notas, aprobaciones ni validaciones de QR en el navegador.** Edge Functions, servidor.
3. **Nunca envíes `exam_questions.correct_answer` al estudiante.** Usa `v_exam_questions_student`.
4. **Nunca uses `service_role` en navegador.** Solo Edge Functions y rutas servidor Next.
5. **Nunca escribas un número de negocio en código.** Vienen de `system_config`.
6. **Nunca edites una migración ya aplicada.** Crea una nueva.
7. **Nunca implementes reprobación automática por inasistencia.**
8. **Nunca implementes bloqueo de acceso físico.**
9. **Nunca permitas que el rol venga del cliente.**
10. **Nunca construyas nada de Fase 2 o Fase 3** (salvo las excepciones ya aprobadas: Finanzas y ZR Coffee).

---

## 7. MARCO DE MEDICIÓN

### 7.1 Los 3 niveles

| Nivel | Qué mide | Cada cuánto |
|---|---|---|
| **Línea base** | Antes vs después del piloto, con grupo de control | Al empezar y al cerrar trimestre |
| **8 indicadores** | Si el modelo semanal funciona | Cada 2 semanas |
| **Métrica por función** | Si la función se usa y da valor | Continuo, dashboard dirección |

### 7.2 Grupo piloto

**Decisión tomada:** los 20 estudiantes actuales son el piloto. Noviembre arranca nuevo módulo con ellos.

**Lo que falta capturar antes de noviembre:**
- Prueba práctica común (U.1).
- Encuesta de motivación 6 ítems, semana 0 (U.3).
- Export histórico de 3 cohortes anteriores de Odoo (U.4).

### 7.3 Los 8 indicadores explicados con ejemplo real

Para una cohorte de 20 estudiantes haciendo módulo "Sistema de frenos":

**Indicador 1 — Completitud antes del sábado.** De los 20, cuántos llegaron al sábado habiendo terminado las tareas de la semana. *Ejemplo: 14/20 = 70%. Si está bajo, nadie usa la app entre semana.*

**Indicador 2 — Señalados por la compuerta.** Los que llegaron sin preparación. **No se les prohíbe entrar.** Es una señal al profesor. *Ejemplo: 6/20 señalados.*

**Indicador 3 — Dominio al primer intento.** Cuántos aprobaron a la primera. *Ejemplo: 15/20 dominaron "sangrar sistema" al 1er intento = 75%. Si alto, material bien. Si bajo, enseñar distinto.*

**Indicador 4 — Intentos hasta el dominio.** De los que no aprobaron a la primera, promedio de intentos. *Ejemplo: "ajustar freno de mano" promedio 2.8 intentos → alerta.*

**Indicador 5 — Fallo en ítems críticos. EL MÁS IMPORTANTE.** *Ejemplo: 8/24 fallaron "verificar presión antes de soltar el gato". El problema no está en los 8, está en que ese paso hay que enseñarlo distinto.*

**Indicador 6 — Nivel promedio de defensa técnica.** Promedio 1-4 de las respuestas orales. *Ejemplo: 2.8/4. Separa al que ejecutó de memoria del que entendió.*

**Indicador 7 — Retención diferida.** Cuestionario en semana 6 sobre contenido de semana 2. *Ejemplo: 65% recordaron. Es la diferencia entre pasar y aprender.*

**Indicador 8 — Asistencia y deserción.** El operativo básico, ya funciona con QR.

**Entrega automática:** los 8 van por correo a coordinación todos los lunes y están en `/inicio/salud` del panel de dirección.

### 7.4 Encuesta de motivación — 6 ítems

Escala 1-5, anónima. Semanas 0, 6 y 12.

1. Siento que estoy aprendiendo algo que voy a usar en un taller real.
2. **Sé exactamente qué me falta para dominar lo que estoy estudiando.**
3. **Cuando me equivoco, sé qué hacer para corregirlo.**
4. Puedo decidir cosas sobre mi propio aprendizaje.
5. **Si me esfuerzo más, mi resultado mejora.**
6. Me siento parte de un grupo que trabaja junto.

Ítems 2, 3 y 5 son los que la app debe mover primero. Si en semana 6 no se movieron, el problema es de **implementación, no de diseño**.

### 7.5 Qué NO se mide

- Tiempo dentro de la app.
- Comparaciones entre estudiantes visibles para ellos.
- Nada individual del feedback anónimo.

---

# PARTE III — CATÁLOGO DE FUNCIONES

## 8. LOS 24 ÉPICOS

Convenciones: **Estado** ✅ producción · 🟡 parcial · 🔴 no construido · **Prio** P0 crítica · P1 alta · P2 media · P3 futuro · **Obj** A automatizar · F facilitar · E educación.

> **Nota:** el detalle completo de las ~180 funciones individuales de los 24 épicos está en el documento `25_ROADMAP_MAESTRO_v2_OCT2026.md` que ya tienes. Aquí solo listo el mapa de épicos y las funciones nuevas o modificadas desde esa versión. Si vas a tocar código, lee el `25` para la función específica.

### Mapa de épicos (auditado contra código real el 22-dic-2026)

| Épico | Nombre | Prod (`v2.05`) | Staging (`v2.13`) | Qué falta realmente |
|---|---|---|---|---|
| A | Cimientos técnicos | ✅ | ✅ (90%) | A.7 2FA/TOTP para admin/dirección/super_admin (Sprint 10) |
| B | Identidad, acceso e inscripción | ✅ | ✅ (90%) | B.9 validación formal INCES · B.13 firma tablet (P3) |
| C | Asistencia y refrigerio (2 QR separados) | ✅ | ✅ | Mantener (Staging suma ticket Liquid Glass, personal y visor QR `v2.10`) |
| D | Diagnóstico de entrada | ✅ | ✅ | Mantener |
| E | Ciclo semanal (L–V) | 🔴 | 🟡 (25%) | Activar flujo diario L–V, diagnóstica viernes 3 preguntas (E.7) y casos activos |
| F | E-Learning / Aula Virtual | ✅ | ✅ (95%) | Límite de descargas por cuenta (F.18) · video con marca quemada (P3) |
| G | Casos (metodología PBL) | 🔴 | 🟡 (50%) | Prototipo en `/practicas` (retenido en Staging); falta habilitar al estudiante (`CASOS_HABILITADO`) |
| H | Evaluaciones (fusionadas con Notas) | ✅ | ✅ (90%) | UI en constructor para banco aleatorio de N preguntas (H.11/H.12) |
| I | Evaluación práctica digital | 🔴 | 🟡 (55%) | Prototipo en `/practicas` (retenido en Staging); falta conectar currículo (I.6) e indicadores 5–6 |
| J | Notas y progreso | ✅ | ✅ (85%) | J.6 "Qué falló y por qué" con guía · J.8 simulador What-If grades |
| K | Feedback | ✅ | ✅ | Mantener |
| L | Panel del profesor | 🟡 | 🟡 (80%) | L.2 "Antes de la clase" (diagnóstico del grupo) · compactar sección 04 de `/hoy` |
| M | Panel admin (operativo diario) | ✅ | ✅ (85%) | Unificar layout `/panel` al estándar de `/hoy` · M.11 carga masiva CSV |
| N | Dirección académica | ✅ | ✅ (85%) | N.13 historial de cambios por estudiante · N.14 carga masiva CSV · reordenar módulos y planificador automático |
| O | Finanzas "ZR Cash" (Cashea) | 🟡 (básico) | 🟡 (75%) | Generación automática mensualidades día 1, detector refs duplicadas, saldo a favor, recibo digital, compresión captures, pagos en calendario (O.9) y Odoo (O.10) |
| P | ZR Coffee (independiente) | ✅ | ✅ | Mantener (Staging suma reportes refrigerios programas/personal `v2.09`) |
| Q | PWA e instalación | ✅ | ✅ | Offline real IndexedDB + `sw.js` v3 (pulido en `v2.11`) |
| R | UX e interfaz | 🟡 | 🟡 (80%) | Unificar `/panel` y `/carga-ventas` · auditoría Lighthouse Accessibility ≥ 90 (R.7) |
| S | Egresados y comunidad | 🔴 | 🔴 | Backlog P3 futuro |
| T | Simulación y microlearning | 🔴 | 🔴 | Backlog P3 (`ELECTUDE_HABILITADO = false`) |
| U | Medición (8 indicadores + línea base) | 🟡 | 🟡 (45%) | U.1 línea base práctica · U.3 encuesta motivación 6 ítems · U.4 export Odoo · Indicadores 5, 6 y 7 |
| V | Calendario único | ✅ | ✅ (85%) | V.8 push recordatorio 24h antes · O.9 integrar fechas de pago |
| W | Tutor IA socrático | 🔴 | 🔴 | Backlog P3 futuro |
| X | Dudas mejoradas | 🟡 | 🟡 (70%) | X.7 adjuntar imagen en duda · X.8 alertas de tiempo de respuesta · cerrar `status='respondida'` |

### Totales reales (al 22-dic-2026, sobre 24 épicos)

- **12 épicos ✅** operativos (A, B, C, D, F, H, J, K, M, N, P, Q, V — algunos con pulidos menores pendientes).
- **8 épicos 🟡** en desarrollo activo o prototipo (E, G, I, L, O, R, U, X).
- **3 épicos 🔴** en Backlog P3 futuro (S, T, W) — ninguno bloquea el lanzamiento v1.0.
- **Brecha clave de despliegue:** Producción está en `v2.05` y Staging en `v2.13` (8 versiones de mejoras acumuladas en `develop` listas para evaluar pase selectivo a Producción).

### 8.1 Auditoría del 31-oct-2026 — Módulo E-Learning (Aula Virtual) ya construido en staging

Se auditó el documento "ZR App — Módulo E-Learning" contra `zr-staging` y el código (aplica §12.6). **El módulo está construido en `develop` → `zr-staging`, migraciones 174–187; NO está mergeado a `zr-prod` todavía (salvo el hotfix puntual de §8.3), y las tablas están vacías (estructura lista, falta cargar contenido).** Reutiliza tablas existentes: materiales = `content_items` (extendida), quizzes = `exams` (extendida), más `units`, `unit_items`, `material_progress`, `assignments`, `submissions`, `calendar_events`, `activity_log`, `doubts`/`doubt_responses`, `intervention_grants`.

**Estado de los 5 huecos de esta auditoría (actualizado 4-nov-2026) — los 5 están ✅ cerrados:**

| # | Hueco | Estado | Dónde |
|---|---|---|---|
| 1 | Exámenes configurables desde la app (tipo, nota mínima, intentos, enfriamiento) | ✅ Cerrado (nov 2026) | Épico H, bullet abajo |
| 2 | Compuerta real entre unidades (contradicción con §5.1 resuelta con el coordinador: compuerta por orden, no mapa manual) | ✅ Cerrado (migr. 185, nov 2026) | Épico F, bullet abajo |
| 3 | Mini-chequeo al terminar un video/audio (UI; la base ya existía desde migr. 177) | ✅ Cerrado (nov 2026) | Épico F, bullet abajo |
| 4 | UI de prerrequisitos/ventanas de visibilidad por ítem | ✅ Superado por el Hueco 2 — la compuerta por orden (migr. 185) reemplaza la necesidad de administrar `prerequisite_unit_id` a mano; no se construyó UI aparte porque dejó de hacer falta | — |
| 5 | Bloques de texto dentro de la unidad (pedido nuevo del coordinador, no del análisis original) | ✅ Cerrado (migr. 186/187, nov 2026) | Épico F, bullet abajo |

Lo que queda pendiente del módulo **no** son huecos del análisis — son faltantes ya conocidas del épico F/H de siempre (marca de agua, conversión PPTX/DOCX→PDF, YouTube embed, banco de preguntas aleatorio en el constructor, importación masiva de preguntas), listadas en los bullets 🔴/🟡 de abajo.

**Épico F (E-Learning) → 🟡 (antes 🔴).**
- ✅ Unidades: estados, `open_at`/`close_at`, visibilidad por elemento, prerrequisito (migr. 174)
- ✅ Visor embebido: PDF (pdf.js/canvas), imagen, audio, video nativo con URL firmada (`VisorMaterial.tsx`, migr. 175)
- ✅ Seguimiento por segmentos vistos (adelantar no cuenta) + guardado ~15s (migr. 177)
- ✅ Tareas: entrega PDF, descarga individual firmada, calificación inline (migr. 178)
- ✅ Calendario auto-alimentado + export iCal `fn_calendar_ical` (migr. 179)
- ✅ Dudas por unidad/material, FAQ, respuesta oficial, resumen IA `resumir-dudas` (migr. 180/182)
- ✅ **Compuerta real entre unidades por orden (migr. 185, nov 2026):** una unidad se bloquea solo si la unidad inmediatamente anterior tiene una certificación publicada sin aprobar. Bloqueo de contenido en RLS (no solo UI), unidad bloqueada visible con candado, y barra de materiales obligatorios que traba la certificación hasta completarlos. El profesor no administra prerrequisitos a mano: basta con marcar un examen como certificación.
- ✅ **Bloques de texto dentro de la unidad (migr. 186/187, nov 2026):** el profesor escribe título + párrafo directo en la unidad, sin subir archivo. Reutiliza `content_items` con `type='texto'` (nuevo valor del enum) y guarda el cuerpo en `description`; se muestra expandido en línea (no abre un visor aparte) y no cuenta como "material obligatorio" porque no pasa por `material_progress`.
- ✅ **Mini-chequeo al terminar un video/audio (nov 2026, cierra hueco de auditoría):** la base ya existía desde la migración 177 (`content_items.check_quiz_id`, `material_progress.validated`, el trigger que valida al aprobar el examen); faltaba la UI. El profesor asocia un examen formativo del módulo al material (en "Editar unidad", solo para video/audio); el estudiante, al completar el material, ve la invitación a hacer el mini-chequeo y, si lo aprueba, el material queda validado para la barra de obligatorios.
- 🔴 Falta: marca de agua (F.19) · conversión PPTX/DOCX→PDF (F.5; hoy abre en visor de Office) · YouTube embed (F.14) · proveedor de video + marca quemada · transcodificación MPG→MP4

**Épico H (Evaluaciones) → 🟡.**
- ✅ Constructor de exámenes (opción múltiple, V/F, redacción), intentos/cooldown/tope, timer de servidor (`exam_attempts.expires_at`), calificación en servidor (`submit-attempt`, `grade-answer`), estado "Requiere intervención" (`intervention_grants`) (migr. 176)
- ✅ **Modelo de evaluación configurable desde la app (nov 2026, cierra hueco de auditoría):** al crear/editar un examen el profesor elige tipo (formativo / certificación), nota mínima, intentos y horas de enfriamiento. Antes esos campos solo se podían cambiar por SQL, así que la compuerta de certificación nunca se activaba desde la UI.
- 🟡 Banco de N al azar: columnas `questions_per_attempt`/`seed` existen y el estudiante usa la semilla, pero falta la opción en el constructor del profesor (H.11/H.12)
- 🔴 Falta: importación masiva de preguntas desde Excel/CSV (H.14) · descarga masiva de tareas en ZIP

> Con esto F deja de ser 🔴 (los "Totales" de arriba quedan desfasados; se recalculan al mergear a producción).

### 8.2 Decisiones de la reunión del 31-oct-2026 — Aula Virtual

Reunión Pedro + Marco, minuta + transcripción (`Reunión ZR APP Modulo E-learning 31 de octubre.pdf`). Contradecía lo construido esa misma tarde (§0.1); se confirmó con Marco y se aplicó en el mismo PR.

- ✅ **Examen se crea DENTRO de la unidad**, no en pantalla aparte que luego se enlaza. `/crear-examen/nuevo?unitId=` precarga el módulo de la unidad y, al guardar, se engancha solo (`unit_items`) y vuelve a la unidad. El flujo viejo (crear aparte, luego "agregar examen ya creado") sigue disponible para reusar un examen entre unidades.
- ✅ **Material, mismo patrón**: `/contenido-docente?unitId=` abre el formulario ya expandido y, al subir, se engancha solo a la unidad.
- ✅ **"Material" se retira como sección aparte** del menú de profesor y estudiante — redundante con Aula Virtual, que ya centraliza todo. Las pantallas (`/contenido-docente`, `/contenido`) siguen existiendo (código intacto), solo dejan de ser pestaña del menú.
- ✅ **Dirección Académica**: ya tenía los mismos permisos que el profesor para bloquear/ocultar unidades y archivos (RLS vía `is_staff()`, desde antes de esta reunión) — no hizo falta tocar la base. Su "Material" (`/material`, el explorador tipo Classroom) se mantiene intacto; se le agregó un atajo "Organizar directo en Aula Virtual" para no obligarla al recorrido completo programa→módulo→unidad.
- ⏳ **Pendiente, no es código**: perfil de profesor para "el tío Jesús" con módulo de Proyecto (seguimiento de proyecto de grado) — requiere que Dirección Académica cree el módulo y lo asigne, vía las pantallas que ya existen (`N.7-N.10`).
- Confirmado, ya documentado desde antes, sin cambios: penalización de reintentos (80% en el segundo intento, §7.4 del módulo E-Learning) y calendario auto-alimentado con export iCal — ambos ya estaban construidos.

### 8.3 Auditoría del 4-nov-2026 — Soporte multi-programa

Pedido del coordinador antes de sumar un tercer programa (fin de semana del 7-8 nov 2026, Erika carga los nuevos estudiantes como vendedora): verificar que todo el sistema soporta varios programas activos a la vez, no solo PTMA/PFTA.

**Lo que ya estaba bien (sin tocar):**
- El modelo de datos ya es multi-programa de fondo: `programs` → `modules`/`cohorts` por `program_id`. En producción ya conviven PTMA y PFTA (2 programas, 13 módulos y 2 cohortes cada uno) desde antes de esta auditoría — sumar un tercero es agregar filas, no rediseñar nada.
- Las funciones RLS que de verdad importan (`my_module_id`, `my_cohort_id`, `modulos_que_imparto`) se resuelven siempre desde la fila propia del estudiante/profesor (su `cohort_id`/asignación), nunca de una lista fija de programas — escalan solas a cualquier número de programas.
- El formulario de inscripción (vendedor/admin/dirección, `FormularioInscripcion.tsx`) ya lista TODAS las cohortes `activa` sin filtrar por programa, con el programa como etiqueta visible (`SelectorCohorte`) — Erika va a poder elegir el programa nuevo igual que los demás en cuanto exista la cohorte.
- Constructor de exámenes del profesor (`crear-examen/nuevo` y `[examId]`): ya filtra los módulos a los que el profesor tiene asignación, sin importar cuántos programas haya.
- Gestión de profesores (`/personal`): ya agrupa y filtra módulos por programa al asignar.

**Bug real encontrado y corregido en el mismo PR:** en Gestión de Cohortes (`/cohortes`, Dirección Académica), el selector de "Módulo inicial" al crear una cohorte y el de "Avanzar de módulo" de una cohorte existente mezclaban los módulos de **todos** los programas sin filtrar ni etiquetar. Con 2 programas (26 módulos en una sola lista) ya era fácil asignarle a una cohorte el módulo del programa equivocado por error, rompiéndole el Aula Virtual y los exámenes a esa cohorte entera. Se corrigió filtrando cada selector por el programa real. De paso, el selector que define el programa del carnet (PTMA/PFTA/el nuevo) estaba rotulado "Sede" por error — se corrigió a "Programa".

**Corrección de terminología (el coordinador, sobre el borrador inicial de esta auditoría):** "programa nuevo" en el lenguaje de la academia es un **corte/cohorte nuevo de un programa que ya existe** (PTMA o PFTA) — no un currículo desde cero. Eso es self-service desde siempre: `/programas` (perfil de vendedor, "+ Nuevo programa de PTMA/PFTA") y, desde esta auditoría, también `/cohortes` ("Programas" en el menú de Dirección Académica y super_admin — ver más abajo). Un programa **de verdad** nuevo (currículo distinto) sí requiere crear primero una `sede` nueva vía `/catalogo` (exclusivo de super_admin, `crear_sede_con_programa()`, migración 070) — cada sede tiene su propio programa/currículo 1 a 1 (R-20/R-21).

**Segundo fix del mismo chequeo — acceso para Dirección Académica y super_admin:** `/cohortes` (mismo CRUD que `/programas`: crear corte, asignar profesor/módulo inicial, avanzar, terminar) tenía código intacto pero estaba retirada del menú desde una fase anterior — solo el vendedor podía abrir un programa nuevo. A pedido explícito del coordinador, se reexpuso en el menú de Dirección Académica y super_admin (grupo "Dirección académica", como "Programas") para que no dependa de que haya alguien de ventas disponible. Verificado en vivo en `zr-staging`: Dirección Académica creó un corte de prueba de punta a punta (RLS, nombre y correlativo automáticos) y se confirmó que super_admin también ve el acceso.

**Limitación menor, no bloqueante:** `app/(app)/malla/page.tsx`, cuando un estudiante todavía no tiene cohorte asignada, muestra una malla "estática" que asume que el contenido de los módulos es el mismo en todos los programas (deduplica por `order_index` sin distinguir programa). Es cierto hoy entre PTMA/PFTA; si algún día un programa (sede) tiene un currículo distinto, un estudiante sin cohorte todavía vería una malla potencialmente mezclada hasta que lo asignen a su cohorte real. Como es un estado transitorio (antes de la validación de admin) y de bajo impacto, se deja documentado en vez de corregido en esta pasada.

**Limpieza de datos en producción (pedida por el coordinador):** de las 4 cohortes que había en `zr-prod`, solo `PTMA-2026-II` era real (20 estudiantes, profesor asignado, activa). Las otras 3 estaban vacías (0 estudiantes, sin profesor, sin exámenes/notas/material, solo sesiones de clase molde sin asistencia) — se eliminaron directo en producción. Los `programs` (PTMA, PFTA) se dejaron intactos.

**Tercer fix del mismo chequeo (5-nov-2026) — preview del nombre en `/programas`:** el coordinador reportó con captura de pantalla que, al crear un corte nuevo de PTMA, el "Se llamará" mostraba `PTMA-2026-II`, un nombre que ya existía. **No era un bug del servidor** — `fn_set_cohort_code_number` (migr. 057/060) siempre calcula `max(code_number)+1`, nunca duplica nada de verdad. El bug era del *preview* del cliente en `/programas` (perfil de vendedor): contaba CUÁNTAS cohortes de ese programa/año había (`length+1`) en vez de mirar el `code_number` MÁXIMO real de esas cohortes. Con una cohorte cuyo `code_number` ya venía en 2 desde antes de esta auditoría (no por algo que se tocara aquí), el conteo (1) y el máximo real (2) no coincidían, y el preview mostraba un número ya usado — aunque el servidor, al guardar, iba a poner el correcto. Se corrigió para que el preview calcule igual que el servidor (máximo real + 1). El nombre, de todas formas, siempre fue editable después de creado (botón "Corregir", en `/programas` y en `/cohortes`) — eso ya estaba bien, no hizo falta tocarlo.

**Estado de despliegue:** los tres fixes de este chequeo (filtro de módulos por programa, acceso de Dirección Académica/super_admin a `/cohortes`, y el preview del nombre en `/programas`) **ya están en `zr-prod`** (hotfixes acotados, cherry-pick de commits puntuales de `develop` a `main`, sin arrastrar el resto del módulo E-Learning que sigue solo en `zr-staging` sin validar con datos reales). Si en producción no se ve el acceso a "Programas" en el menú de Dirección Académica/super_admin, revisar primero: (1) que la cuenta probada sea realmente `direccion_academica` o `super_admin` — `admin` normal no lo tiene, nunca lo tuvo; (2) que no sea el PWA mostrando una versión en caché — forzar recarga o reinstalar.

### 8.4 Ronda de UX del coordinador (5-nov-2026) — Aula Virtual, sobre lo visto en `zr-staging`

El coordinador probó el módulo en `zr-staging` (viendo el video de referencia de nuevo) y pidió, por audio, una ronda de correcciones. **En paralelo, otra sesión ya estaba trabajando varias de las mismas pantallas** (PRs #3-#6 en `develop`): "recorrido conectado en vez de cuadros apilados" en la unidad del estudiante (`components/ui/Recorrido.tsx`, nuevo), ZIP de tareas para el profesor, barrido orgánico de Inicio/Mi módulo, calendario como agenda orgánica, y el crash de los domingos. Esta sesión mergeó ese trabajo (un solo conflicto, en `app/(app)/unidades/[unitId]/page.tsx`, resuelto a favor de la versión con `Recorrido`/`Paso` por ser la solución más completa al mismo problema) y agregó lo que faltaba:

- ✅ **Dirección Académica/super_admin: "Unidades" pasa a ser el primer botón**, no "Material". Material sigue existiendo (explorador tipo Classroom, intacto) pero baja al menú completo, grupo "Dirección académica" — ya no es lo primero que ven. `/unidades-docente` (la misma pantalla del profesor) ya estaba 100% lista para ellos desde antes (`mis_asignaciones_docente()` les devuelve todas las cohortes×módulos activos) — solo faltaba el enlace directo, no había que construir nada nuevo.
- ✅ **"Dudas de esta unidad" ahora conecta con algo real.** Antes era una tarjeta sin ningún enlace, tanto para el profesor como (ya estaba bien) para el estudiante. Ahora el profesor tiene "Ver dudas"/"Ver y responder dudas" que abre `/dudas-docente?unidad=<id>`, y esa pantalla filtra su sección 3 ("Dudas de Aula Virtual") a solo esa unidad, con un aviso y un "Ver todas" para quitar el filtro.
- ✅ **El bloque de texto ya se puede editar**, no solo quitar. Antes, si el profesor se equivocaba al escribirlo, la única opción era borrarlo y crearlo de nuevo.
- ✅ **Tareas, probado de punta a punta por primera vez** (el coordinador dijo explícitamente que nunca se había probado): estudiante sube un PDF real (bucket `tareas`, RLS, `submissions` insert), profesor lo descarga y lo califica (`grade`), el estudiante ve "Calificada" con su nota. Funciona tal cual está construido desde la migración 178 — no hizo falta ningún cambio de código, solo quedó verificado en vivo en `zr-staging`.

**Decisión de nomenclatura tomada en el audio, documentada porque no es obvia:** el coordinador dudó entre llamarlo "Aula"/"Aula Virtual"/"Unidades" en voz alta y terminó decantándose por **"Unidades"** — es el nombre que ya usa el código y la UI del estudiante/profesor desde antes (`/unidades`, `/unidades-docente`, "Unidad 1/2/3..."), así que no hizo falta renombrar nada, solo asegurar que Dirección Académica entre por ese mismo nombre.

**Pendiente, no es bloqueante, queda para una próxima pasada:** llevar el mismo tratamiento "Recorrido" (camino conectado) a las pantallas del profesor (`unidades-docente/[unitId]/page.tsx`, lectura y edición) — hoy siguen con el patrón de tarjetas apiladas; solo se les agregó la edición del bloque de texto y el enlace de dudas, sin rediseñar el contenedor. Coordinar con quien siga trabajando esa otra sesión en paralelo antes de tocarlo, para no duplicar. **(Resuelto en §8.6 para la VISTA DE LECTURA; el modo edición sigue con tarjetas, a propósito.)**

### 8.6 Ronda de Aula Virtual del coordinador (7-nov-2026) — entrada de staff, estética y "Ver"

Pedido del coordinador (audio + video de referencia). Cuatro cambios; se hicieron **tres** y el cuarto (#4) quedó fuera por decisión del coordinador (grande y opcional).

- ✅ **#1 — Dirección Académica y super_admin entran a Unidades COMO ELLOS MISMOS** (`app/(profesor)/layout.tsx`). Antes el layout de profesor los marcaba como "Vista de recorrido · así se ve para Profesor" siempre que entraban, aunque no hubieran elegido esa simulación. Ahora el banner de simulación solo aparece si activaron a propósito la cookie `zr_vista=profesor` desde su panel; al entrar por "Unidades" de su propio menú entran como su propio rol, pudiendo **modificar todo** (RLS por `is_staff()` ya se los permitía — era solo el enmarcado). Se separó `esStaff` (mantiene el tutorial de profesor en modo manual, para que no se les dispare solo) de `enRecorrido` (el banner).
- ✅ **#2 — Estética moderna (Recorrido) en la vista de lectura de la unidad del profesor** (`app/(profesor)/unidades-docente/[unitId]/page.tsx`). La lectura pasó del patrón de tarjetas apiladas al mismo componente `Recorrido`/`Paso` (camino conectado con nodos) que ya usa el estudiante — cierra el pendiente de §8.4 para la lectura. El **modo edición** sigue con tarjetas a propósito (es un formulario, no una lectura).
- ✅ **#3a — Cada ítem de la unidad ahora se puede "Ver"** (antes material y examen no tenían ninguna acción). Material → nuevo visor del docente `app/(profesor)/unidades-docente/[unitId]/material/[itemId]/page.tsx` (reutiliza `VisorMaterial`, sin medir progreso); el rótulo es según el tipo ("Documento"/"Presentación"/"Imagen"/"Video"/"Audio", helpers `eyebrowMaterial`/`accionVerMaterial` en `lib/material.ts`) — una presentación ya no dice "documento". Examen → su constructor (`/crear-examen/[examId]`, "ver cómo quedó"). Tarea → entregas (ya existía). Dudas → panel de dudas de la unidad (ya existía).
- ✅ **#3b — Conexión automática examen/tarea digital → Notas ("núcleo cerrado", H.33): cerrado el 7-nov-2026**, una vez que la sesión paralela de Notas (§8.7) ya había aterrizado su trabajo. Decisión de Pedro explicada por el coordinador: la unidad **no es algo aparte de Notas** — es el mismo módulo, visto como aula virtual. Antes el profesor iba a Notas → "Registrar evaluación" → creaba la fila a mano; ahora, al crear el examen o la tarea **dentro de la unidad** (como ya hacía), ese examen/tarea **ya es** la evaluación — aparece solo como columna en Notas, sin registrarla dos veces. "Todo lo que tenga nota cuenta" (decisión explícita, sin marca aparte del profesor) y el **% que vale en el módulo lo fija el profesor al crear/editar el examen o la tarea**, en la misma pantalla (decisión explícita, para no volver a Notas).
  - **Migración 193** (`supabase/migrations/193_fusion_examenes_tareas_notas.sql`, aplicada a `zr-staging`): `exams.weight` (ya existía sin uso, se reutiliza) y `assignments.weight` (nueva) — el %; `manual_exam_definitions.source_exam_id`/`source_assignment_id` (índices únicos parciales, un solo origen por fila) — de dónde viene cada evaluación; nuevo `kind = 'tarea'`. 4 triggers `security definer` (mismo patrón que `fn_notify_*`): `exams`/`assignments` → `manual_exam_definitions` (sincroniza metadatos al guardar, nunca calcula nada); `exam_attempts`/`submissions` → `manual_exam_scores` (llena la nota sola al calificar — examen digital usa `v_exam_best_score` migr. 176, la mejor de los intentos ya con el tope de reintento aplicado; tarea usa la entrega más reciente, igual criterio que `v_assignment_status` migr. 178 — si esa última entrega no tiene nota, se quita la nota automática anterior en vez de dejar una vieja). Nunca se calcula en el navegador (regla §6.2).
  - **Backfill incluido en la misma migración**: lo que ya existía se registró y se pobló de una vez, no solo lo nuevo — incluyó el único examen de certificación real del piloto (`sixeven 1`, el que el coordinador probó y por el que se pidió este cambio). El backfill encontró un dato de prueba real (una tarea de QA con nota 67 sobre una escala de 20 — las tareas, a diferencia de los exámenes, no validan un tope al calificar) que rompía el `CHECK` de escala de `manual_exam_scores`; se corrigió con un tope `least(nota, escala)` tanto en el backfill como en los 2 triggers de nota, para que un dato real fuera de rango nunca vuelva a romper un guardado.
  - UI: campo nuevo "% que vale en la nota del módulo" en `crear-examen/nuevo`, `crear-examen/[examId]` y la creación de tarea en `unidades-docente/[unitId]`. Nuevo `components/ui/ModalEvaluacionAgregada.tsx`: confirma "Se añadió como evaluación" (o "Sigue siendo una evaluación en Notas" al editar) al guardar — pedido explícito del coordinador. `RegistrarEvaluacion.tsx` solo recibió la etiqueta del nuevo `kind='tarea'` para que se vea bien donde ya se lista; no se puede crear "tarea" a mano desde ahí, solo llega sola desde Aula Virtual.
  - **Solo en staging.** `lib/database.types.ts` regenerado (cambio puramente aditivo, 35 líneas).
  - **Pendiente, no bloqueante**: hoy calificar una tarea no valida ningún tope de escala en su propia pantalla (a diferencia del examen digital, que sí tiene `max_score`) — quedó cubierto con el `least()` del lado de Notas, pero la pantalla de calificar tarea en sí todavía deja escribir cualquier número. Y los `manual_exam_definitions` que vienen de Aula Virtual se pueden editar igual que uno manual desde Notas (título/peso) — ese edit no se avisa al profesor y se sobrescribe en la próxima vez que edite el examen/tarea desde la unidad.
- ✅ **#4 — Banner editable tipo Odoo: construido el 7-nov-2026**, a pedido explícito ("constrúyelo ahora"), después de haberlo dejado fuera de alcance inicialmente. **Ronda 2, la misma tarde**, sobre lo visto en vivo: se quitó "aspecto" (migración 195 -- `drop column banner_aspecto`; decisión del coordinador: "mejor siempre vamos a darle moderno, para que no sea tan disperso" -- un solo aspecto para toda la app, sin elegirlo por unidad; se borraron las dos ramas de tarjetas apiladas que se habían agregado en las dos vistas de lectura). Quedó así:
  - **Migración 194 + 195**: `units.banner_image_path` / `banner_color` / `banner_image_position` (0-100, foco vertical del recorte) + bucket público `banners-unidad` (imagen decorativa, sin datos sensibles -- se sirve directo, sin URL firmada, para que cualquier perfil, incluido el estudiante, la vea igual).
  - **Imagen propia**: subir/cambiar/quitar, con control deslizante de **posición vertical** (pedido explícito: "que pueda agarrarla y subirla o bajarla para donde quiera", porque una imagen cuadrada no entra entera en el rectángulo). Pasa por **el mismo comprimidor que el material** (`lib/subida.ts`, `prepararArchivo` -- `lib/comprimir.ts`), pedido explícito: "el mismo comprimidor que le pusiste al material".
  - **Color (`components/ui/BannerUnidad.tsx`, `PALETA_BANNER`, 5 tonos oscuros: azul por defecto, verde, morado, grafito, vino)**: un mismo selector, **doble uso** (pedido explícito) -- fondo del banner cuando NO hay imagen; **acento de los botones y contornos de la unidad** siempre (con o sin imagen). `lib/banner-unidad.ts` (`acentoDe`, `hexARgba`) centraliza el color hex de cada tono; `components/ui/Recorrido.tsx` (`Paso`) acepta un `acento` opcional que recolorea el nodo activo/disponible (completado=verde y bloqueado=gris se quedan igual, son semánticos); el botón flotante "Editar unidad" también usa el acento.
  - **"Ver" en el examen de certificación ya NO va al constructor** (`/crear-examen/[examId]`) -- va a una pantalla nueva, `app/(profesor)/calificar/[examId]/page.tsx`: lista de estudiantes que presentaron ese examen, con su estado (presentando/por corregir/calificado) y, si tiene redacciones sin revisar, un botón "Corregir". "Editar examen" sigue disponible ahí mismo, aparte. Al tocar "Corregir" entra a `app/(profesor)/calificar/[examId]/[attemptId]/page.tsx` -- adaptado de la cola de calificación que ya existía (`/calificar`, apagada del menú desde Fase 0, con la Edge Function `grade-answer` ya construida), pero filtrado a UN estudiante/intento en vez de mezclar todos los exámenes. Las de opción múltiple y verdadero/falso ya estaban calificadas solas al entregar (`submit-attempt`); solo las de redacción esperan al profesor, con su rúbrica siempre a la vista. Al terminar la última, el servidor (trigger de la migración 176) cierra el intento y calcula la nota; si aprueba, ya queda en Notas sola (fusión H.33, migración 193) -- si no, el estudiante repite según las reglas de intentos/enfriamiento que el examen ya tenía, sin tocar nada de eso.
  - **Bug real encontrado en el camino, mismo patrón que el de `crear-examen/[examId]` de esta misma tarde**: la Edge Function `grade-answer` tenía la lista de roles permitidos sin `direccion_academica` (`['profesor', 'admin', 'super_admin']`) -- la habría bloqueado justo en la pantalla nueva. Corregido y desplegado.
  - **Pendiente, no bloqueante**: no se revisó si `claim-snack`/`validate-scan` (Edge Functions de ZR Coffee/asistencia) tienen el mismo hueco de rol -- se vio el mismo patrón de array ahí al buscar, pero son de otra área (no Aula Virtual) y no se tocaron en esta pasada.
  - **Ronda 3, la misma noche** (color a fondo + responsive):
    - **Color**: antes el acento solo coloreaba el banner, el nodo del recorrido y "Editar unidad". Ahora **todos** los botones y contornos de `unidades-docente/[unitId]/page.tsx` lo usan: "Guardar fechas", "Agregar"/"Asociar"/"Crear tarea"/"Agregar bloque de texto", el slider de posición de imagen, el anillo del color elegido, el ícono de cada ítem, el borde del bloque de texto, los enlaces "Editar"/"Ver entregas"/"Ver y responder dudas"/"+ Subir material nuevo"/"+ Crear examen nuevo", y el contorno punteado de "+ Subir imagen"/"+ Agregar sección de Dudas". `.zr-card` (compartido por toda la app) se dejó sin tocar a propósito -- re-temizarlo habría afectado pantallas fuera de Unidades.
    - **Responsive, bug real encontrado con causa confirmada**: el **modo edición** de `unidades-docente/[unitId]/page.tsx` no tenía NINGÚN padding de página (`px-5 pt-14` faltaba por completo) -- el botón "Listo" quedaba pegado al borde superior derecho, justo donde vive la campanita de notificaciones (`fixed`, `z-40`), y todo el contenido tocaba los bordes de la pantalla sin margen. Corregido.
    - **Segundo bug real, mismo patrón**: `pt-14` (un valor fijo, 3.5rem) no suma `env(safe-area-inset-top)` -- en un iPhone con notch, el contenido empieza ANTES de que termine la zona segura, así que cualquier botón en la primera fila (p. ej. "Editar examen" en `calificar/[examId]/page.tsx`) queda bajo la campanita en celulares con notch grande, aunque se viera bien en uno sin notch. Se cambió `pt-14` por `pt-[calc(3.5rem+env(safe-area-inset-top))]` en las **7 pantallas tocadas hoy** (10 apariciones): `unidades-docente/[unitId]` (los dos modos), su visor de material, `calificar/[examId]` y `[attemptId]` (las dos vistas), `crear-examen/nuevo`, `crear-examen/[examId]` y `unidades/[unitId]` del estudiante.
    - **Tercer bug real**: el botón flotante "Editar unidad" (`fixed bottom-24`) no llevaba `z-index` y su margen inferior era un valor fijo -- en celulares con área segura inferior grande (el "home indicator" del iPhone), la píldora de navegación inferior (`BarraFlotante`, `z-50`) queda más arriba de lo calculado y tapa el botón. Se le puso `z-[60]` (por encima de la píldora) y `bottom-[calc(7rem+env(safe-area-inset-bottom))]` (consciente del área segura, igual que la propia píldora).
    - **No se auditó el resto de la app** buscando el mismo patrón de `pt-14`/safe-area -- quedó acotado a las pantallas de hoy, que es lo que el coordinador estaba probando. Si aparece en otra pantalla, es el mismo arreglo.

### 8.6ter Bug real (7-nov-2026) — se pierde la selección de programa/módulo a mitad de trabajo

Reportado con video por el coordinador, la misma noche: entrando a Unidades, eligiendo programa y módulo, viendo las unidades con normalidad -- y de pronto, **sin tocar nada**, la pantalla vuelve sola a "¿qué módulo quieres revisar?", como si nunca hubiera elegido nada.

**Analizado fotograma a fotograma** (mismo método que §8.6bis): se confirma que SÍ hay datos reales cargando bien (el módulo, las unidades) antes del reinicio -- no es que nunca cargara. El reinicio pasa sin ningún clic visible del coordinador (el cursor queda inmóvil).

**Causa exacta no confirmada** (a diferencia de §8.6bis, donde sí se pudo probar en vivo contra la base). El candidato más fuerte, por descarte: `lib/use-recargar-al-volver.ts` -- recarga la página entera si estuvo oculta 60 segundos o más (pensado para cuando el teléfono/laptop se suspende y la conexión queda "muerta" sin avisar). En una PWA de escritorio empaquetada, es plausible que pierda el foco brevemente (otra ventana, el propio grabador de pantalla) y el navegador lo cuente como "oculta" de más. No se tocó esa función -- resuelve un bug real documentado y quitarla a ciegas podría traer de vuelta ESE problema.

**Lo que sí se corrigió, pase lo que pase**: `components/ui/ContextoDocente.tsx` (el selector de programa/módulo que usan Unidades, crear-examen, contenido-docente, etc.) ahora guarda la elección en `sessionStorage` (`zr_ctx_cohort`/`zr_ctx_module`) apenas se elige, y la restaura si el componente se remonta -- así, sea cual sea la causa real del reinicio, ya no obliga a elegir todo de nuevo desde cero. Se limpia solo al tocar "Cambiar" a propósito.

**Descartado por el coordinador** (misma noche): decidió no seguir confirmando la causa exacta del reinicio -- el arreglo de `sessionStorage` se queda, pero no se investiga más esto.

### 8.6quater Bug real (7-nov-2026) — "No se pudo guardar" al calificar una redacción como super_admin

Reportado con captura de pantalla, la misma noche: al calificar una respuesta de redacción (pantalla nueva de §8.6 #4) y tocar "Guardar y ver resultado", salía "No se pudo guardar. Revisa tu conexión e inténtalo otra vez." -- no era la conexión.

**Causa exacta, confirmada por logs** (`query_logs`, `function_logs`, no hubo que adivinar):

```
Error grading answer: {
  code: "23503",
  details: 'Key (graded_by)=(d0b1916f-...) is not present in table "teachers".',
  message: 'insert or update on table "exam_answers" violates foreign key constraint "exam_answers_graded_by_fkey"'
}
```

`exam_answers.graded_by` tenía una foreign key hacia `teachers(id)` -- una tabla de solo **3 filas** (los profesores de verdad). super_admin/Dirección Académica nunca van a estar ahí, aunque hoy pueden calificar exámenes igual que un profesor (todo lo de §8.6 #4). Se revisó qué OTRAS columnas tenían el mismo patrón (`pg_constraint` contra `confrelid = teachers`) y aparecieron **7 en total**, todas con el mismo riesgo latente (no probadas todavía, pero iban a fallar igual en cuanto alguien de Dirección/super_admin las tocara):

| Tabla | Columna | Qué significa |
|---|---|---|
| `exam_answers` | `graded_by` | quién calificó la respuesta (el bug real, ya reportado) |
| `submissions` | `graded_by` | quién calificó una tarea |
| `exams` | `teacher_id` | quién creó el examen (`/crear-examen/nuevo` ya guarda `user.id` sea quien sea) |
| `exams` | `published_by` | quién lo publicó |
| `exam_rehabilitation_requests` | `responded_by` | quién aprobó un intento extra |
| `intervention_grants` | `granted_by` | quién otorgó la intervención |
| `mastery_map` | `marked_by` | quién marcó el dominio |

**Fix** (migración 196): las 7 se relajan a `profiles(id)` -- cambio seguro porque `teachers.id` YA referencia `profiles(id)` (mismo patrón que `students`), así que ningún valor existente deja de ser válido. **A propósito NO se tocaron** `cohorts.teacher_id`, `class_sessions.teacher_id` ni `teacher_module_assignments.teacher_id` -- esas sí significan "quién es EL profesor asignado de verdad" y deben seguir siendo solo de `teachers`.

**Patrón que se repite hoy**: es la tercera vez en la misma sesión (ver también grade-answer sin `direccion_academica` en §8.6 #4, y el filtro `teacher_id` del cliente en §8.6 #1) que una regla vieja, pensada para cuando solo el profesor hacía estas cosas, bloquea a Dirección/super_admin ahora que el modelo cambió a "entran como ellos mismos, pueden hacer todo". Vale la pena, en algún momento, una auditoría dedicada a buscar este patrón en el resto del sistema en vez de ir encontrándolo pantalla por pantalla.

### 8.6bis Bug real (7-nov-2026) — super_admin devuelto al panel desde dentro de Unidades

Reportado por el coordinador sobre staging, el mismo día de #1-#3b: entrando como super_admin, dentro de una unidad (`inglés 1`, módulo 2), tocar **"Certificación"** (ver el examen), **"Crear examen nuevo"** y **agregar material ya subido** lo devolvían al panel "en varias ocasiones". El coordinador sospechó que tenía que ver con #1 (entrar como sí mismo, no como vista de profesor) — tenía razón.

**Primer intento de diagnóstico (descartado con evidencia en video):** se sospechó una falla transitoria en el chequeo de rol de `app/(profesor)/layout.tsx`/`app/(admin)/layout.tsx` (ver commit `7da194f`) y se endureció ese código (reintentos, `.maybeSingle()`). El coordinador grabó un video reproduciendo el bug **después** de que ese fix ya estaba en vivo en staging (confirmado cruzando la hora del archivo del video contra los deployments de Vercel) — así que ese no era el problema real, aunque el endurecimiento se queda (es una mejora legítima aparte).

**Causa real, encontrada analizando el video fotograma a fotograma (`ffmpeg`/`opencv` no estaban instalados; se usó `pip install opencv-python-headless` para extraerlos):** el bug está en **`proxy.ts`** (el middleware de servidor que decide a qué rol le toca qué ruta, en cada navegación — corre ANTES de que React renderice nada). `RUTAS_PROFESOR` incluye `/crear-examen` y `/contenido-docente`; para que Dirección Académica/super_admin entren ahí, el proxy exigía la cookie `zr_vista=profesor` (la de "vista de recorrido", pensada para cuando SÍ eligen simular al profesor desde su panel). El fix de #1 (entrar a Unidades como ellos mismos, SIN esa cookie) nunca se reflejó aquí — así que el caso normal (sin la cookie) hacía que el proxy los regresara a `/panel` (`INICIO_POR_ROL`) antes de que la pantalla llegara a cargar. `/unidades-docente` no estaba en `RUTAS_PROFESOR` (omisión), por eso esa pantalla sí funcionaba — pero cualquier "Ver" dentro de una unidad (examen, crear examen nuevo, material) caía en la trampa. El flash de "Verificando acceso…" que se veía en el video no era el layout de profesor fallando — era el layout de `(admin)` montando de cero en `/panel`, adonde el proxy ya había redirigido la navegación real.

**Fix aplicado** (`proxy.ts`): Dirección Académica/super_admin entran a las rutas de profesor sin necesitar la cookie de simulación — la cookie sigue existiendo solo para decidir si se muestra el banner de "vista de recorrido" (un asunto de UI), nunca para el permiso de entrar. Se agregó también `/unidades-docente` a `RUTAS_PROFESOR` (antes se colaba sin pasar por este chequeo en absoluto — funcionaba por la RLS y el layout, pero las dos capas deben decir lo mismo).

**Metodología**: diagnóstico equivocado la primera vez, corregido con evidencia real (video del coordinador) en vez de insistir en la teoría original. Verificado con fecha/hora exacta de deploy contra Vercel antes de descartarla.

### 8.5 Validación rápida del mapa de épicos (6-nov-2026, parcial)

Pedido del coordinador: verificar lo que hay contra "todo el mapa del documento maestro". Dado el tamaño (24 épicos, ~180 funciones), esta pasada fue parcial — se confirmó contra el código real lo que tocaban las auditorías §8.1-8.4 (épicos F, H) y se revisó de pasada N y X, que no tenían bullets propios aunque esta sesión los movió:

- **Épico N (Dirección Académica):** las pantallas que el mapa da por 🟡 ya existen y funcionan de verdad — `/personal`, `/cobertura-modulos`, `/notas-academicas`, `/examenes-academicos`, `/modulos`, `/feedback-modulos`, y ahora `/cohortes` (§8.3). **N.11 Comunicados/anuncios no existe todavía** (no hay pantalla ni tabla) — sigue 🔴 real, coincide con el Sprint 8 donde está planificado.
- **Épico X (Dudas mejoradas):** FAQ, dudas por unidad, respuesta oficial y resumen IA (`resumir-dudas`) ya existen desde migr. 180/182. Esta sesión sumó el filtro por unidad en el panel del profesor (§8.4). Sigue 🟡 porque faltan X.6-X.9 (imagen adjunta en duda, tiempo de respuesta con alertas) — Sprint 9, no construido.
- Épicos ✅ (C, D, K, M, P, Q) no se tocaron esta sesión — se asume que siguen vigentes tal cual estaban, sin verificación línea por línea en esta pasada.

**No se completó una auditoría de los 24 épicos completos** — quedaría para una sesión dedicada solo a eso, siguiendo el mismo patrón de §8.1 (leer el doc de referencia, confrontar contra `zr-prod`/`zr-staging` y el código, actualizar estado con fecha).

### 8.7 Ajustes de Notas pedidos por Dirección Académica (7-nov-2026)

> Nota de numeración: esta sección y la §8.6 de arriba ("Ronda de Aula Virtual")
> se escribieron el mismo día en dos sesiones en paralelo y ambas empezaron como
> "§8.6". Esta se renumeró a §8.7 al descubrir el choque; el bullet #3b de la §8.6
> es justamente el que anticipó estos cambios de Notas.

Tres cambios en la sección de Notas de Dirección Académica (aplican solo a `direccion_academica` y `super_admin`, que es quién entra a esas pantallas). Épicos J/N. Desplegados directo a staging y producción por pedido explícito del coordinador ("necesito ahorita, directo en los dos").

- ✅ **Reordenar columnas en "Ver calificaciones por estudiante"** (`/notas-academicas/[cohortId]`): las columnas de cada evaluación salían en el orden en que se montaron (por `exam_date`), lo que se veía desordenado (p. ej. "Examen 3" antes que la pre-práctica del 1). Ahora Dirección arrastra el encabezado de una columna para cambiar su orden (manito al pasar el mouse, drag-and-drop nativo HTML5) y la columna se mueve **completa, con sus notas ya cargadas** (el encabezado y las celdas se dibujan del mismo arreglo, por id). El orden se guarda en `manual_exam_definitions.sort_order` (**migración 191**, columna nullable — no influye en ningún cálculo; teoría/práctica promedian, el orden es irrelevante). Solo se arrastra cuando el filtro de Tipo está en "Todo". RLS: no se tocó, la política `direccion: administra examenes manuales` (migr. 147, `is_admin_up()`) ya cubría el UPDATE.
- ✅ **"Registrar evaluación": historial por sesión + botón de historial completo** (`components/notas/RegistrarEvaluacion.tsx`, solo `modo='direccion'`): la lista "Evaluaciones registradas" de abajo mostraba TODAS las evaluaciones (filtradas por programa), y la directora se confundía al ver una de un módulo pasado y creía que se había equivocado de módulo. Ahora, para Dirección, esa lista **arranca vacía** y muestra solo lo registrado/editado en la sesión actual (en memoria: al salir y volver, vacía otra vez). El historial completo —todas las evaluaciones, filtrable por programa y luego por módulo— vive detrás del botón **"Historial de evaluaciones"** (icono de reloj) que abre un modal. El `modo='profesor'` mantiene la lista completa con filtros como antes (el cambio no lo toca). La suma de porcentajes del módulo sigue leyendo todas las evaluaciones, no solo las de la sesión.
- ✅ **Nota manual "12" → "12.00" al dar Enter** (mismo cuadro de calificaciones): al escribir `12` y pulsar Enter la celda no normalizaba a dos decimales (Enter no dispara `blur` en un input suelto). Se agregó `onKeyDown` que fuerza el blur con Enter y una normalización del texto a `fmt(v)` en el `onBlur` (cubre también el caso en que el valor no cambió y `guardarNota` no re-renderiza la celda).

**Segunda ronda (7-nov-2026, sobre lo visto en vivo):**

- ✅ **Manito del encabezado fija arriba** (`/notas-academicas/[cohortId]`): con `align-bottom`, el puntico de arrastrar se veía más arriba o más abajo según cuántas líneas ocupara el título de la columna, y a veces pisaba el texto. Ahora va en posición absoluta pegada al borde superior (`absolute inset-x-0 top-1`, `pointer-events-none`), con `pt-5` en el `th` para reservar su espacio; la línea de "/100 · 10 %" sigue alineada abajo entre columnas. Se quitó el `relative` que había puesto (chocaba con `sticky`: el propio `sticky` ya sirve de ancla al hijo absoluto).
- ✅ **Barra lateral de escritorio colapsable** (`components/ui/BarraLateral.tsx`, solo `lg:`): en módulos con muchas evaluaciones el cuadro de notas es muy ancho y la directora tenía que barrer de lado hasta la nota final y devolverse. La flechita de arriba de la barra la recoge a solo iconos (72 px) y, como el shell es flex (`.zr-app-shell` → barra `shrink-0` + `main` `flex:1`), el contenido se estira solo hasta el borde. Estado guardado en `localStorage` (`zr-barra-colapsada`), leído en `useEffect` para no romper la hidratación. El teléfono (`BarraFlotante`) no se toca. Los grupos del menú, recogidos, se marcan con una rayita en vez del texto; cada icono lleva `title` con su nombre.
- ✅ **Tercer retoque (7-nov-2026, sobre lo visto en vivo):** la pista "Arrastra el encabezado…" tenía `-mb-3` y quedaba pisada por el cuadro (se veía como texto fantasma detrás de las columnas) — se pasó a `mb-3`, limpia arriba. Y las barras de scroll nativas salían blancas en Windows (feo sobre el tema oscuro): se tiñeron con los tokens de la app — nueva utilidad `.zr-scroll` (ambos ejes) aplicada al cuadro de notas, y un estilo global de `html::-webkit-scrollbar` para la barra de la página.

### 8.8 Dos incidentes en vivo el 7-nov-2026 (sábado de arranque de PTMA-2026-III)

**Incidente 1 — PTMA-2026-III sin clase de hoy.** Al llegar los primeros estudiantes del programa nuevo, `/qr` no mostraba la cohorte y el escaneo decía "no tienes clase programada hoy". No era error del vendedor: Dirección Académica ya había asignado módulo y profesor en `teacher_module_assignments` (Isaac Sánchez, "Introducción a la Mecánica", desde el 5-nov), pero a la cohorte nunca se le "inició" ese módulo — `cohorts.current_module_id`/`teacher_id` seguían en null, y `asegurarSesionDeHoy()` (`app/(admin)/asistencias/page.tsx`) no crea la sesión del día si `current_module_id` es null, sin avisar por qué. Arreglado en caliente, directo en `zr-prod` (sin migración, es dato — se hizo el mismo `update` que hace `/cohortes`): se puso `current_module_id`/`teacher_id` según la asignación ya existente y se creó a mano la `class_session` de hoy. **Pendiente real:** `/cohortes` debería avisar si se marca "activa" una cohorte sin módulo/profesor inicial.

**Incidente 2 — abrir el feedback de módulo (K.2) nunca mandaba push.** Hoy es el último sábado de "Instrumentación automotriz" para PTMA-2026-II (confirmado con los datos: 7 sesiones = `modules.duration_weeks`, semana 11 = la 7ª). Al abrir el formulario (`/feedback-modulos`, `alternarVentana`) se confirmó que el upsert en `feedback_macro_windows` nunca tuvo un trigger de push — a diferencia de `fn_notify_hora_clase`/`fn_notify_modulo_cambiado` (migr. 106), que sí avisan. Se construyó y probó primero en `zr-staging` y después en `zr-prod` la **migración 192** (`fn_notify_feedback_macro_abierto`, mismo patrón: `channel='push'` explícito, dispara solo al abrir/reabrir, nunca al cerrar ni en un re-guardado sin cambios — probado con los 3 casos en staging antes de tocar producción). Se usó para re-disparar el push real de hoy (el feedback de Instrumentación automotriz ya estaba abierto desde antes del fix). Chequeo post-fix: `get_advisors` solo marca la misma advertencia ya aceptada que tienen los otros dos triggers de notificación (`anon`/`authenticated` pueden "ejecutar" la función como RPC — no es explotable, es el mismo patrón ya en producción), nada nuevo. **Recordatorio para el próximo módulo que cierre:** el sistema no avanza de módulo solo por fecha — alguien de Dirección Académica tiene que entrar a `/cohortes` y darle "Avanzar módulo" a PTMA-2026-II hacia "Fluidos automotrices" antes del sábado 14-nov, o la próxima clase quedará registrada bajo el módulo viejo.

### 8.9 Checklist de campos al descargar planillas (7-nov-2026)

Pedido de Dirección Académica: al descargar planillas no se quería que salieran siempre todos los datos. Épicos M/B. Aplica a quien ya podía descargar (admin, dirección académica, super_admin) — no se restringió, es una mejora del propio flujo de descarga.

- ✅ **Checklist de campos antes de bajar la planilla.** Tanto el botón "Descargar todas las planillas" de un programa (`/estudiantes`, descarga masiva en .zip) como el "Imprimir / Guardar como PDF" de un estudiante (`/estudiantes/[id]/planilla`) ahora dejan elegir qué campos salen impresos. Por defecto **todos marcados**; se quita lo que no se quiera. En la descarga masiva es un modal cuya selección se aplica a todo el lote; en la individual es un desplegable que actualiza en vivo la planilla en pantalla (que es lo que se imprime).
- La selección cubre los datos de la **página 1** (participante: código, nombre, C.I., módulo, días y horario, fecha de inscripción, celular, dirección; representante: nombre, C.I., parentesco, edad, nacionalidad, profesión, celular, correo). Si se quitan todos los campos de una sección, su título tampoco se imprime. La **página 2** (política administrativa + firmas) siempre se mantiene — es lo que hace la planilla un documento firmable, no un dato del estudiante.
- Catálogo único de campos en `lib/planilla-campos.ts` (claves + etiquetas + defaults), usado por el componente React (`components/planilla/PlanillaDocumento.tsx`, vista individual que se imprime del navegador), el generador jsPDF (`lib/planilla-pdf-bulk.ts`, descarga masiva) y el selector de UI (`components/planilla/SelectorCampos.tsx`, nuevo, reutilizado por las dos pantallas). Sin migración ni cambios de base — puro frontend.
- **Tercera pasada (mismo día): formato Planilla (PDF) vs Tabla (Excel).** El modal ahora tiene selector de formato. **Planilla (PDF):** si se quita aunque sea un campo, el PDF deja de ser planilla formal — el título pasa a "Datos del estudiante", no sale la nota explicativa ni la página 2 (políticas y firmas); si están todos los campos, se mantiene la planilla completa. **Tabla (Excel):** un solo `.xlsx` con una fila por estudiante y una columna por cada campo marcado, encabezados claros (p. ej. "Representante: correo"). Se arma a mano con jszip (`lib/estudiantes-tabla.ts`), sin dependencia nueva. Si no queda ningún campo marcado, el botón se deshabilita.
- **Segunda pasada (mismo día, sobre lo visto en vivo):** (1) **correo del estudiante** agregado — antes el correo solo salía en los datos del representante; ahora `Correo` es un campo propio del participante (dato `contact_email` de `v_students`, lo que Dirección necesita: nombre + correo del estudiante). (2) **Responsive del modal de descarga masiva:** el botón "Descargar" quedaba tapado por el menú flotante en teléfono; se subió el modal por encima (`z-[60]`, sobre la barra flotante que es `z-50`) y se le dio espacio inferior para el área segura (`env(safe-area-inset-bottom)`).

### 8.10 Eliminar/renombrar unidades (7-nov-2026)

Pedido explícito del coordinador: "agrega la opción en Unidades para poder eliminar o editar las unidades, si quiero eliminar Inglés 1 etcétera". Antes no existía ninguna forma de borrar o renombrar una unidad completa una vez creada — solo se podía borrar/editar lo que había *dentro* de ella (material, examen, tarea, bloque de texto).

- ✅ **Renombrar**: en `/unidades-docente` (lista de unidades del módulo), cada tarjeta tiene "Corregir nombre" — input + guardar, `lib/eliminar-unidad.ts` (`renombrarUnidad`), un simple `update` de `units.title`.
- ✅ **Eliminar**, con confirmación mostrando qué hay dentro antes de borrar (regla de la app: nunca borrar sin decir qué se pierde). "Eliminar" abre un resumen (`resumenAntesDeEliminar`): cuántos materiales/exámenes están enlazados (esos NO se borran, solo se desenlazan — pueden estar en otra unidad), cuántas tareas con cuántas entregas de estudiantes (esas SÍ se pierden para siempre, resaltado en rojo), cuántos bloques de texto (se borran) y cuántas dudas (se quedan, sin esta unidad — `doubts.unit_id` es `ON DELETE SET NULL`).
- **Falta real de RLS encontrada en el camino** (y corregida antes de construir nada): el bucket de Storage `tareas` (entregas de los estudiantes) no tenía **ninguna política de DELETE** — ni para el estudiante ni para el personal. Sin eso, aunque el borrado de unidad hubiera funcionado en la base, los archivos de las entregas se habrían quedado huérfanos en Storage para siempre (RLS bloquea el borrado por default, sin excepción). **Migración 197**: agrega `"personal: borra entregas"` (`is_staff()`).
- **Por qué es un RPC (`fn_eliminar_unidad`) y no varios deletes sueltos desde el cliente**: para que la limpieza de Storage (el cliente la hace antes, leyendo las rutas mientras las filas todavía existen) y el borrado de filas en la base queden en una sola operación en el servidor — `security definer`, revisa `is_staff()` él mismo, y si algo falla a mitad de camino, se revierte todo. `units` arrastra en cascada (ya existía así, verificado antes de construir esto): `unit_items` → `assignments` → `submissions`. Lo que la cascada NO cubre y el RPC sí borra a mano: los bloques de texto (`content_items` tipo `'texto'`), que se enlazan solo vía `unit_items`, no por una columna propia de `units` — si no se borran explícitamente, quedan huérfanos en la base (nadie los ve, pero ocupan espacio para siempre).
- Si alguna tarea de la unidad ya tenía nota cargada en Notas (fusión H.33, migración 193), esa evaluación **se queda en Notas con su nota** — solo pierde el enlace automático (`source_assignment_id` → null, por `ON DELETE SET NULL`). Borrar una unidad nunca borra una nota real de un estudiante.
- **Mismo patrón de advisory ya documentado en §8.8** (función nueva ejecutable por `anon`/`authenticated` vía RPC): se revocó `anon` explícitamente (`authenticated` se deja porque el propio RPC rechaza a quien no sea `is_staff()`) — no es explotable, solo ruido del advisor con `SECURITY DEFINER` expuesto por PostgREST.
- Solo en staging.

### 8.11 Bug real en vivo (7-nov-2026) — Notas y Material se mezclaban entre cohortes del mismo programa

Reportado por Dirección Académica (vía Pedro, coordinador): al entrar a Notas de PTMA-2026-III aparecían las mismas columnas (evaluaciones) que en PTMA-2026-II. Pedro reportó por separado que en Material también se veían las carpetas de PTMA-2026-II dentro del módulo de PTMA-2026-III. **Ambos bugs comparten la misma causa de fondo**: el currículo (módulos) se comparte entre cohortes del mismo programa (§8.3, correcto por diseño) — cuando dos cohortes pasan por el mismo módulo en momentos distintos, cualquier dato que solo esté ligado a `module_id` (sin `cohort_id`) se comparte también entre ellas, sin querer.

**Verificado contra producción antes de tocar nada** (regla de esta sesión, no solo "arreglar rápido"): ningún módulo tenía notas puestas de más de una cohorte a la vez; toda evaluación existente tenía al menos una nota puesta. El backfill fue 100% determinístico — no hubo que resolver ninguna mezcla real de datos a mano.

- ✅ **Notas (épico J/N) — `manual_exam_definitions` no tenía `cohort_id`.** Causa exacta: `validar_notas()` marcaba como validadas TODAS las evaluaciones del módulo (de cualquier cohorte), y `fn_reabrir_envios_nueva_evaluacion()` reabría el envío de cualquier cohorte que compartiera el módulo. **Migración 198**: agrega `cohort_id` NULLABLE a `manual_exam_definitions` (mismo patrón que `content_items`/`content_folders`, migr. 150-159: NULL = compartida — hoy la usa la fusión examen/tarea digital → Notas, migr. 193, un solo examen para todas las cohortes del módulo —, con valor = evaluación manual de esa cohorte únicamente). Backfill de las evaluaciones existentes a partir de las notas ya puestas. Limpieza de `grade_validated_evals` con filas cruzadas que el bug ya había creado. RLS de estudiante y profesor actualizadas para filtrar también por `cohort_id`. Pantallas de Notas (admin y profesor) y `RegistrarEvaluacion.tsx` filtran/graban `cohort_id`; de paso se corrigió que `empezarEdicion` adivinaba la cohorte por `programId` (podía escoger la equivocada con 2 cohortes activas del mismo programa) — ahora usa la cohorte real de la evaluación.
- ✅ **Material (épico F/M) — los datos ya estaban bien, el bug era de una pantalla.** `content_items`/`content_folders` ya tenían `cohort_id` correcto desde migr. 150-159, y `/material` (Dirección) y `/contenido-docente` (profesor) ya filtraban por cohorte. El hueco real: `/contenido` (la vista del estudiante) confiaba solo en RLS, y la política de admin/dirección/super_admin ve TODO el módulo sin restricción de cohorte (por diseño, para su trabajo normal) — así que al usar "vista de recorrido" para revisar un módulo que ya cursó otra cohorte, sí aparecía el material de esa otra cohorte. Se agregó el mismo filtro explícito (`cohort_id.is.null,cohort_id.eq.…`) que ya usan las otras dos pantallas, tanto para el estudiante real como para la vista de recorrido.
- Aplicado y verificado primero en `zr-staging`, después en `zr-prod` (migración 198 en los dos, advisors de seguridad sin cambios en ninguno).

### 8.12 Ronda de corrección de Unidades sobre grabación de prueba (7-nov-2026)

Pedro y el coordinador grabaron una sesión de prueba completa de Unidades en `zr-staging` (perfiles profesor y estudiante) y pidieron, por transcripción, una lista larga de correcciones. **Solo en `zr-staging`**, migración 199.

**Causa raíz de "new row violates row level security policy" en casi todo el editor de banner:** las políticas de storage del bucket `banners-unidad` (migración 194) usaban `is_academico()`/`is_admin_up()` — ninguna de las dos incluye `profesor`, a diferencia de `units` que ya usa `is_staff()` para todo. Un profesor normal (no Dirección/super_admin) no podía subir ni cambiar la imagen del banner de su propia unidad. Mismo patrón de "regla vieja que no contempla al profesor" que §8.6quater y §8.6 #4 — tercera vez que aparece. **Migración 199** alinea las 3 políticas (subir/actualizar/borrar) a `is_staff()`.

- ✅ **3 tonalidades por color de banner** (pedido: "que le pique en oro azul y cambie la tonalidad, más claro, más oscuro"). `PALETA_BANNER` pasó de 5 a 15 valores (`azul_claro/azul/azul_oscuro`, etc. — los 5 sin sufijo son los de siempre, se mantienen como la tonalidad "medio" para no romper unidades ya guardadas). Selector en 3 filas (una por tonalidad). Migración 199 amplía el `check` de `units.banner_color`.
- ✅ **"Agregar examen ya creado" eliminado** del editor de unidad (pedido explícito, nunca se usaba en la práctica y confundía con el bug de abajo) — solo queda "Crear examen nuevo para esta unidad".
- ✅ **Módulo y programa ya no se muestran como selector** en `/crear-examen/nuevo?unitId=` — si se viene de una unidad, ya están decididos; antes el selector de Programa quedaba editable igual, aunque el de Módulo estuviera disabled.
- ✅ **Bug real: un examen/tarea borrado se quedaba ocupando % en Notas para siempre.** `manual_exam_definitions.source_exam_id`/`source_assignment_id` solo se ponía en `null` al borrar (`ON DELETE SET NULL`), pero la fila con su `weight_pct` seguía viva — así que crear una evaluación nueva fallaba con "ya hay 100% ocupado" aunque en Unidades no hubiera nada. Migración 199: trigger `before delete` en `exams`/`assignments` que borra la definición huérfana SOLO si nunca se calificó (no hay fila en `manual_exam_scores`) — si ya tiene una nota real puesta, se deja intacta.
- ✅ **Validación de peso anticipada** (antes de guardar, no solo la excepción SQL): nuevo `lib/peso-notas.ts` (`sumaPesoOcupado`, `mensajeSiExcedePeso`), usado en `crear-examen/nuevo`, `crear-examen/[examId]` y `crearTarea` de `unidades-docente/[unitId]`. Regla de negocio explícita del coordinador: una **certificación** no puede valer 0% (si no vale nada no tiene sentido que tenga intentos); una **práctica** sí puede. Una **tarea** tampoco puede valer 0% (era la causa del bug "0 de 0" en Notas — una tarea calificada con `weight=0` nunca suma a `evaluated_pct`).
- ✅ **Ícono y rótulo según el tipo real del material** ("si es imagen, ícono de imagen; si es video, ícono de video") — antes todo ítem `material` usaba `IconoDocumento` y a veces el rótulo genérico "Material". Nuevos íconos `IconoImagen`/`IconoAudio` (`components/ui/Iconos.tsx`) + helper `iconoDeMaterial()` (`components/ui/IconoMaterial.tsx`), usado en la vista del estudiante, la lectura y la edición del profesor.
- ✅ **El "bucle" al tocar un material pendiente de aprobación ya no es un bucle silencioso.** Causa: el visor del estudiante (`unidades/[unitId]/material/[itemId]`) hacía `router.back()` cuando el `SELECT` a `content_items` no traía nada (RLS — material sin publicar, fuera de fecha, u otra cohorte), sin explicar nada; en la lista de la unidad, ese mismo ítem salía "Sin título". Ahora: la lista muestra el ítem bloqueado con un aviso en vez de un link que no carga, y el visor muestra una tarjeta explicando por qué en vez de devolver a ciegas.
- ✅ **Reordenar el contenido de la unidad.** Se pidió arrastrar como en las columnas de Notas; se implementó con flechas subir/bajar (intercambian `order_index`, que ya existía en `unit_items`) — mismo resultado funcional, sin librería de drag-and-drop nueva. La "vista de cómo se ve para el estudiante" que se pidió como panel aparte ya existe: es el modo lectura de la misma pantalla (botón "Listo" arriba / "Editar unidad" abajo).
- ✅ **Compresión de la entrega de tarea del estudiante.** `unidades/[unitId]/tarea/[assignmentId]` subía el PDF tal cual — a diferencia del material del profesor, que ya pasa por `prepararArchivo`/`comprimirSiPesa`. Ahora usa el mismo comprimidor antes de validar `max_mb`.
- ✅ **El profesor ve la entrega DENTRO de la app, no la descarga a ciegas.** `unidades-docente/tarea/[assignmentId]`: botón "Ver entrega" que abre `VisorMaterial` en el mismo lugar (nuevo prop `registrarProgreso`, en `false` para este caso — no es material del estudiante, no debe escribir en `material_progress`), con la nota al final, como se pidió. "Descargar" sigue disponible aparte.
- ✅ **Decimales en la nota de tarea para el estudiante** (`Calificada: 10` → `Calificada: 10.00`) — la pantalla del profesor ya los soportaba (`step="0.01"`), faltaba el lado del estudiante.
- ✅ **Botón "Agregar a mi calendario"** en la tarea del estudiante (nuevo `lib/ics.ts`, un solo evento `.ics` — abrirlo dispara la app de calendario nativa). El examen no tiene todavía un campo de fecha propio para esto (ver pendientes).
- ✅ **Responsive: `unidades-docente` (la lista "Nueva unidad"/"Unidades de este módulo") no tenía NINGÚN padding de página** — texto pegado a los bordes del teléfono, la queja repetida de la reunión. Causa: la pantalla delega todo el margen a `ContextoDocente`, que no da ninguno cuando el programa/módulo ya está elegido (a diferencia de `contenido-docente`/`dudas-docente`/`feedback-modulo-docente`/`temario-docente`, que sí traen su propio `px-5 pt-8`). Se le agregó su propio `px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]`. De paso, la franja superior de "Cambiar" programa/módulo en `ContextoDocente` tampoco sumaba el área segura (`pt-12` fijo) — corregido ahí también.
- **Migración 199** (`supabase/migrations/199_fixes_reunion_unidades.sql`): políticas de `banners-unidad`, `check` de `banner_color`, los 2 triggers de limpieza huérfana, y 2 triggers de notificación nuevos (`tarea_nueva` al crearla, `tarea_calificada` al calificarla — mismo patrón que `fn_notify_material_nuevo`/`fn_notify_attempt_graded`; material/examen/lectura ya estaban cubiertos desde antes, no eran huecos reales a pesar de lo que parecía en la reunión).

**Pendiente, no bloqueante, para una próxima pasada:**
- La navegación a un examen viejo ya borrado ("sixeven 1" en la grabación) no se pudo reproducir con causa confirmada — es probable que fuera un efecto del mismo problema de limpieza huérfana que ya se corrigió aquí (datos de prueba de sesiones anteriores). Si vuelve a aparecer después de este fix, hace falta diagnosticarlo de nuevo con datos frescos.
- No se auditó el resto de las pantallas de docencia (`crear-examen`, `contenido-docente`, etc.) buscando el mismo patrón de padding faltante o `pt-14` sin área segura — se corrigió puntualmente lo que la reunión reportó.

**Cerrado el 8-nov-2026 (lo que había quedado pendiente arriba):**
- ✅ **Fecha propia del examen.** `exams.opens_at`/`closes_at` ya existían en la base (alimentan el calendario desde la migración 179, vía `fn_calendar_sync_exam`) pero nunca se podían fijar desde la app ni bloqueaban nada. Se agregaron los campos "Se abre"/"Se cierra" (opcionales) en `crear-examen/nuevo` y `crear-examen/[examId]`; el estudiante ve el ítem bloqueado en la unidad con la fecha exacta si `opens_at` todavía no llega, y el servidor (no solo el cliente) lo rechaza de verdad — **migración 200**, `fn_exam_attempt_prepare` ahora valida `opens_at`/`closes_at` antes de crear el intento, con el mismo mensaje que ya sabía mostrar `/examenes/[examId]` para cualquier otro bloqueo del servidor. No se agregó un botón de calendario aparte para el examen: al tener fecha, ya aparece solo en `/calendario` (el trigger de sincronización ya existía).
- ✅ **Insignia de calendario en el inicio.** Punto de color en la tarjeta "Calendario" y en "Revisar el material del módulo" (`app/(app)/page.tsx`) cuando hay un `calendar_events` (examen o tarea) dentro de las próximas 48 horas — RLS ya acota la consulta al módulo del estudiante, no hizo falta ninguna columna nueva.
- Deploy: todo lo de §8.12 (migraciones 199, 199b y 200) quedó commiteado y pusheado a `develop` el 8-nov-2026 — desplegado solo a `zr-staging`, nada tocó `zr-prod`.

### 8.13 Limpieza de Notas + 3 pendientes del backlog de E-Learning (8-nov-2026)

**Limpieza de datos (pedida por el coordinador, solo `zr-staging`):** Dirección Académica reportó que en Notas de "Instrumentación automotriz" seguían viéndose evaluaciones de prueba de sesiones anteriores ("sixeven 1", "111", "Tarea 67", etc.) — el fix de §8.12 (migración 199) evita que esto vuelva a pasar desde ahora, pero no limpia retroactivamente lo que ya había quedado huérfano. Se borró a mano: 6 evaluaciones huérfanas de Aula Virtual (`weight_pct=0`, la huella exacta del bug) junto con su examen/tarea real cuando todavía existía, y — a pedido explícito, confirmando antes de tocarlo porque sumaba exactamente 100% y parecía un escenario de prueba armado a propósito — el grupo completo de 7 evaluaciones manuales que incluía "EXAMEN SORPESA 2". Verificado después: `0` evaluaciones con `weight_pct=0` en toda la base.

**Los 3 pendientes del backlog de E-Learning (§8.1), aclarados y resueltos parcialmente:**

- ✅ **Word (.docx) se abre dentro de la app — cerrado.** No era lo mismo que "PDF/video/audio ya se abren dentro" (eso ya funcionaba): un Word seguía cayendo en el visor de Office de Microsoft, en pestaña aparte. Ahora `VisorMaterial` convierte el `.docx` a HTML con `mammoth` (en el navegador, nada se manda a un tercero) y lo muestra adentro, limpiado con `DOMPurify` antes de inyectarlo (`dangerouslySetInnerHTML` solo sobre HTML ya saneado). El progreso se mide por cuánto se desplazó el estudiante, igual que el PDF.
- 🟡 **PowerPoint (.pptx) — decisión explícita del coordinador: se queda en pestaña externa por ahora.** No hay forma gratis y confiable de convertir PPTX a PDF dentro del navegador (ninguna librería JS lo hace bien con diseños/animaciones reales); la alternativa es un servicio de pago externo (CloudConvert/Adobe), que no se contrató. Pendiente si Pedro decide pagarlo.
- ✅ **Importación masiva de preguntas (Word/Excel/CSV) — construida.** Nuevo `lib/importar-preguntas.ts` + `components/ui/ImportarPreguntas.tsx`, enganchado en `crear-examen/nuevo` y `crear-examen/[examId]` ("Importar preguntas desde Word/Excel/CSV"). Dos caminos:
  - **Excel/CSV** (alta confianza): columnas fijas `tipo | enunciado | opcion_a..opcion_f | correcta | puntos`. Lee `.xlsx` con la librería `xlsx` (instalada **desde el CDN oficial de SheetJS, no de npm** — la versión de npm tiene una vulnerabilidad de seguridad sin parche, ver nota de seguridad abajo) y `.csv` con un parser propio (sin librería).
  - **Word** (baja confianza, heurística): el coordinador confirmó que los profesores normalmente escriben solo preguntas de desarrollo numeradas ("1. ...", "2. ..."), a veces con opción múltiple. El lector (`mammoth` para extraer el texto + una heurística de líneas numeradas/opciones a-f/marca de la correcta con `*`/`(correcta)`/una línea "Respuesta: b") interpreta esto, pero **nunca se importa en silencio**: siempre se muestra una pantalla de revisión editable (tipo, enunciado, opciones, correcta, puntos) antes de agregar algo de verdad al examen — el lector puede equivocarse, sobre todo adivinando la respuesta correcta.
  - **Nota de seguridad:** se instaló `mammoth` (sin problemas) y `xlsx`. La versión de `xlsx` publicada en npm tiene una vulnerabilidad conocida (prototype pollution + ReDoS) **sin parche disponible en npm** — justo el tipo de paquete que procesa archivos subidos por usuarios (ataque real). Se instaló en cambio desde `https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz`, el canal que el propio mantenedor de SheetJS recomienda para la versión parchada. Queda así en `package.json` (`"xlsx": "https://cdn.sheetjs.com/..."`) — no cambiar a la versión de npm sin volver a revisar si ya se arregló.
- ✅ **YouTube embed — construido, reutilizando algo que ya existía sin usarse.** `content_items` ya tenía el valor de enum `'enlace'`, la columna `external_url` y un `CHECK` (`chk_content_source`) exigiendo `external_url` para ese tipo — alguien lo había dejado preparado en una migración vieja sin construir la pantalla. En `contenido-docente`, un selector "Archivo" / "Video de YouTube" deja pegar un link (puede ser "no listado") en vez de subir el archivo; se publica directo (sin revisión de administración, igual que el bloque de texto — no hay archivo que revisar). Se reproduce dentro de la unidad con un `<iframe>` a `youtube-nocookie.com` (sin cookies de rastreo) — el único caso legítimo de iframe en `VisorMaterial`, a diferencia del visor de Office que sí dio problemas en Android.
- Se corrigieron de paso 2 pantallas que habrían tratado un ítem `type='enlace'` (sin `storage_path`, por diseño) como "no disponible" y lo hubieran bloqueado: el visor del estudiante y el del profesor en Unidades.
- Solo en staging; sin tocar `zr-prod`.

**Pendiente:**
- PowerPoint → PDF, condicionado a que se apruebe pagar un servicio externo de conversión.
- El formato de importación de Word es una heurística sin un ejemplo real de un profesor para validarla — se construyó con el patrón que el coordinador describió de memoria ("normalmente son puras preguntas, numeradas, para que desarrollen"); hay que probarla con exámenes reales y ajustar si el patrón no calza.

### 8.14 3 bugs reales en vivo al probar lo de §8.13 (8-nov-2026)

Reportados por el coordinador probando en el teléfono, con captura de pantalla.

- ✅ **"new row for relation notifications violates check constraint notifications_type_check" al crear una tarea.** Causa exacta: la migración 199 agregó los triggers `fn_notify_tarea_nueva`/`fn_notify_tarea_calificada`, pero nadie agregó esos 2 valores (`tarea_nueva`, `tarea_calificada`) al `CHECK` de `notifications.type` -- se le olvidó a esa misma migración. **Migración 201** amplía el check. Mismo patrón de "falta un paso al agregar algo nuevo" que ya se vio antes con otras columnas/constraints.
- ✅ **Las flechas de reordenar (§8.12) no hacían nada al tocarlas.** Causa exacta: `unit_items` tiene `UNIQUE (unit_id, order_index)` -- intercambiar los dos valores con dos `update()` en paralelo (`Promise.all`) choca contra esa restricción, porque el valor destino todavía lo tiene el otro ítem en el instante de cada `update`; las dos fallaban y `moverItem` nunca revisaba el error, así que no pasaba nada visible. Se corrigió pasando por un valor temporal (`-1`) antes del intercambio real -- tres `update()` en secuencia, no dos en paralelo.
  - ✅ **Arrastrar de verdad, construido el mismo día (8-nov-2026, el coordinador pidió seguir de una vez):** nueva dependencia `@dnd-kit` (`core`/`sortable`/`utilities` -- sin vulnerabilidades propias, verificado con `npm audit` antes y después de instalarla). Cada ítem de la unidad tiene una asa (ícono de 6 puntos) que se mantiene presionada ~200ms antes de que el arrastre empiece (`PointerSensor` con `activationConstraint: { delay: 200, tolerance: 8 }`) -- ese delay es justamente "mantenerla presionada", para no confundir un scroll normal del dedo con una intención de arrastrar. Las flechas se dejaron también, como respaldo accesible/sin tacto. Las dos vías comparten `guardarOrden()`: reescribe TODOS los `order_index` en dos fases (temporales negativos únicos, después los finales 1..N) por el mismo motivo que ya rompía el intercambio por parejas -- el `UNIQUE (unit_id, order_index)`.
- ✅ **Subir una imagen la dejaba en negro -- causa confirmada con una foto real de prueba (3ª vuelta, 8-nov-2026).** El coordinador mandó la foto misma; se le extrajo el perfil de color incrustado (`PIL`/`ImageCms`, fuera de la app): **"Display P3 Gamut with sRGB Transfer"** -- exactamente el perfil de gama ancha que graban por defecto las cámaras Android recientes, y una causa documentada de que algunos navegadores dibujen negro en canvas sin avisar ningún error. Se armó un arnés de prueba en el propio navegador embebido para comparar `createImageBitmap` (con y sin `colorSpaceConversion`) contra `<img>` -- los tres decodificaron bien ahí, lo que confirma que el bug depende de la versión de navegador/WebView del teléfono del coordinador, no reproducible en este entorno. Como no se podía verificar a ciegas un tercer intento más, se atacó la causa de raíz en vez de probar más rutas de decodificación: **`lib/comprimir.ts`** ahora, para un JPEG, **quita el segmento de perfil ICC (`APP2 ICC_PROFILE`) del archivo antes de decodificarlo** (parser de marcadores JPEG propio, probado con un JPEG sintético armado a mano) -- sin el perfil, el navegador interpreta los valores de color directo como sRGB, nunca rotos. Se queda además el reintento con `<img>` primero y `createImageBitmap` (con y sin `colorSpaceConversion`) como respaldo, y la detección de negro por si de verdad no se puede decodificar de ningún modo (sube el original sin comprimir). Pendiente: confirmar con el coordinador que ya no pasa con una foto de cámara real, en su teléfono.
- Solo en staging.

### 8.15 Ronda de prueba en vivo del estudiante + chequeo masivo (8-nov-2026)

El coordinador probó como estudiante y reportó varias cosas a la vez; se investigó cada una contra la base de `zr-staging` antes de tocar código.

- ✅ **Bug real, no era el bug de aprobación de contenido: `exams.unit_id` nunca se guardaba.** Al crear un examen desde una unidad, `crear-examen/nuevo` solo guardaba el enlace en `unit_items` (unit_id + exam_id) pero nunca en la columna `exams.unit_id` misma -- y `fn_calendar_sync_exam` (migración 179) decide si el examen entra al calendario mirando justo esa columna. Resultado: un examen con fecha (`opens_at`/`closes_at`, §8.12) nunca aparecía en `/calendario`, aunque la tarea si aparecía. Corregido el alta (ahora sí guarda `unit_id`) y **migración 202** rellena lo que ya existía -- confirmado en la base: los 2 exámenes de prueba ya generaron su fila en `calendar_events`.
- 🟡 **"Todo el material que subo sale 'Todavía no disponible'" -- no es un bug, es el flujo de aprobación de siempre funcionando.** Se revisó la unidad "Spanish 1" en la base: de 7 materiales subidos, 5 seguían `is_published=false, approval_status='pendiente'` (el archivo recién subido espera revisión de administración, regla de Fase 0 que sigue vigente) y los 2 exámenes seguían `status='oculto'` (nadie los había publicado). Los 2 materiales que sí estaban aprobados ("Hi", el bloque de texto, y "Gzlgxogx") se veían bien en la captura del coordinador -- confirma que el mensaje "Todavía no disponible" (el fix de §8.12 contra el bucle silencioso) está funcionando como se diseñó, no rompiendo nada. Para destrabar en caliente: aprobar en `/material` (Dirección/admin) y publicar el examen desde `/crear-examen`. **Pregunta de producto sin resolver, para Pedro/el coordinador**: ¿el material subido DENTRO de una unidad (a diferencia de subirlo suelto) debería saltarse la revisión de administración, igual que ya hacen el bloque de texto y el video de YouTube? Hoy no -- sigue el mismo flujo de siempre.
- ✅ **El acceso directo "Material" del inicio llevaba a la pantalla vieja (`/contenido`), con material de antes de Aula Virtual.** Esa pantalla se había retirado del menú principal desde la reunión del 31-oct-2026 (§8.2) pero el tile de inicio (`app/(app)/page.tsx`) nunca se actualizó. Ahora apunta a `/unidades`, igual que "Revisar el material del módulo". Se encontró el mismo patrón en la campanita de notificaciones (`components/ui/Campanita.tsx`): tocar "Ver" en una notificación de "material nuevo" también llevaba a `/contenido` -- corregido a `/unidades` (y la de "tarea nueva" ahora lleva directo a la unidad, usando el `unit_id` que ya viaja en el aviso desde la migración 199).
- ✅ **Acercar imagen/PDF dentro del visor -- pedido del coordinador, y ya estaba en el pedido original de la primera reunión.** La app desactiva el pellizco nativo del navegador EN TODA la app a propósito (`app/layout.tsx`, `viewport.userScalable: false`, decisión documentada de oct. 2026 "para que se sienta como app, no como página web"). Se construyó un acercamiento propio, solo dentro de `VisorMaterial` (imagen y PDF): botones flotantes −/100%/+ que cambian el ANCHO del contenido (no un `transform`, para que el contenedor con scroll genere barras de verdad) de 100% a 300%, con el resto de la pantalla sin tocar.
- **Investigado, sin hallazgo real: "¿hay cambios de producción que no llegaron a staging en Notas?"** Se comparó el contenido completo de `develop` contra `main` (no solo nombres de commit, que divergen por los cherry-picks). La única diferencia real en archivos de Notas es que `develop` tiene el tipo `'tarea'` en `RegistrarEvaluacion.tsx` (de la fusión Aula Virtual → Notas, migración 193, que es solo de staging) -- es decir, staging tiene MÁS, no menos. Todo lo demás que Dirección Académica pidió en Notas (reordenar columnas, historial por sesión, formato "12.00", barra lateral colapsable, color de scrollbars, cohortes/programas, checklist de planillas) ya está igual en los dos archivos. Si el coordinador ve algo específico distinto, hace falta una captura puntual para seguir -- no se encontró ninguna pantalla de Notas con contenido distinto entre los dos entornos.
- **Explicado, sin cambios de código: ¿quién/dónde/cómo decide la nota mínima de aprobación?** Vive en `system_config`, pantalla **`/configuracion`** -- **solo super_admin la puede abrir** (RLS "super: escribir config", migración 012; Dirección Académica no tiene acceso, ni siquiera de solo lectura, a esa pantalla). Ahí, bajo el grupo "Módulos y notas": `module.passing_threshold_first` = 10 (primer módulo del programa) y `module.passing_threshold_default` = 12 (del segundo en adelante); además `exam.individual_passing_score` = 10, para una evaluación suelta (igual en `zr-prod` y `zr-staging`). El trigger `fn_set_passing_threshold` (migración 005) lo copia a `module_enrollments.passing_threshold` **una sola vez, al matricular al estudiante en el módulo** (mira `modules.order_index` para decidir cuál de los dos aplica) -- después de esa matrícula, cambiar el valor en `system_config` no mueve el umbral ya asignado a estudiantes existentes, solo afecta a nuevas matrículas. **No existe ninguna pantalla para cambiar el mínimo de UN estudiante puntual** -- ni Dirección Académica ni super_admin tienen esa opción hoy; solo el valor global de `system_config`, aplicado automáticamente según el orden del módulo. Coincide exactamente con lo documentado en §5.2.
- **Chequeo masivo de cierre:** `npm run typecheck`, `npm run build` y los advisors de seguridad de `zr-staging` sin hallazgos nuevos (el único error de advisor es una vista `SECURITY DEFINER` preexistente, sin relación con el trabajo de hoy). Todo lo de esta sección solo en staging.

### 8.16 Correcciones al zoom, calendario de Android, tutorial desactualizado (8-nov-2026)

- ✅ **El botón de zoom quedaba al final de un documento largo, no a la vista -- corregido.** Estaba con `position: absolute` dentro del contenedor con scroll, así que en un PDF de varias páginas aparecía en la última, no "flotando" de verdad. Ahora es `position: fixed` (clavado a un punto de la PANTALLA, sin importar cuánto se haya desplazado el documento).
- ✅ **El zoom ahora vale para TODOS los documentos que se ven dentro de la app, no solo imagen/PDF** -- se agregó también al visor de Word. PowerPoint se queda sin zoom (se abre en una pestaña del navegador, fuera de nuestro control).
- ✅ **Pellizcar con dos dedos, además de los botones.** La app desactiva el pellizco nativo del navegador a propósito en TODA la app (`app/layout.tsx`, `userScalable: false`, decisión de oct. 2026 "para que se sienta como app") -- se armó un gesto de pellizco propio, solo dentro del visor (`touchmove` registrado a mano con `{ passive: false }`, porque React lo adjunta pasivo por defecto y ahí `preventDefault()` no sirve de nada).
- ✅ **"Agregar a mi calendario" en Android descargaba un archivo en vez de abrir el calendario directo (confirmado en un Samsung).** En iPhone, Safari abre la hoja de "Agregar al calendario" apenas se descarga el .ics -- es su comportamiento nativo con ese tipo de archivo. Android no hace eso: el archivo se queda en Descargas y hay que ir a abrirlo a mano. Se detecta Android (`navigator.userAgent`) y, en vez de generar el .ics, se abre el link de "agregar evento" de Google Calendar (abre directo la pantalla de agregar, sin descargar nada) -- cubre a la inmensa mayoría de teléfonos Android, que traen Google Calendar. iPhone y escritorio siguen con el .ics de siempre.
- ✅ **El tutorial ("Cómo usar la app") seguía describiendo pantallas viejas.** La regla de actualizarlo con cada cambio (§A2 de este documento) ya existía desde antes -- no se había seguido durante todo el trabajo de Aula Virtual de estos días. El paso del estudiante sobre "Accesos" decía "revisas el material... y le preguntas al profesor" pero la pantalla real ahí muestra "Calendario" y "Material" (dudas está en la barra de abajo, no en esa sección) -- corregido el texto, mismo `id` de siempre (nunca se cambia, es lo que queda guardado por estudiante). Se agregaron 2 pasos nuevos al tutorial del profesor que no existían: pegar un link de YouTube al crear material, e importar preguntas desde Word/Excel/CSV al crear un examen.
- 🟡 **"Me aparece como que ya vi material que nunca abrí" -- no fue algo que yo marcara a mano (solo hice consultas de lectura).** Se revisó `material_progress` en la base: la cuenta de estudiante de prueba sí tiene `completed_at` puesto HOY para esos materiales, en sucesión rápida (14-17 segundos entre uno y otro) -- consistente con que la propia cuenta de prueba los abrió brevemente en algún momento más temprano de hoy (una imagen se marca "vista" apenas carga, por diseño desde antes de esta sesión; un video/audio corto de prueba se completa rápido si se reproduce entero). No se encontró ningún lugar del código que marque esto sin que el estudiante realmente abra el material. Si se quiere que una imagen necesite más que solo cargar para contar como "vista", es un cambio de regla de producto, no un bug -- pendiente de decidir.
- **Explicado, sin cambios de código: el flujo real de aprobación de material.** Profesor sube el archivo (queda `pendiente`) → Dirección Académica/admin lo aprueba en `/material` → recién ahí el estudiante lo ve normal (título, tipo, miniatura) → lo abre → al verlo completo, queda con el check de "completado". Es exactamente el flujo que describió el coordinador. Para un examen es aparte: el profesor lo crea (`oculto` por defecto) y tiene que publicarlo desde `/crear-examen` -- ahí es donde se destraban los 2 exámenes de prueba que seguían "no disponible".
- Todo lo de esta sección solo en staging.

### 8.17 Sin acceso al listado de exámenes -- causa del examen sin publicar (8-nov-2026)

El coordinador encontró la causa real de que los exámenes de prueba se quedaran sin publicar: **no existía ningún acceso al listado de exámenes (`/crear-examen`) desde el menú del profesor** -- solo se llegaba escribiendo la URL a mano, o por accidente (el botón "Cancelar" al editar un examen manda ahí). Esto venía desde Fase 0 (comentario explícito en el código: "Sesiones, Exámenes y Calificar se retiran del menú... se retoman en la fase siguiente") -- con Aula Virtual ya creando exámenes de verdad, era hora de retomarlo.

- ✅ **Nueva pestaña "Exámenes" en el menú del profesor** (`app/(profesor)/layout.tsx`), entre "Unidades" y "Notas". La ruta ya estaba permitida en `proxy.ts` (`RUTAS_PROFESOR`) desde antes -- solo faltaba el botón.
- ✅ **`/crear-examen` ya NO deja crear un examen nuevo -- pedido explícito.** Se quitaron los dos botones "Crear examen"/"Crear el primero"; esa pantalla ahora es solo para ver, editar, publicar o borrar lo que ya existe. Crear un examen nuevo sigue siendo solo desde dentro de una unidad, en Aula Virtual -- la pantalla vacía ahora manda ahí ("Ir a Aula Virtual") en vez de abrir el formulario de crear.
- ✅ **Interruptor "Publicar de una vez" / "Guardar como borrador" al crear un examen** (`crear-examen/nuevo`), **"Publicar de una vez" elegido por defecto** -- pedido explícito, para no depender de que el profesor se acuerde de ir a publicarlo después. Si los puntos de las preguntas no cuadran con el puntaje máximo, esa opción se deshabilita sola (la misma regla que ya impedía publicar desde la lista, `trg_validate_exam_publish`) y cae a "Guardar como borrador". Técnicamente: el examen se inserta oculto igual que siempre (antes de tener preguntas no hay nada que publicar), se insertan las preguntas, y recién ahí -- si se eligió publicar de una vez -- se actualiza a `habilitado`.
- Solo en staging.

### 8.18 Certificación vs. práctica: intentos, mensajes, bucle de examen, checks y gating de materiales (8-nov-2026)

Pedido largo del coordinador tras probar como estudiante, con 5 partes. Todo solo en `zr-staging`.

- ✅ **El profesor ya no ve "Intentos"/"Espera entre intentos" al crear o editar un examen de certificación** (`crear-examen/nuevo`, `crear-examen/[examId]`) -- una certificación siempre es un solo intento, por diseño; esos dos campos solo tenían sentido para práctica. Al guardar, el servidor recibe `max_attempts=1, cooldown_hours=0` fijo para certificación, sin depender de lo que haya quedado en el formulario oculto.
- ✅ **Mensaje distinto al agotar intentos, según el tipo.** Antes `fn_exam_attempt_prepare` (el disparador que decide si se puede empezar un intento) decía siempre "Ya agotaste tus intentos para este examen" -- confuso en una certificación, que es de un solo intento por diseño (suena a que debería tener más). Migración 203: para `kind='certificacion'` el mensaje pasa a "Ya has presentado este examen."; para formativo/práctica se queda igual, y sigue agotándose normal según `max_attempts` después de 2 intentos (o los que el profesor haya puesto).
- ✅ **Bucle real corregido: `/examenes` (la lista) no tiene ningún acceso desde el menú del estudiante** -- igual que le pasaba al profesor con `/crear-examen` (§8.17) antes de ese fix. Al agotar los intentos o completar el examen, la pantalla devolvía a `/examenes` con `router.push`, un callejón sin salida: la flechita de atrás del teléfono volvía al examen bloqueado, que mostraba el mismo mensaje otra vez -- un bucle de verdad. Los 5 sitios que mandaban ahí (`app/(app)/examenes/[examId]/page.tsx`: bloqueado, entrega exitosa, al salir del examen; `app/(app)/examenes/[examId]/revision/page.tsx`: examen no encontrado y el botón de volver; `components/ui/Campanita.tsx`: notificación de examen habilitado sin `exam_id` en el payload) ahora usan `router.replace('/unidades')` (no `push`, para que la flechita de atrás tampoco regrese al callejón) o apuntan directo a `/unidades`. La pantalla bloqueada además cambió su botón de "Volver" a "Volver a mi aula", para que quede claro adónde va.
- ✅ **Decisión sobre la pantalla `/examenes` (opción B, no se quitó):** tiene funciones reales que no existen en otro lado -- notas de exámenes calificados, "Ver revisión", solicitar rehabilitación tras abandonar un examen. En vez de eliminarla, se le agregó acceso real: botón "Mis exámenes" en el encabezado de `/unidades` (junto al de "Calendario"), y la propia pantalla `/examenes` ahora tiene su `BotonVolver` hacia `/unidades` (no tenía ninguno).
- ✅ **Checks de completado para examen y tarea, no solo material.** `app/(app)/unidades/[unitId]/page.tsx` solo marcaba "Completado" (ícono + etiqueta verde) para material, vía `material_progress` -- un examen entregado o una tarea ya enviada se quedaban con el mismo aspecto que uno sin hacer, fácil de confundir con lo que falta. Ahora también consulta `exam_attempts` (estado `entregado`/`calificado`) por examen y `submissions` (existencia de una entrega) por tarea del mismo estudiante. A propósito **sin check**: dudas (no es algo que se "complete") y lecturas/bloques de texto (no hay evento de "visto" que registrar para ellas).
- **Confirmado, sin cambios de código: el gating de materiales obligatorios antes de una certificación, por fecha Y por completitud, ya funciona como lo describió el coordinador.** Con el ejemplo que dio (10 materiales obligatorios del 1 al 10 de noviembre, certificación con `opens_at` del 12 de noviembre, en la misma unidad): (1) antes del 12, el ítem se ve bloqueado con "Se abre el 12 de noviembre..." (`examNoAbre` en el cliente) y el servidor lo rechaza igual si se intenta por otra vía (`fn_exam_attempt_prepare`, migración 200); (2) llegado el 12, si falta ver algún material obligatorio, el nodo de la certificación se ve bloqueado con "Completa los materiales obligatorios" (`certificacionTrabada`) y el servidor también lo rechaza (`fn_unit_required_complete`, válido desde la migración 185/190). El alcance real es "todos los materiales obligatorios de la MISMA unidad", no estrictamente "los que están antes en el orden" -- en la práctica da igual, porque el profesor arma la unidad con los materiales primero y la certificación al final, que es exactamente el caso que describió. Si algún día se necesitara el corte estricto por posición (p. ej. una certificación a mitad de unidad, con materiales después que no deberían contar), habría que acotar el filtro de `obligatorios` por `order_index` -- no se construyó porque no es el caso de uso descrito.
- ✅ **Bug responsive real, reportado con captura (8-nov-2026): el botón nuevo "Mis exámenes" (de este mismo punto, junto a "Calendario" en `/unidades`) partía el párrafo de descripción palabra por línea en el teléfono.** Causa: `Encabezado` (`components/ui/Editorial.tsx`), el componente compartido de cabecera de pantalla que usan `/unidades`, `/calendario`, `/cohortes`, `/estudiantes`, `/material`, `/personal`, `/contenido-docente` y más, ponía el texto y la prop `accion` en la misma fila flex siempre, sin apilar en móvil -- con dos botones (shrink-0) el texto quedaba con un ancho angosto y se partía. Se cambió a `flex-col` por defecto y `sm:flex-row` desde 640px (patrón estándar) -- en el teléfono los botones bajan debajo del texto; en pantallas más anchas vuelven a la misma fila, igual que antes. Corregido para TODAS las pantallas que usan `Encabezado` con `accion`, no solo Unidades.
- 🟡→✅ **El pellizco con dos dedos (§8.16) no funcionaba de verdad en el teléfono -- los botones +/- sí, el gesto no.** Primer intento (`touch-pan-x touch-pan-y` + el fix del `distInicioRef.current` falsy-en-0) **no bastó** -- el coordinador probó en vivo y seguía sin funcionar. Causa de fondo, distinta a la que se pensó: el pellizco estaba reinventado a mano (`addEventListener('touchmove', ...)`, cálculo de distancia entre los dos toques) justamente porque el navegador tiene el zoom nativo apagado en TODA la app (`app/layout.tsx`, `userScalable: false`, decisión de oct. 2026 "para que se sienta como app"). En vez de seguir afinando un gesto hecho a mano que ya había fallado dos rondas, se cambió de estrategia: **se reactivó el zoom NATIVO del navegador, pero solo en las pantallas que usan el visor de material** -- Next.js deja que un segmento de ruta reemplace el `viewport` del layout raíz con su propio `export const viewport`, así que se agregó un `layout.tsx` nuevo (solo con ese export, sin JSX propio) en las 3 rutas que usan `VisorMaterial`: `app/(app)/unidades/[unitId]/material/[itemId]`, `app/(profesor)/unidades-docente/[unitId]/material/[itemId]` y `app/(profesor)/unidades-docente/tarea/[assignmentId]`. Verificado en el navegador (`document.querySelector('meta[name="viewport"]')`) que el `<meta>` cambia a `user-scalable=yes` SOLO en esas 3 rutas y sigue en `no` en el resto de la app. El gesto hecho a mano (`usePinchZoom`) se retiró de `VisorMaterial.tsx` -- ya no hace falta, y había fallado dos veces. Los botones +/- se quedan igual, como alternativa sin gestos (mouse, accesibilidad).
- ✅ **El mismo chequeo, otro bug de responsive: la etiqueta "Obligatorio (toca para quitar)" se superponía con el botón "Quitar" en rojo** (`/unidades-docente/[unitId]`, modo edición). Causa: el componente compartido `Etiqueta` (`components/ui/Editorial.tsx`) tenía `whitespace-nowrap` -- con un texto tan largo, en vez de partirse en dos líneas se desbordaba por encima del botón vecino. Se quitó el `nowrap` (sin efecto en las demás ~60 etiquetas cortas de la app). **Segunda vuelta, pedida por el coordinador sobre el primer fix** ("se ve feo, grande, asimétrico"): la etiqueta se sacó de la columna del título y se puso chiquita, apilada debajo de "Quitar", con el texto completo recortado al `title`/tooltip. **Tercera vuelta, pedida por el coordinador sobre esa misma tarjeta** ("ya no dice que es obligatorio... las tarjetas más altas... el icono arriba a la izquierda, el título correcto abajo, los botones al final"): rediseño completo de la tarjeta de cada ítem (`unidades-docente/[unitId]`, modo edición) en 3 filas propias -- (1) asa de arrastrar + ícono arriba, (2) título a todo el ancho de la tarjeta (antes compartía fila con el ícono y se partía feo en títulos largos en mayúsculas), (3) una fila de botones al final ("Quitar" +, si es material, "Obligatorio (toca para quitar)"/"Opcional (toca para hacer obligatorio)" -- el texto completo volvió, ahora cabe sin desbordar porque tiene su propia fila). De paso se quitaron las flechitas de subir/bajar de las tarjetas (pedido explícito, "deja nada más los punticos para arrastrar") -- `moverItem()` y el ícono de flecha quedaron sin uso y se borraron; el teclado sigue pudiendo reordenar (`KeyboardSensor` de `@dnd-kit`, ya estaba desde antes).
- **Mismo chequeo, bug real encontrado con una revisión automatizada de desborde horizontal** (`document.documentElement.scrollWidth` contra `window.innerWidth`, corrido a 320px -- el ancho de un iPhone SE de 1ª generación, el teléfono viejo más angosto que sigue viéndose hoy): el selector `<select>` de "Agregar material ya subido" y el de "Mini-chequeo al terminar" (`unidades-docente/[unitId]`) desbordaban la pantalla 18px a la derecha. Causa: un `<select>` nativo con `flex-1` dentro de una fila `flex`, sin `min-w-0`, no se encoge por debajo del ancho de su opción más larga (p. ej. "Prueba QA end-to-end.txt") -- un `<select>` no respeta `flex-shrink` como un `<div>` normal. Se agregó `min-w-0` a los dos; se revisaron los otros 13 `<select>` de la app y ninguno más está en una fila `flex` con este riesgo (todos son `w-full` o usan la clase compartida `CAMPO`, de bloque completo).
- ✅ **Tercera vuelta sobre la misma tarjeta, pedida por el coordinador** ("ya no dice que es obligatorio... las tarjetas más altas... el icono arriba a la izquierda, el título correcto abajo, los botones al final"): rediseño completo de la tarjeta de cada ítem en `unidades-docente/[unitId]` (modo edición), en 3 filas propias -- asa+ícono arriba, título a todo el ancho de la tarjeta en su propia fila (antes compartía fila con el ícono y se partía feo en títulos largos en mayúsculas), y una fila de botones al final ("Quitar" + "Obligatorio (toca para quitar)"/"Opcional (toca para hacer obligatorio)", con el texto completo de vuelta -- ahora cabe sin desbordar porque tiene su propia fila entera). De paso se quitaron las flechitas de subir/bajar (pedido explícito, "deja nada más los punticos para arrastrar") -- `moverItem()` y su ícono, código muerto, se borraron; `KeyboardSensor` de `@dnd-kit` (ya estaba desde antes) sigue permitiendo reordenar con el teclado.

### 8.19 Chequeo masivo del domingo 8-nov-2026 (noche) — antes de la reunión del lunes con el profesor de inglés

Pedido explícito del coordinador: después de las correcciones de responsive/zoom de arriba, un chequeo total del entorno de prueba (funcional + responsive) en los perfiles estudiante, profesor, dirección académica y super_admin, antes de la reunión de demostración del lunes 9-nov a las 9pm (profesor de inglés, Dirección Académica, Pedro, Marco).

**Metodología**: se usaron las 4 cuentas QA que ya existían en `zr-staging` (contraseña temporal puesta y luego reemplazada por una aleatoria desconocida al terminar -- no queda ninguna contraseña de prueba activa). Responsive probado en 3 anchos (320px -- iPhone viejo --, 768px, 1440px) con un chequeo automatizado de desborde horizontal (`document.documentElement.scrollWidth` vs `window.innerWidth`) en cada pantalla visitada, no solo a simple vista.

**Encontrado y corregido en esta pasada:**
- El pellizco de dos dedos (arreglado el viernes/sábado con `touch-action`) seguía sin funcionar en vivo -- causa real y solución final, ver el bullet de arriba (zoom nativo por ruta).
- La etiqueta "Obligatorio" superpuesta con "Quitar", y su rediseño completo en 2 vueltas más -- ver bullets de arriba.
- 2 `<select>` que desbordaban la pantalla a 320px -- ver bullet de arriba.

**Verificado funcionando, sin bugs:** certificación vs. práctica (intentos ocultos/forzados), calificar una redacción real como `super_admin` (el fix de `graded_by→profiles` sigue funcionando), la nota llega sola a Notas al calificar (H.33), Dirección/super_admin entran a Unidades como ellos mismos, cero desbordes horizontales en `/unidades`, `/unidades-docente/[unitId]`, `/crear-examen` (lista y nuevo/editar), `/calificar/[examId]` y `/[attemptId]`, `/notas-academicas/[cohortId]`, `/cohortes`, `/material`, `/personal`, `/configuracion`, `/panel`, `/hoy`, `/dudas-docente`, `/notas-docente`, `/temario-docente`, `/perfil-docente`, `/contenido-docente`, `/feedback-modulo-docente`, en los 3 anchos probados. Advisors de seguridad de `zr-staging`: sin hallazgos nuevos (el mismo patrón de siempre, documentado en sesiones anteriores).

**No cubierto en esta pasada, documentado para no dar una falsa sensación de cobertura total:** no se recorrieron las ~180 funciones del documento maestro en los 4 perfiles (es un chequeo de varios días); no se probó en un teléfono físico real (solo el emulador de anchos del navegador de pruebas -- recomendado que alguien lo abra en su propio teléfono antes de la reunión, sobre todo el pellizco); no se tocaron los roles vendedor/zr_coffee (no son parte de la demo del lunes); no se re-probaron los módulos ya estables de antes (Asistencia, ZR Coffee, Finanzas) porque no se tocó código ahí esta semana.

**Documentos generados**: `docs/reportes/chequeo_masivo_2026-11-08.md` (este chequeo, detallado) y `docs/reportes/cambios_2026-11-06_a_2026-11-08.md` (lista completa de todo lo hecho desde el viernes, para pasarle a Pedro).

### 8.20 Bug real: subir un video grande fallaba con "The object exceeded the maximum allowed size" (8-nov-2026)

Reportado con captura: un video de ~150MB no subía. Causa: el bucket `contenido` no tenía `file_size_limit` propio, así que usaba el límite global del proyecto (más bajo que un video de clase típico) -- `comprimirSiPesa` (`lib/comprimir.ts`) solo sabe comprimir imagen/PDF/Office, nunca tocó video (no hay forma liviana de transcodificar video en el navegador), así que un video pesado siempre se sube tal cual y topaba con ese límite. **Migración 204**: `file_size_limit` del bucket `contenido` subido a 500MB -- suficiente para un video de clase típico, sin intentar comprimirlo. Solo en staging.

### 8.21 Guardar examen como borrador bloqueado por el tope de 100%, y borrar un examen no lo quitaba de Notas (8-nov-2026)

Dos bugs reales reportados juntos. Solo código, sin migración, solo staging.

- ✅ **Guardar como borrador fallaba con "ya hay 100% ocupado" aunque un borrador todavía no cuenta en Notas.** Causa: `exams.weight` se sincroniza a `manual_exam_definitions` (trigger de la migración 193) sin mirar si el examen está publicado -- así que el tope de 100% (`fn_validar_suma_pesos`) se disparaba igual para un borrador que nadie iba a ver. Corregido en `crear-examen/nuevo`: si se elige "Guardar como borrador", se guarda `weight: 0` (no cuenta para el tope de nadie) y se salta el chequeo anticipado del cliente; el % que el profesor quiso se vuelve real recién al publicarlo (de una vez, o después editando). No se tocó `crear-examen/[examId]` (editar uno ya existente) -- decisión de alcance por tiempo, no bug confirmado ahí.
- ✅ **Eliminar un examen desde `/crear-examen` no lo quitaba de Notas si ya tenía nota puesta.** A propósito, borrar una UNIDAD completa sí protege una evaluación ya calificada (migración 199, `fn_limpiar_definicion_huerfana_examen`) -- pero aquí el profesor está borrando el EXAMEN mismo, así que la nota que generó debe irse con él. `app/api/delete-exams/route.ts` ahora borra explícitamente `manual_exam_scores` y `manual_exam_definitions` ligados al examen antes de borrar la fila de `exams`, sin importar si ya tenía nota.
- **No se construyó** (pedido aparte, de alcance mayor, descartado por tiempo): una lista de "borradores" como pantalla separada para volver a agregar un examen sin publicar -- la pantalla `/crear-examen` ya lista los borradores existentes (filtro "sin publicar"), que cubre la necesidad real sin construir nada nuevo.
- ✅ **Reportado al probar el fix de arriba: un examen en borrador ya aparecía como columna en Notas**, aunque nadie lo vio ni lo presentó. Las 3 pantallas que leen `manual_exam_definitions` para mostrar columnas (`/notas-academicas/[cohortId]` dirección, `/notas/[cohortId]` profesor, `/notas` estudiante) ahora traen también el `status` del examen de origen (`exams:source_exam_id(status)`) y descartan las definiciones cuyo examen sigue `oculto`. `RegistrarEvaluacion.tsx` (la pantalla de gestión/registro manual, no la de notas) no se tocó a propósito -- no es donde se reportó el bug.
- **Limpieza de datos**: se encontró y borró a mano una fila huérfana real en `manual_exam_definitions`/`manual_exam_scores` ("PARCIAL INTRODUCTORIO", 25%, nota 13/20) -- quedó de una eliminación hecha ANTES de que el fix de borrado de arriba estuviera desplegado. Confirmado: `exams` ya no tenía esa fila, pero Notas sí.

### 8.22 El profesor no veía si su material fue aprobado/rechazado, ni por qué (8-nov-2026)

Reportado explícito: "al profesor no se le muestra nada, ni un mensaje, cuando dirección académica lo aprueba o lo rechaza". El dato ya existía (`content_items.approval_status`/`review_message`, de Fase 0) -- faltaba la UI. Se agregó una etiqueta junto a cada material en `unidades-docente/[unitId]` (modo edición, misma fila que "Quitar"/"Obligatorio"): **Aprobado** (verde), **En espera de aprobación** (gris), o **Rechazado -- toca para ver por qué** (rojo, tocable -- despliega `review_message` debajo de la tarjeta). **Confirmado funcionando por el coordinador en vivo.** Pedido dos cosas más sobre el mismo punto: (1) la etiqueta también en el modo LECTURA (`Recorrido`/`Paso`), no solo en editar -- agregada igual; (2) que le llegue una notificación de verdad al aprobar/rechazar, no solo que lo vea al entrar. **Migración 205**: trigger `fn_notify_material_revisado` (AFTER UPDATE en `content_items`, dispara solo cuando `approval_status` cambia a `aprobado`/`rechazado`) -- nuevos tipos `material_aprobado`/`material_rechazado` agregados al check de `notifications.type`; el cuerpo del rechazo usa `review_message` si existe. `Campanita.tsx` ruteada: le llega al profesor que subió el material (`uploaded_by`), lleva a `/unidades-docente/[unitId]` (su propia Unidades, no la del estudiante). Solo staging.

### 8.23 Revisión masiva y cambios de la reunión del 9-nov-2026 (13-nov-2026)

Informe completo en `docs/reportes/revision_masiva_2026-11-13.md`. Resumen:

- **"Solo funciona en PTMA-2026-II módulo 2" tenía dos causas.** (1) Bug real, corregido: subir material/examen/tarea/bloque de texto *desde una unidad* fallaba en silencio -- `order_index` calculado como `cantidad+1` chocaba con `UNIQUE (unit_id, order_index)` tras quitar un ítem, el error se ignoraba, y se usaba el programa/módulo del selector (o la primera cohorte activa) en vez de los de la unidad. Ahora `lib/unidad-orden.ts` y `lib/cohorte-unidad.ts`. (2) Regla de producto, no bug (migración 158): el profesor solo escribe en módulos vigentes y asignados; dirección y super_admin no tienen esa restricción (matriz RLS 4 roles × 2 cohortes × 13 módulos). El profesor ahora ve un mensaje claro. **Decisión pendiente**: si se quiere que el profesor prepare módulos futuros, cambiar `profesor_dicta` y `profesor_ve_material`.
- Corregidos: `/examenes-academicos` mostraba 0 (embed con la FK vieja tras la 196), `/crear-examen` vacío para dirección/super_admin, `delete-exams` negaba a esos roles, nota de tarea sin tope (0–20), aviso de cohorte activa sin módulo en `/cohortes`, etiqueta "Módulo:" que mostraba la unidad.
- **Reunión (todo menos lo de Arjona):** videos y audios por enlace de Google Drive además de YouTube (`idDeDrive`/`embedDeEnlace` en `lib/material.ts`, visor `/preview` de Drive; el archivo debe estar compartido con "cualquier persona con el enlace"); perfil de estudiante de prueba adicional (cédula `V-90000004`, solo staging). El despliegue a producción de jueves/viernes **no se hizo**: sigue pendiente.
- `develop` no compilaba: `/electude` (otro colaborador) con JSX roto y su inserción a medias en el Inicio de todos los estudiantes. Reparada la pantalla; se quitó la inserción del Inicio.
- CI de GitHub: roto desde siempre (`upload-artifact@v3` bloqueado). Ahora `build` (typecheck + build) es la puerta bloqueante y en verde; `db-tests` es no bloqueante porque las migraciones no se reproducen desde una BD vacía (`ALTER TYPE` de la 021) -- pendiente de Marco.
- **Riesgo conocido sin resolver:** `units` no tiene `cohort_id` (las unidades se comparten entre cohortes del mismo programa y módulo, aunque material y exámenes sí son por cohorte). Ver informe.
- Solo en staging; `zr-prod` sin tocar.

### 8.24 Módulos nuevos y profesor en módulos futuros (13-nov-2026)

- ✅ **Dirección Académica y super_admin pueden agregar módulos nuevos a un programa** (`/modulos`, sección "Agregar un módulo nuevo"): eligen un programa (o todos), nombre, resumen corto y duración; se agrega al final del orden de ese programa. La RLS (`is_academico()`, migr. 066) ya lo permitía; solo faltaba la pantalla.
- 🟡 **El profesor puede preparar material y exámenes de módulos que aún no empiezan** (decisión de Pedro): migración 206 (`profesor_dicta`/`profesor_ve_material` sin la condición de estado) y se quitó el bloqueo en `contenido-docente`. La 206 la aplicó el coordinador a mano en el editor SQL de `zr-staging` (13-nov-2026; el conector y el CLI no podían). Falta probar una subida como profesor en un módulo futuro. Notas/Feedback/Temario siguen bloqueados para módulos futuros.

### 8.25 Reunión del 14-nov-2026 — cambios a Unidades (staging)

Salió de 4 audios transcritos en local (`faster-whisper`). Hecho:
- ✅ **Botón flotante "Guardar cambios"** abajo en el modo edición de la unidad (el "Listo" de arriba quedaba escondido).
- ✅ **Enlaces:** "Video por enlace" acepta cualquier link http(s). YouTube/Drive se ven dentro de la app (con botón "Pantalla completa" y "¿No se ve? Abrir en otra pestaña", por el Drive negro en Tecno); cualquier otro (Google Fotos, una página) sale como tarjeta "Abrir enlace".
- ✅ **Video subido:** `max-h-[85dvh]` + `object-contain` (vertical se ve completo, horizontal sin cortarse).
- ✅ **Notas ↔ Unidades:** borrar una evaluación desde Notas (`RegistrarEvaluacion`) borra también el examen (`/api/delete-exams`) o la tarea de origen. Crear un examen cuyo % ya no cabe lo guarda como borrador (con aviso) en vez de bloquear.
- 🟡 **Texto con formato:** otra sesión lo construyó en paralelo (`components/ui/TextoRico.tsx`, con marcas visibles + vista previa). La reunión pidió que el profesor no vea códigos (editor visual); queda por decidir si se cambia a un editor visual.
- 🟡 **Pendiente:** (1) en `/modulos`, elegir primero el tipo (PTMA/PFTA) y luego el corte: hoy los módulos son por programa, no por corte; falta definir qué significa. (2) Eliminar una unidad deja en Notas la evaluación de tareas ya calificadas (§8.10); la reunión pide que se borre -- requiere migración sobre `fn_eliminar_unidad`. (3) El video de Drive que se ve negro en un Tecno no se pudo reproducir aquí. (4) Google Fotos no tiene embed público: queda como "Abrir enlace".

### 8.26 Plantillas, tipo→programa y fotos por enlace (14-nov-2026, segunda ronda de la reunión)

- ✅ **Plantillas de unidad** (migración 207, aplicada a staging y probada con rollback sobre una unidad real de 8 ítems: copió 8 ítems, 1 examen con 4 preguntas y 1 tarea): botón "Guardar plantilla" junto a "Corregir nombre"/"Eliminar" en `/unidades-docente` y "Agregar unidad ya creada (mis plantillas)" al crear. Solo las ve su dueño (`unit_templates`, RLS por `owner_id`). RPC `fn_guardar_plantilla_unidad` / `fn_importar_plantilla_unidad` (`security definer`, validan rol y `profesor_dicta`). Al importar: material, enlaces y bloques de texto se copian (mismo archivo de Storage), los **exámenes llegan ocultos con 0 %** y las **tareas con 0 %** para no pasarse del 100 % del módulo nuevo. Riesgo conocido: el archivo de Storage se comparte entre la copia y el original; borrar el original borra el archivo de la copia.
- ✅ **Plantillas de examen** (`exam_templates`): cada examen que se crea (borrador o publicado) se guarda solo como plantilla del profesor (si ya hay una con el mismo nombre, se actualiza); en `crear-examen/nuevo`, "Usar examen ya creado" trae sus datos y preguntas al formulario.
- ✅ **`/modulos`:** "Tipo de programa" (PTMA/PFTA) y luego "Programa" (los cortes de ese tipo). Los módulos siguen siendo del tipo, no del corte (la base no tiene módulos por corte); elegir el corte hoy no cambia dónde se crea.
- ✅ **Fotos por enlace:** un link de imagen directa o de Google Fotos se muestra dentro de la app (`/api/enlace-imagen` lee el `og:image` de la página compartida; solo con sesión y solo dominios de Google Fotos). No verificado con un álbum real de Google Fotos.
- ✅ **Descripción opcional** al subir material (se ve bajo el título).
- Sin cambio a propósito: eliminar una unidad deja en Notas la evaluación ya calificada (§8.10).

### 8.27 El estudiante ve los módulos que ya cursó + el actual (14-nov-2026)

Bug visto con captura: un estudiante de PTMA-2026-II, con el módulo actual en Inglés Técnico (#14), veía todo el material de la unidad como "Todavía no disponible". Dos causas:
1. `mis_modulos_cursados()` (migración 209) usaba solo el calendario cuando la cohorte lo tenía; el calendario de PTMA-II llega hasta el #12 aunque `current_module_id` = #14. Ahora se suman las dos reglas: módulos cuyo calendario ya empezó **y** todos los del programa hasta el módulo actual (inclusive). Los posteriores siguen ocultos.
2. El material de la unidad estaba subido con la cohorte PTMA-III, y las unidades son del módulo (compartidas entre cohortes). Migración 208: el material enlazado a una unidad se ve aunque lo haya subido otra cohorte del mismo módulo; además `units`/`unit_items`/`assignments`/`exams` para el estudiante ahora usan `mis_modulos_cursados()` en vez de `my_module_id()` (un solo módulo).
- ✅ `/unidades` del estudiante: selector de módulos (cursados + actual, marcado "(actual)"); al elegir uno salen sus unidades. Verificado en la base como estudiante de PTMA-II: 14 módulos, 8 ítems de la unidad 1, material visible. No verificado en pantalla.
- Pendiente de fondo: `units` sigue sin `cohort_id` (§8.23). Los exámenes siguen atados a la cohorte (un estudiante no ve el examen de otra cohorte).

### 8.28 Cambios del coordinador por audio (15-nov-2026)

- ✅ **Remedial en certificación** (revierte lo de §8.18 "certificación = 1 intento fijo"): en `crear-examen/nuevo` y `[examId]`, una certificación ahora también pide "Intentos (el 2.º es el remedial)" y "Espera entre intentos"; el 2.º intento queda con el tope de nota de `aula.intento_cap_2` (80). Mensajes (migración 210): sin remedial "Ya has presentado este examen."; con remedial usado "Ya usaste tu intento y tu remedial en esta certificación."
- ✅ **Corrección automática:** ya existía -- opción múltiple y verdadero/falso se califican solas al entregar (`submit-attempt`), el intento pasa a `calificado` y la nota entra sola a Notas (H.33). No se cambió.
- ✅ **Aviso al profesor cuando hay respuestas abiertas** (migración 210, trigger `fn_notify_examen_por_corregir`, tipo nuevo `examen_por_corregir`): al entregarse un examen que queda `entregado` (con redacción pendiente), el creador del examen recibe una notificación que abre `/calificar/<examId>/<attemptId>` (`Campanita.tsx`). Probado con rollback en staging (1 notificación).
- ✅ **Nota base al entregar (mismo día, aclaración del coordinador):** antes el estudiante, al entregar, volvía a `/unidades` sin ver nada aunque el servidor ya había calificado lo objetivo. Ahora `examenes/[examId]` muestra una pantalla de resultado con los puntos obtenidos / total (lo devuelve `submit-attempt`, nada se calcula en el navegador) y, si hay redacciones, el aviso "los N puntos de redacción los evalúa tu profesor". No se aplica aún el tope del 2.º intento en esa pantalla (muestra puntos brutos).
- ✅ **Bug: pestañas de otras unidades de otros módulos** dentro de una unidad del estudiante (`unidades/[unitId]`): la fila de pestañas ahora filtra por el `module_id` de la unidad abierta (antes traía todas las que RLS dejaba ver, ahora que ve varios módulos).
- ✅ **Salir de un examen:** ya no vuelve en silencio a la unidad; muestra "Saliste del examen", "Has sacado cero" y el botón "Apelar nota" (lleva a `/examenes`, donde ya existía la solicitud de rehabilitación al profesor).
- 🟡 El coordinador dijo que probó más cosas que no recordaba; quedan por llegar.

### 8.29 Ronda del 17-nov-2026 (versión 1.49) — roles, notificaciones, estilo y pendientes

- ✅ **Roles (menú y panel):** Dirección Académica ve lo académico (Unidades, Material, Notas, Exámenes, Profesores, Programas, Módulos, Cobertura, Feedback) **más Estudiantes y Asistencia** (consulta/filtrado); **no inscribe** (Inscribir es de Administración). Administración conserva Estudiantes, Inscribir, Asistencia, QR, Finanzas y Personal (ahora también en su panel). QR sale de la barra del teléfono (sigue en el menú ☰). Barra del teléfono de Dirección: Panel, Asistencia, Unidades, Notas, Perfil. Todo en `lib/nav-direccion.ts` y `app/(admin)/panel/page.tsx`.
- ✅ **Notificaciones (migración 213, solo staging):** nuevas por campanita y push (`channel='push'`): `tarea_entregada` (estudiante entrega → profesor de la tarea), `material_por_aprobar` (profesor sube material → Dirección y Administración), `unidad_desbloqueada` (aprueba la certificación → ese estudiante), `unidad_abierta` (llega la fecha de apertura, cron cada 10 min) y `recordatorio_entrega` (examen/tarea en las próximas 24 h a quien no ha entregado, cron cada hora). Con las 14 que ya existían quedan cubiertos estudiante, profesor, Dirección y Administración. La campanita sabe a dónde llevar cada una.
- 🟡 **Push en staging:** la función `send-push` y su cron (cada 5 min) existen, pero hay 0 suscripciones de dispositivos y 420 avisos push sin enviar: nadie activó las notificaciones en un teléfono de prueba, y no se verificó que las claves VAPID estén puestas. Para probarlo: entrar desde un teléfono, activar notificaciones en el perfil y generar un aviso.
- ✅ **Estilo:** fondo con resplandores azules y grano fino en toda la app, tarjeta destacada granulada (`.zr-hero`), campanita que se sacude y el contador que late al llegar un aviso nuevo (revisa cada 30 s), hover con elevación en tarjetas y con ícono que crece en botones (solo donde hay mouse; se apaga con "reducir movimiento").
- ✅ **Versión visible:** `lib/version.ts` (`APP_VERSION`), mostrada en la barra lateral y en la cinta "Entorno de prueba". Regla de subirla en cada cambio en §12.4.

### 8.31 Dudas de Dirección, Feedback más limpio y Monitoreo (18-nov-2026, v1.55)

- ✅ **Dirección Académica ve las Dudas:** la pantalla `/dudas-docente` y la RLS ya se lo permitían; faltaba el acceso. Agregada al menú (grupo Académico), al panel y a `RUTAS_PROFESOR` del proxy.
- ✅ **Feedback de módulo** (`/feedback-modulos`): tarjeta destacada, editor de preguntas plegado, comentarios en burbujas (3 visibles + "Ver todos") con contador.
- ✅ **Monitoreo de la app** (`/monitoreo`, solo super_admin; migración 214, `fn_metricas_app`): semáforo contra meta + tendencia de 8 semanas. Grupos: uso de la app, Aula Virtual, indicadores del modelo (§7.3: 1-4 y 8 con datos; 5-7 "sin datos" hasta construir evaluación práctica y retención) y salud técnica. Las metas de cada tarjeta son provisionales: ajustarlas con la dirección.

### 8.32 Salones, calendario con vistas y marca de agua (18-nov-2026, v1.57)

Cierra los huecos que quedaban de los Sprints 1, 2 y 3 (ver §10).

- ✅ **Salones (N.9, migración 216, solo staging):** tablas `rooms` (salones por sede, los crea el super_admin) y `cohort_room_days` (salón de cada cohorte cada sábado, lo elige Dirección Académica/super_admin). Pantalla `/salones`. Si un sábado no tiene salón propio, se repite el último asignado; así no hay que cargarlo semana por semana y sí se puede cambiar un sábado puntual. Lo ven el estudiante y el profesor en el calendario. Los horarios ya existían (`cohorts.schedule`/`days`, calendario de módulos).
- ✅ **Calendario con vistas (V.1-V.5):** `/calendario` ahora tiene "Mes" (cuadrícula normal con puntos por tipo y detalle del día) y "Lista" (agenda). Muestra las clases de los próximos 8 sábados con su salón. Fuente común en `lib/agenda.ts`.
- ✅ **Calendario flotante:** botón junto a la campanita (`components/ui/CalendarioFlotante.tsx`, montado en `Marco`) para estudiante y profesor; ventana con lo próximo y un punto si hay algo en 48 h.
- ✅ **Marca de agua (F.19), versión del coordinador:** solo el logo de la academia (no cédula ni nombre) sobre todo lo que se ve en el visor (video, PDF, imagen, Word, presentación convertida); video y audio sin botón de descarga, sin menú de clic derecho ni imagen en imagen. No impide grabar la pantalla.
- 🟡 **PowerPoint → PDF (F.5):** `/api/convertir-pptx` convierte con CloudConvert y guarda `<ruta>.pdf` junto al original (se convierte una sola vez). **Necesita la variable `CLOUDCONVERT_API_KEY` en Vercel (plan gratis, ~25 conversiones al día)**; sin ella, o si falla, el visor sigue abriendo la presentación en pestaña aparte como antes. Sin verificar con un archivo real.
- ✅ **Calendario con hora, profesor y salón (v1.58, migr. 217 `fn_agenda_clases`):** cada clase muestra la hora de la cohorte, el módulo del día (calendario de módulos), el profesor asignado en Cobertura y el salón. **Calendario completo del profesor** en `/calendario-docente` (menú "Calendario"): sus clases y, de sus módulos, cuándo se abre cada unidad (tener el material cargado), exámenes y fechas límite de tareas (calificar). Misma vista que la del estudiante (`components/ui/VistaCalendario.tsx`).
- ✅ **v1.59 (18-nov-2026):** el calendario es una cuadrícula de mes grande como Google Calendar (etiquetas por día en pantalla ancha, puntos en el teléfono); al tocar un día se abre una pantalla con todo el detalle (hora, módulo, profesor, salón) y abajo "Agregar a tu calendario". El botón del calendario junto a la campanita ahora abre esa página (ya no es ventana). **Salud de la app** (`/monitoreo`) ahora la ve también Dirección Académica (migr. 218). **Electude oculto** del Inicio con `ELECTUDE_HABILITADO = false` en `lib/flags.ts` (la pantalla queda intacta). No se construye el correo de los lunes (N.3): se descartó por fastidioso.
- ✅ **v1.60 — Resumen semanal por notificación (reemplaza el correo del lunes, N.3; migr. 219):** cada lunes 7:00 a.m. (Caracas) Dirección Académica y super_admin reciben una notificación "Resumen de la semana: X de Y metas en verde" con estudiantes que entraron, dudas sin responder, tiempo de respuesta, tareas a tiempo, dominio al primer intento, asistencias y deserción. El super_admin además recibe la salud del sistema: errores de la semana y el más repetido, avisos sin enviar, personas con avisos activados y espacio usado. Al tocarla abre `/monitoreo`. Los errores salen de `app_errors` (tabla nueva, solo la lee el super_admin), que llena `components/ui/ReportarErrores.tsx` (errores no controlados del navegador, máx. 5 por sesión, sin datos personales). Con esto el **Sprint 4 se cierra**; los indicadores 5-7 y el 1 exacto llegan con los Sprints 5 y 6.
- ✅ **v1.61/1.62 — Unidades descargables (18-nov-2026):** botón "Descargar unidad" dentro de cada unidad (`components/ui/BotonDescargarUnidad.tsx`, `lib/offline-unidades.ts`) guarda PDF, imágenes, Word y textos en la app (IndexedDB, hasta 40 MB por archivo y 150 MB en total) y se leen en `/descargas` ("Sin conexión" en Unidades) con el mismo visor y la marca de agua. Video, audio, presentaciones, exámenes y tareas siguen necesitando internet; leer sin conexión no cuenta como "material visto". En v1.61 también se cambió el QR (rotación cada 30 s, carnet y escaneo sin conexión), pero **en v1.62 se revirtió a pedido del coordinador**: el QR del carnet y el escáner quedaron como estaban antes. **No probado sin conexión real en un teléfono.**
- Pendiente: probar todo en pantalla con sesión (no se verificó visualmente); el calendario del profesor completo (hoy solo la ventana flotante).

### 8.33 Revisión masiva del 19-nov-2026 (v1.63, staging)

- ✅ **Dirección Académica no podía escanear asistencia ni refrigerio** (`validate-scan`, `claim-snack` solo aceptaban profesor/admin/super_admin; mismo patrón de §8.6quater). Corregido y desplegado.
- ✅ **Margen superior con muesca en toda la app:** quedaban 54 pantallas con `pt-14` fijo (solo se habían corregido las de §8.6). Todas pasan a `pt-[calc(3.5rem+env(safe-area-inset-top))]`.
- ✅ **Escala (migración 220 y 221):** índice de la campanita (`notifications(profile_id, created_at)`); las 69 políticas RLS que evaluaban `auth.uid()` fila por fila ahora lo calculan una vez por consulta (no cambia quién ve qué, verificado con un estudiante); índices para las 72 llaves foráneas que no tenían. La campanita ya no consulta con la pestaña oculta y usa la sesión local en vez de llamar al servidor de autenticación cada 30 s.
- Sin errores registrados en `app_errors`; advisors de seguridad sin hallazgos nuevos.
- ✅ **v1.64, recorrido con clics por rol** (app corriendo en local contra `zr-staging`; estudiante, profesor, Dirección Académica, admin y ZR Coffee, a 360 px): sin desbordes horizontales ni errores de pantalla. Corregido y mejorado:
  - **Bug:** "Mi módulo" decía "Semana 13 de 4 · 100 %": usaba la semana del programa (`class_sessions.week_number`) en vez de la posición de la clase dentro del módulo.
  - **Profesor, "Hoy":** nueva sección "Lo que te espera" (exámenes por corregir, tareas sin calificar, dudas abiertas), cada una lleva directo a resolverla.
  - **Dirección/admin, Panel:** "Lo que te espera" (material por aprobar; estudiantes por validar para admin). Encabezado según el rol ("Panel académico" para Dirección) y rótulo "Gestión académica"/"Salud del sistema" en las pantallas compartidas que decían "Administración"/"Super admin".
  - **Unidad del estudiante:** "Descargar unidad" pasa al final; lo primero es el contenido.
  - **Local:** `node_modules` estaba dañado (faltaban archivos de pdf-lib, pdfjs y el compilador de Next); se reinstaló con `npm ci`. No afectaba a staging.
- 🟡 Sin probar: cámara (escaneo QR) y descargas reales; el navegador de pruebas no tiene cámara.
- ✅ **v1.65, flujo real de un módulo completo** (19-nov-2026, staging, con cuentas QA y la app compilada como en producción): el profesor creó la unidad "QA Flujo completo 19-nov" (Instrumentación automotriz, PTMA-2026-II) con texto, PDF obligatorio, certificación (opción múltiple + redacción, 10 %) y tarea (10 %); el estudiante presentó el examen y entregó la tarea; el profesor calificó la redacción; Dirección aprobó el PDF y calificó la tarea; las dos notas llegaron solas a Notas (18 y 17.5). Variaciones probadas: volver atrás en el examen conserva respuestas, reabrir el examen respeta la espera de 24 h, puntaje fuera de rango rechazado con mensaje claro. Bugs corregidos:
  - **Abrir un examen gastaba un intento:** el intento y el reloj arrancaban con solo abrir la pantalla. Ahora hay pantalla previa (tiempo, puntos, intentos) y el intento nace al tocar "Empezar"; si hay uno en curso, se retoma.
  - **El profesor veía "0 entregas" en tareas de módulos ya cursados** (migración 222): `v_assignment_status` solo listaba cohortes cuyo módulo actual era el de la tarea; ahora incluye las que ya pasaron por ese módulo y a cualquiera que haya entregado.
  - **Certificación ya aprobada se mostraba bloqueada** si el material obligatorio se aprobó después del examen; ahora sale "Completado".
  - **Crear examen se quedaba en "Guardar borrador"** después de completar los puntos; ahora vuelve solo a "Publicar de una vez" (salvo que el profesor elija borrador a propósito).
  - Unidad nueva: entra directo a la unidad en modo edición. "Lo que te espera" del profesor lleva al pendiente más reciente. Textos: "de la pregunta de redacción" (no "de las 1 pregunta"); material sin publicar dice "En preparación" en vez de "Avisa a tu profesor". En "Mis notas", una evaluación sin nota sale en gris, no en rojo.
  - **Rendimiento:** grano de fondo sin `mix-blend-mode` (recomponía la pantalla en cada scroll), desenfoque del vidrio a 12 px en teléfono, bienvenida con el logo una sola vez por apertura (antes 2,6 s en cada recarga), jsPDF y la tabla de Excel se cargan solo al descargar en `/estudiantes`.
  - `tsconfig.json` excluye la carpeta suelta `ZR QR/` (rompía la compilación local).
- ✅ **v1.69 — cierre de notas para todo (decisión del coordinador, 19-nov-2026: "cierra todo"):** pasada la semana de corrección del módulo, el profesor tampoco califica redacciones de examen. `grade-answer` ahora revisa `profesor_puede_editar_notas` (la misma regla de `fn_bloquear_notas_enviadas`, migr. 167) y responde `NOTAS_CERRADAS`; Dirección Académica y super_admin siguen pudiendo. Las pantallas de calificar muestran el motivo real del servidor en vez de "revisa tu conexión". Verificado: el profesor de prueba recibe el aviso y la nota no cambia.
- ✅ **v1.70 — Inglés Técnico virtual en paralelo a Fluidos (19-nov-2026, staging):**
  - **Migración 223:** `cohort_module_calendar.modalidad` ('presencial'/'virtual'). Un tramo virtual abre el módulo al estudiante (`mis_modulos_cursados`), le da estado "en curso" y ventana de notas al profesor, pero **no** cambia el módulo actual del corte, ni reasigna las sesiones del sábado (`modulo_por_calendario`), ni sale en la agenda de clases (`fn_agenda_clases`), ni cuenta sábados para la puntualidad (`fn_recalc_puntualidad`). Configuración → Calendario de módulos: casilla "Virtual, en paralelo" y botón "Hacer virtual/presencial" (hoy solo super_admin abre esa pantalla).
  - **Escenario armado en staging:** PTMA-2026-II con Inglés Técnico virtual del 17-nov al 12-dic, junto a Fluidos presencial; el profesor QA queda con 3 módulos (Instrumentación, Gestión e Inglés). Verificado con los permisos reales: el corte sigue en Fluidos y sus sesiones del sábado no cambian; el estudiante ve las unidades de Inglés; el profesor lo dicta y puede poner notas.
  - **Estudiante:** en Unidades, dos tarjetas "Presencial · Fluidos" y "Virtual · Inglés Técnico" para cambiar de uno a otro; en Inicio, "También cursas · virtual" que abre directo Inglés (`/unidades?modulo=`).
  - **Profesor:** en el selector de módulos lo que está en curso va primero, con la etiqueta "En curso".
  - **"Usar en otro corte"** (antes "Duplicar para otro programa", que en realidad copiaba en el mismo corte y perdía tipo, intentos, % y la unidad): copia el examen completo para el corte elegido, publicado si el original lo estaba, y lo engancha en la misma unidad. Probado con la certificación real de la Unidad 1 de Inglés (era de PTMA-III) para PTMA-II. Al estudiante ya no se le muestra como "Todavía no disponible" un examen de otro corte.
  - **Migración 224:** la columna en Notas de un examen hereda el corte del examen (antes salía en Notas de todos los cortes del módulo), y el tope de 100 % se cuenta por corte (antes dos cortes en el mismo módulo se repartían el 100 %). Backfill de las columnas existentes.
- 📄 **Estudio para unificar pantallas** (propuesta, nada construido): `docs/reportes/estudio_unificar_pantallas_2026-11-19.md`. Recomienda primero "Mi módulo" con pestañas para el profesor y Material dentro de Unidades; "Cortes" con ficha única para Dirección después. **Pendiente de que el coordinador elija.**
- ✅ **v1.71 — unificación de pantallas, propuestas A a E (19-nov-2026, staging; el coordinador pidió "Todo, A a E"):** (A) Profesor: "Mi módulo" con pestañas Unidades · Notas · Dudas · Feedback, el módulo se elige una vez; barra de 5 (Hoy, Mi módulo, Calendario, Exámenes, Perfil). (B) Dirección: "Ficha del corte" (`/cohortes/[id]`, se abre tocando el nombre del corte) con el calendario de módulos editable por Dirección (migr. 226, incluye marcar un módulo virtual) y accesos a profesores, salones, estudiantes, notas y asistencia. (C) Estudiante: pestañas Este módulo · Malla · Mi progreso, lista "Lo próximo" en Inicio con exámenes y tareas de todos sus módulos (migr. 225: el calendario del estudiante incluye los módulos que cursa en paralelo). (D) Material: botón "Ver" dentro de la app antes de aprobar. (E) Barras de 5 en estudiante y profesor (`tambienEn` en `ItemBarra` mantiene activa la pestaña en las pantallas relacionadas). Tutorial: pasos nuevos `estudiante-lo-proximo`, `profesor-mi-modulo` y `admin-ficha-corte`, y textos de navegación actualizados. Estudio en `docs/reportes/estudio_unificar_pantallas_2026-11-19.md` (construido).
- ✅ **v1.72 (20-nov-2026, staging):** Asistencia se filtra también por módulo (chips sobre las sesiones del corte). En Programas (`/cohortes`) se quitó el selector "Profesor": era `cohorts.teacher_id`, un dato heredado (solo respaldo cuando un corte no tiene asignaciones, migr. 156) que confundía; el profesor real se asigna por módulo, ahora dentro de la ficha del corte (`components/CoberturaCorte.tsx`, sección "Profesor de cada módulo"; `/cobertura-modulos` sigue existiendo). Personal: Dirección Académica ve solo profesores, Administración ve admin/ventas/ZR Coffee, super_admin ve todo con filtro por rol. Vista de recorrido del estudiante: "También cursas · virtual", "Lo próximo" y los chips de Unidades se acotan al corte elegido (antes mezclaban todos los cortes).
- ✅ **v1.73 (20-nov-2026):** la ficha del corte en computadora usa dos columnas (calendario de módulos | profesor de cada módulo, con las fechas y si es virtual) y ancho máximo mayor; accesos en 4 columnas. "Cobertura" sale del menú y del panel de Dirección (queda por enlace y dentro de la ficha).
- ✅ **v1.74 (20-nov-2026):** la ficha del corte trae arriba los accesos (Estudiantes, Notas, Asistencia) y un **calendario de mes con el salón de cada clase** (`components/SalonesCorte.tsx`): se toca un día y se cambia su salón (hereda el anterior si no tiene propio). Falta: marcar un día sin clase o moverlo, y avisar a estudiantes y profesor.
- ✅ **v1.75 (20-nov-2026):** el selector de módulo del profesor ahora es una tarjeta (corte y módulo en grande, botón "Cambiar" redondeado) y las pestañas Unidades/Notas/Dudas/Feedback son una píldora centrada y redondeada.
- ✅ **v1.76 (20-nov-2026):** en la ficha del corte, el super admin tiene "Datos del corte" (`components/DatosCorte.tsx`): nombre, sede, turno, ubicación, días, horario, fecha de inicio y estado (activa/suspendida/finalizada). Solo super_admin; cambiar la sede cambia los salones elegibles y no toca el carnet de los inscritos.
- ✅ **v1.78 — rendimiento con poco internet (20-nov-2026):** se quitó `zod` (285 KB en login, Personal, Recuperar; `lib/validators.ts` ahora son funciones pequeñas con la misma forma `safeParse`); el lector de QR (`@zxing/browser`, ~480 KB) se carga solo al abrir la cámara en asistencia, refrigerio y escanear; `qrcode` bajo demanda en QR de admin y cantina (en el carnet NO, para que funcione sin conexión). Peso de JavaScript propio de la pantalla: login 608→~110 KB, asistencia 846→~370 KB. Sensación de app: sin resaltado al tocar, sin menú de mantener presionado en botones, respuesta visual al tocar y barra de estado translúcida en iPhone.
- ✅ **v1.79 — prueba de escenarios con cuentas reales (20-nov-2026):** **hueco de permisos corregido (migración 227):** cualquier profesor podía renombrar/vaciar unidades, crear/borrar tareas y calificar entregas de módulos que NO dicta; ahora solo en `modulos_que_imparto()` (Dirección/super_admin/admin igual). La ficha del corte se salía del ancho en el teléfono (cuadrícula sin `grid-cols-1`/`min-w-0`); la vista de recorrido del estudiante mezclaba las unidades de todos sus módulos (ahora calcula los módulos con el corte elegido); las pestañas de Mi módulo caben a 375 px; la campanita sondea 1 fila cada 30 s y solo baja la lista si hay algo nuevo.
- ✅ **v1.80 (20-nov-2026):** **segundo hueco corregido (migración 228):** un estudiante podía abrir un intento en un examen de otro corte o en un borrador; ahora la política de INSERT de `exam_attempts` exige que el examen le sea visible. Programas avisa cuando un corte cursa un módulo sin profesor (hoy PTMA-2026-III). Textos del calendario de módulos más cortos.
- ✅ **v1.81 — Administración no cambia notas (decisión del coordinador, 20-nov-2026; migración 229):** admin pierde la escritura de notas manuales, evaluaciones y su %, nota del módulo, calificación de tareas, intentos y respuestas de examen, intentos extra y `enviar_notas`; sigue leyendo todo. Edge Functions `grade-answer`, `respond-rehabilitation` y `approve-rehabilitation` ya no aceptan admin (y aceptan Dirección). De paso, `enviar_notas` sumaba los % de todos los cortes del módulo: ahora solo los del corte.
- ✅ **v1.82 — evaluación por tres revisores (LMS/pedagogía, UX y visual), 20-nov-2026.** Informe: `docs/reportes/evaluacion_lms_ux_visual_2026-11-20.md`. Corregido: **compuerta por corte** (una certificación copiada a otro corte trababa la unidad siguiente para siempre, justo el caso de Inglés) y **compuerta con huecos de orden** (buscaba `orden-1`; con unidades 1, 2, 10, 11 la certificación no trababa nada) — migración 230/230b; aviso de examen por corregir también al profesor asignado en Cobertura (230); **apelaciones**: el profesor no tenía acceso a `/rehabilitaciones` (ni en el menú ni en el proxy) y la regla dejaba a cualquier profesor ver las de módulos ajenos — ahora salen en "Lo que te espera" de Hoy, la ruta está permitida y cada uno ve las de sus exámenes, Dirección incluida (migración 231); textos del tutorial que prometían el Material viejo dentro de Unidades o nombraban un menú que no existe; "Aula Virtual" → "Unidades"; mensajes de asistencia/refrigerio que culpaban a la red; cinta "Sin conexión"; contraste AA de textos rojo/ámbar/verde/azul y del foco; sin mezcla en el grano de la tarjeta destacada y desenfoque menor en barras (gama baja); botones de cerrar a 44 px; rótulos de la barra a 11 px; formularios de 3 columnas que se apretaban a 320 px.
- ✅ **v1.83 — decisiones del coordinador sobre la evaluación (20-nov-2026, "todas bien menos la 6"; migración 232):** (1) el constructor no deja guardar una certificación cuya nota mínima supere el tope del remedial; (2+9) botón **"Dar otra oportunidad"** en la lista de quienes presentaron un examen: suma un intento y deja presentar aunque el examen ya cerró; (3) al cambiar a un estudiante de corte, sus notas se **copian** a la evaluación equivalente del corte nuevo (mismo módulo y título) y la certificación aprobada le sigue valiendo para desbloquear; (4) en Mis notas, "Provisional hasta el cierre del módulo"; (5) el material que sube el **profesor asignado** al módulo entra aprobado y publicado (lo de otras personas sigue pasando por aprobación); (7) la sección de avance del estudiante se llama **"Mi avance"** ("Mi módulo" queda para el profesor); (8) la barra de Dirección se queda con Programas; (10) se retiraron `/reportes` y `/sesiones` (sin acceso desde ningún menú). La 6 (un solo nombre para corte/programa/cohorte) queda como estaba, por decisión del coordinador.
- ✅ **v1.84 — Calendario general, parte 1 (20-nov-2026; propuesta `docs/reportes/propuesta_calendario_general_2026-11-20.md`; migración 233):** horario estructurado por corte (`cohorts.class_weekdays`/`class_start`/`class_end`, convertido una vez desde el texto libre y editable en "Datos del corte"); tabla `cohort_class_exceptions` (sin clase o movida a otra fecha/hora/salón) que la parte 2 usará para mover; `fn_calendario_general(desde, hasta)` arma las clases presenciales de los cortes activos (tramos del calendario de módulos × días de clase − excepciones), con módulo, profesor(es) y salón, filtrando por las sedes asignadas en `admin_sedes` (super admin: todas; sin asignación: todas). Pantalla `/calendario-general` (Dirección y super admin en el grupo Dirección académica; Administración en Clase de hoy, solo para ver): semana por horas en computadora, lista por día en el teléfono, filtro por sede y corte, choques de salón o profesor en rojo, detalle de cada clase con enlace a la ficha del corte. Pendiente parte 2: mover (correr la cadena una semana / reponer en la misma semana) con resumen previo y avisos; parte 3: arrastrar en computadora. Sin probar en pantalla (la sesión del navegador de pruebas se cerró).
- ✅ **v1.85 — Calendario general, parte 2: mover clases (20-nov-2026; migraciones 234, 234b y 235):** en `/calendario-general`, al tocar una clase futura Dirección/super admin tiene "Mover esta clase" (`components/MoverClase.tsx`): nueva fecha, hora y salón (rellenos con los de siempre, editables), motivo, o "No hay clase este día". Primero "Ver qué va a cambiar" (`fn_mover_clase` con `p_simular`: aplica el cambio, lee el resultado y lo deshace) y luego "Confirmar y avisar". Reglas: a otra semana posterior se corre la cadena (los tramos presenciales desde esa fecha; el tramo que la contiene se parte en dos para dejar el hueco); en la misma semana o hacia atrás, solo esa clase (excepción); el módulo virtual no se toca; no se mueven clases pasadas. Avisa por push (`clase_movida`) a los estudiantes del corte y a los profesores del módulo. Administración solo ve. **234b:** `fn_agenda_clases` (calendario del estudiante y del profesor) usa la misma regla (antes ponía todos los sábados y no veía las clases movidas). **235:** `fn_clase_del_dia(corte, fecha)`; la generación de sesiones de asistencia corre todos los días y solo crea sesión si ese día hay clase (sábado cancelado no, reposición en domingo sí), y la pantalla Asistencia usa esa misma respuesta. Verificado con datos revertidos: correr 21→28-nov (43 clases, el corte termina 1 semana después, 6 avisos), reposición 5→6-dic a las 10, Administración bloqueada, clases pasadas bloqueadas, y el calendario del estudiante y del profesor coinciden. Pendiente parte 3: arrastrar en computadora. **v1.86: probado en pantalla** (Dirección, 1440 y 375 px): semana por horas, detalle, "Ver qué va a cambiar" con el resumen real; texto de los bloques alineado arriba.
- ✅ **v1.87 — Calendario general, parte 3: arrastrar en computadora (20-nov-2026):** en la semana por horas, Dirección/super admin arrastran una clase futura a otro día u hora (se ajusta a la media hora y conserva la duración); al soltar se abre "Mover esta clase" con fecha y hora ya puestas y el resumen calculado solo; igual hay que tocar "Confirmar y avisar". En el teléfono se sigue moviendo desde el detalle. Probado en pantalla (1440 px) sin confirmar.
- ✅ **v1.88 — vista Planificación (20-nov-2026):** en `/calendario-general`, pestaña "Planificación" (`components/PlanificacionCortes.tsx`) igual a la hoja de Excel de Dirección: una fila por corte (sede · turno), una columna por semana (fecha del sábado) y una barra por módulo con su profesor (calendario de módulos + cobertura); por mes, trimestre, semestre o año; el módulo virtual va en segunda línea con ◇; tocar el corte abre su ficha. Solo lectura. **v1.89–1.90 — cursos cortos.** La primera versión (v1.89, migración 236, tabla aparte `short_courses`) se reemplazó el mismo día a pedido del coordinador ("comportamiento similar al de los programas, como si fuera un solo módulo"): **migración 237** borra `short_courses`, agrega `programs.tipo` ('programa'/'curso'), quita la unicidad de `programs.sede_id` (un curso se dicta en una sede que ya tiene programa) y crea `crear_curso()` (Dirección/super admin: crea el programa tipo curso con su único módulo). En Programas (`/cohortes`), "+ Curso corto" (`components/NuevoCurso.tsx`: nombre, siglas del carnet, sede, semanas); después se abre el corte con "+ Nueva" (el módulo inicial se elige solo), y todo lo demás es lo de siempre: ficha, calendario de módulos, profesor, inscripción, Unidades, notas, asistencia. Planificación lo marca "Curso corto". `/modulos` ya no ofrece agregar módulos a un curso. **238:** `crear_sede_con_programa` copia módulos solo de un programa largo. **239:** trigger que completa el horario estructurado (`class_weekdays`/`class_start`/`class_end`) desde el texto de días/horario al crear o editar un corte — antes los cortes nuevos salían sin hora en el calendario general. Probado de punta a punta en staging (datos de prueba borrados). **v1.91:** "Datos del corte" (nombre, sede, turno, días, horario, fecha y estado) lo edita también Dirección Académica, no solo super admin (decisión del coordinador; la RLS ya lo permitía). **v1.93 (20-nov-2026, pedido del coordinador: ver la vista "también en semanas, trimestre, mes, semestre, año" y "que ambos se pueda mover" y "que también se pueda hacer en el teléfono que no se puede"):** se unificaron las dos pestañas (Semana/Planificación) en un solo selector de 5 rangos (Semana · Mes · Trimestre · Semestre · Año) con una sola barra de navegación (‹ título › + Hoy) que mueve cualquiera de las 5 (antes solo movía Semana y Planificación por separado, cada una con su propio control). Nueva vista **Mes**: cuadrícula tipo calendario (lunes a domingo) con las clases de `fn_calendario_general`; en computadora cada día muestra el nombre de los cortes (hasta 2 + "+N más"), en el teléfono solo puntos de color (no caben los nombres); tocar un día con clases abre una lista (mismo patrón que la lista por día de Semana en el teléfono) y de ahí se abre el detalle de la clase con "Mover esta clase", igual que en Semana. `PlanificacionCortes.tsx` perdió sus propios botones de rango/mes — ahora recibe `meses`/`inicio` como props controladas por esta pantalla, para compartir el mismo ‹ › con las demás vistas. Probado en 1440px y en 375px (teléfono): las 5 vistas caben sin desborde horizontal (antes Planificación no se había probado en el teléfono, ver pendiente en la sesión del mismo día).
- 🟡 Para arrancar Inglés virtual en producción: marcar el tramo virtual en el calendario (hoy solo super_admin), asignar el profesor en Cobertura y usar "Usar en otro corte" en cada examen que se haya creado en otro corte.
- 🟡 En `/material`, Dirección solo puede **descargar** el material pendiente antes de aprobarlo; falta un "Ver" dentro de la app.
- Datos de prueba que quedan en staging: unidad "QA Flujo completo 19-nov" con su examen, tarea, entrega y duda del estudiante V-90000001.
- 🟡 Pendiente técnico: `npm run lint` marca 35 avisos del compilador de React (`set-state-in-effect`), sin fallas visibles; y la carpeta suelta `ZR QR/` (sin seguimiento en git) rompe `tsc` local.

### 8.29bis Unidades por corte + 2 fallas de producción (21-nov-2026, v1.96, solo staging)

- ✅ **Cada corte ve solo sus unidades** (decisión del coordinador: "son entornos diferentes"). Migración 241: `units.cohort_id` (vacío = general, la ven todos los cortes del módulo; así quedan las unidades de antes). El estudiante solo ve unidades de su corte o generales, y lo que cuelga de ellas (elementos, tareas, dudas frecuentes, material enlazado). La compuerta por orden busca la unidad anterior del mismo corte; los avisos de unidad abierta, tarea nueva y unidad desbloqueada van solo al corte de la unidad; importar una plantilla la deja en el corte elegido. La vista `v_units_status` expone el corte (241b). Pantallas: `/unidades-docente` lista solo las del corte elegido y guarda el corte al crear; dentro de una unidad, las pestañas y lo que se crea (material, examen, bloque de texto) usan el corte de la unidad (`cohorteParaModulo` recibe el corte de la unidad); la vista de recorrido del estudiante se acota al corte elegido. El orden (`order_index`) sigue siendo único por módulo: se toma el máximo real del módulo, no solo del corte. Probado en staging como estudiante de cada corte (con transacción deshecha). **Sin probar en pantalla.**
- ✅ **Migración 240:** el aviso "Ya puedes pasar por tu refrigerio" (`fn_notify_hora_refrigerio`, 41 fallos en producción) y "Devolver notas" (`devolver_notas`) fallaban porque `'push'` dentro de un `select distinct` llega como texto y no como `notification_channel`. Corregido con el cast; probado en staging (2 avisos, notas devueltas). Hallado en el ensayo del paso a producción (`docs/reportes/ensayo_paso_a_produccion_2026-11-21.md`).
- El traslado del Material a Unidades del plan de paso a producción ahora crea una unidad por (módulo, corte): con los datos de hoy, 4 unidades y 10 enlaces.

### 8.29ter Pantalla de "actualización obligatoria" antes del tutorial (21-nov-2026, v1.99, solo staging)

Pedido del coordinador: los estudiantes tocaban "Omitir" en el tutorial o lo pasaban rapidísimo. Es una presentación: la app ya está actualizada, nada se descarga.
- ✅ **Pantalla que no se puede cerrar** (`components/ui/ActualizacionObligatoria.tsx`, montada en `app/(app)/layout.tsx`): "Llegó la nueva actualización de ZR App, es obligatoria" → **Actualizar** → animación de ~7 s (logo que sube entre partículas, anillo de progreso con porcentaje y mensajes) → la versión actual (`APP_VERSION`) grande con brillo → **Listo** → "Importante: mira este tutorial antes de seguir" → **Siguiente** → tutorial.
- ✅ **Tutorial obligatorio** (`Tour.tsx`, prop `obligatorio`): sin "Omitir" ni "Ahora no", y "Siguiente" se habilita a los 1,8 s de cada paso (`LECTURA_MINIMA_MS`). Si al estudiante no le falta ningún paso, se le muestra el tutorial completo (`useTour`, `completoSiNoHayNuevos`).
- **Quién y cuándo:** solo estudiantes reales (no vista de recorrido), validados, fuera del primer ingreso y solventes. Sale una vez por estudiante por cada valor de `ACTUALIZACION_OBLIGATORIA` en `lib/version.ts` (se guarda `actualizacion:<clave>` en `profiles.tour_pasos_vistos`, sin migración). Un estudiante nuevo (sin tutorial visto) no la ve: va directo a la bienvenida normal.
- **REGLA:** al pasar a producción una actualización que el estudiante deba notar, cambiar `ACTUALIZACION_OBLIGATORIA` (p. ej. `prod-2026-12`). En el primer paso a producción ya sale con `prod-2026-11`.
- Probado en local contra staging a 375 px con el estudiante de prueba: recorrido completo, sin "Omitir", "Siguiente" trabado ~2 s, la clave queda guardada y no vuelve a salir.
- De paso: la red de seguridad del tutorial (si la pantalla de un paso no carga, salta o termina) pasó de 3,5 s a 6 s. Con el servidor lento cortaba el tutorial a la mitad al entrar a una unidad.
- En staging, el estudiante de prueba V-90000001 quedó **sin** la clave, para que el coordinador vea la pantalla al entrar.

### 8.29quater PASO A PRODUCCIÓN (21-nov-2026, v2.00)

Todo lo de `develop` (Unidades/Aula Virtual, calendario general, cursos cortos, notas por corte, unidades por corte, etc.) **ya está en `zr-prod` y en `main`**. Informe: `docs/reportes/paso_a_produccion_2026-11-21.md`.
- **Respaldo** completo de producción antes de tocar nada (roles, esquema y datos), fuera de OneDrive: `C:\Users\mdavi\zr-respaldos\prod_2026-11-21_1153\` (no borrar).
- **Ensayo repetido** sobre ese respaldo con las 67 migraciones (incluidas 240, 241 y la nueva 242): sin errores, datos idénticos, y la app recorrida en la copia como estudiante de cada corte, profesor, Dirección y Administración (teléfono y PC), sin errores.
- **Migración 242** (nueva): la política de escritura de material del profesor en staging se había cambiado a mano; se dejó igual en las dos bases (el profesor que dicta el módulo puede editar cualquier material de su módulo y corte).
- **Producción**: 67 migraciones aplicadas en el orden del ensayo, traslado del material (4 unidades «Material del módulo», 10 enlaces, 0 sueltos), 5 Edge Functions redesplegadas con su misma configuración de `verify_jwt`. La estructura de producción quedó **idéntica** a la del ensayo (huella de tablas, columnas, políticas, restricciones, funciones, disparadores, índices, crons y unidades). Conteos y suma de notas iguales antes y después.
- **Migración 243** (después del paso, en las dos bases): `v_exam_best_score` volvió a respetar los permisos de quien consulta (la 207_remedial la había dejado con los permisos del dueño; un estudiante podía ver la mejor nota de otros por la API).
- `main` quedó con el mismo contenido que `develop` (commit de unión con los dos padres): los 16 commits propios de `main` ya estaban en `develop`, salvo los 2 que sacaban Unidades de producción, que dejan de aplicar.
- **Pendiente**: avisar a estudiantes y profesores; Dirección crea «Inglés técnico» si va; cambiar la clave de la base de producción (salió en fotos); `CLOUDCONVERT_API_KEY` en Vercel si se quiere PowerPoint dentro de la app.

### 8.30 COSAS POR HACER (anotado, no construido)

- ✅ **Modo sin conexión (offline) operativo (actualizado 8-dic-2026, v2.02):** ver §8.34. Unidades descargables en IndexedDB con Service Worker `zr-app-v3` (precacheo de `/descargas`, chunks `/_next/static/*` y `/pdf.worker.min.mjs`) y navegación sin expulsiones a `/login`. Sigue pendiente para una iteración futura la sincronización de progreso "material visto" acumulado offline.
- 🔴 **IA para corregir redacciones y proponer opciones/rúbricas:** se construyó y se retiró (17-nov-2026) porque la única IA disponible (NVIDIA, modelo pequeño) no es confiable para calificar y falta su clave en staging. Retomar solo con un modelo mejor y una clave probada; siempre como sugerencia que el profesor confirma.
- 🔴 **Activar notificaciones push (pendiente del colaborador técnico, 18-nov-2026):** en staging el perfil dice "Notificaciones no configuradas" porque faltan las claves VAPID. Pasos: (1) `npx web-push generate-vapid-keys`; (2) Vercel (rama `develop`): `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = clave pública; (3) Supabase staging, secretos de Edge Functions: `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` (las lee `send-push`); (4) redesplegar `develop` (la variable `NEXT_PUBLIC_` se incrusta al compilar). Probar activando notificaciones desde un teléfono y viendo en `/monitoreo` que "Personas con avisos activados" sube de 0 y "Avisos push sin enviar" baja. La clave privada nunca va al repo ni a una variable `NEXT_PUBLIC_`. Producción necesita su propio par de claves.
- 🔴 **Exámenes con cálculo/fórmulas (idea del 18-nov-2026, no construida):** módulos de matemática o técnicos necesitan preguntas que se califiquen solas pero lleven números. Opciones evaluadas (como Moodle/Canvas): (1) numérica con tolerancia y unidad, (2) calculada con variables por semilla de intento (cada estudiante números distintos; fórmula evaluada en servidor con intérprete seguro, nunca `eval`), (3) foto del procedimiento a la cola de redacciones con rúbrica y puntos parciales, (4) simbólica/álgebra (pesada, probablemente innecesaria), (5) KaTeX para ver fórmulas en el enunciado. Orden sugerido: 1 + 5, luego 2, luego 3. Definir antes: tipo de matemática de los módulos, si se presenta en teléfono (teclado) y si hay puntos parciales por procedimiento. Reglas: `correct_answer` nunca al navegador, nota en `submit-attempt`.
- 🔴 Revisar a ojo (con el panel del navegador visible o en un teléfono real) el estilo nuevo: grano, esquinas, tarjeta destacada y animaciones.
- 🔴 Más estados vacíos con ícono (solo "Mis notas" lo usa); la tarjeta "lo que sigue" para profesor y Dirección.

### 8.31 Pruebas del profesor Arjona (18-nov-2026) — 4 bugs reales (staging)

El profesor Arjona probó Unidades/exámenes (4 audios + capturas en el grupo). Se analizó todo y se corrigió:
- ✅ **"null value in column id of relation exam_questions"** al guardar un examen editado con preguntas nuevas (`crear-examen/[examId]`): el `upsert` mezclaba preguntas con `id` y sin `id` y PostgREST mandaba `id = null`. Ahora se separan: existentes -> `upsert`, nuevas -> `insert`.
- ✅ **La hora de apertura "cambiaba sola" 4 h** (11:35 -> 3:35 PM): al reabrir se mostraba la hora UTC (`slice(0,16)` del ISO) en el `datetime-local`; al guardar otra vez se corría otras 4 h. Nuevo `lib/fecha-local.ts` (`isoAInputLocal`), usado en `crear-examen/[examId]` (abre/cierra) y `unidades-docente/[unitId]` (open_at/close_at de la unidad).
- ✅ **Certificación trabada para siempre por material sin aprobar**: los obligatorios sin publicar/aprobar el estudiante no los ve pero se contaban como pendientes. Migración 215 (`fn_unit_required_complete` solo cuenta materiales `is_published` y con `visible_from` vencido) + el cliente (`unidades/[unitId]`) tampoco los cuenta. Aplicada a staging.
- ✅ **"AbortError: The operation was aborted"** con internet lento: nuevo `lib/errores.ts` (`mensajeError`) traduce errores de red a "Se cortó o está muy lenta la conexión... vuelve a tocar Guardar", aplicado a los guardados de `crear-examen/nuevo` y `[examId]`. No hay reintento automático.
- 🟡 **No confirmado:** que al abrir profesor y estudiante en dos navegadores se cierre uno -- no hay nada en el código que lo cause; dos pestañas/ventanas del mismo navegador comparten sesión (hay que preguntarle cómo lo abrió).
- ✅ **Editar un material ya subido** (pedido a raíz de lo de Arjona): botón "Editar" en cada material del modo edición de `unidades-docente/[unitId]` -- cambia título, descripción y, si es un enlace, la URL. No reemplaza el archivo (para eso, quitar y volver a subir). La RLS de `content_items` ya lo permitía al profesor que lo subió y a Dirección/super_admin.
- Respuesta a su duda: se crea el módulo (Inglés Técnico) y dentro sus unidades 1..8 con "Nueva unidad" en `/unidades-docente`.

### 8.32 Tutorial "Actualizaciones de la app" para Unidades (19-nov-2026, v1.66)

Pedido del coordinador: un tutorial completo y profesional, no el de siempre, para que el cambio de Material a Unidades no choque a los estudiantes. Solo staging.
- ✅ **Motor del tour mejorado** (`components/ui/Tour.tsx`, `lib/tour-pasos.ts`): (1) **portada "Actualizaciones de la app"** -- si la persona ya vio el tutorial viejo y hay un paso con `portada`, la primera tarjeta anuncia las novedades con una lista y un solo botón "Ver las novedades" que lleva directo a lo nuevo (sin recorrer lo viejo); (2) **barra de progreso con "Paso X de N" y la sección** ("Unidades", "Dentro de una unidad"…); (3) botón **Atrás**; (4) **`prefijo`**: un paso vale para cualquier ruta que empiece así (p. ej. `/unidades/<id>`); (5) **`clic`**: al tocar Siguiente el tour toca un elemento por la persona (abrir la primera unidad, entrar a "Editar unidad", abrir "Apariencia"); si no hay nada que tocar (sin unidades) salta a la siguiente pantalla; (6) red de seguridad: si la pantalla del paso no llega en 3,5 s, salta al siguiente paso que corresponda en vez de quedarse mudo.
- ✅ **Estudiante (20 pasos nuevos, ids `nov-est-*`)**: Unidades (qué es y dónde quedó el Material), Mis exámenes, Sin conexión, Calendario, cambiar de módulo, el recorrido de unidades (Vas aquí / Abierta / Cerrada / candado), y **dentro de una unidad** pestañas, portada, avance, tarjetas y etiquetas, cómo ver un material, exámenes y certificación (remedial, salir = cero + apelar, nota base al entregar), tareas, dudas, candados, descargar; luego Exámenes, Calendario, Notas que llegan solas y la campanita. Reemplazan a `estudiante-aula`/`estudiante-notas`.
- ✅ **Profesor (19 pasos nuevos, ids `nov-prof-*`)**: elegir módulo, nueva unidad y plantillas, lista (estados, corregir nombre, guardar plantilla, eliminar), entrar a una unidad, vista del estudiante, los "Ver", fechas, bloqueo por certificación, tarjetas (arrastrar, quitar, editar, obligatorio, aprobación), qué agregar (material, examen, tarea, texto), apariencia, guardar; y fuera: Exámenes, Notas automáticas, Dudas por unidad, avisos. Reemplazan a los `profesor-aula*`/`profesor-plantillas`/`profesor-notas`.
- ✅ Elementos marcados con `data-tour-target` en las pantallas de Unidades (estudiante y profesor); `Seccion` acepta `tourId`.
- ✅ **Ids nuevos a propósito:** en producción 17 de 18 estudiantes ya tienen `estudiante-aula`/`estudiante-material` como vistos, así que reusar esos ids no les mostraría nada. Con ids nuevos ven el anuncio completo.
- ✅ **Probado en pantalla (19-nov-2026, v1.67, staging, navegador integrado, 360 px):** estudiante (V-90000001) recorrió los 20 pasos de punta a punta (portada → Unidades → clic automático a la primera unidad → dentro de la unidad → Exámenes → Calendario → Notas → avisos). Profesor (V-90000002) recorrió los 21-23 pasos, incluido el clic automático a "Editar unidad". Bug encontrado y corregido: al profesor sin módulo elegido el tour saltaba "Entrar a una unidad" porque la lista no existía; ahora el primer paso toca solo el primer módulo (`td-elegir` en `ContextoDocente`). Pendiente menor: en pantallas altas la tarjeta puede tapar parte del elemento resaltado. **Dirección Académica (v1.68):** tiene su propio recorrido de Unidades (ids `nov-dir-*`, `PASOS_DIRECCION_UNIDADES` en `lib/tour-pasos.ts`), igual al del profesor pero con textos propios (aprueba el material, ve todos los módulos, notas automáticas) y sin los pasos de Notas/Avisos, que son de otro layout. Corre en `app/(profesor)/layout.tsx` (donde viven las pantallas de Unidades) y sale solo una vez, la primera vez que entra a Unidades como ella misma; en vista de recorrido ve el de profesor y super_admin nunca. El tour de admin/Dirección ganó un paso `admin-unidades-aviso` en el panel que lo anuncia. **Sin probar en pantalla** (no hay cuenta de Dirección con clave conocida).
- 🟡 Los textos dicen que "tu material de antes también está aquí": eso solo es cierto después del backfill del Material de producción (ver `docs/reportes/plan_paso_a_produccion_2026-11-19.md`).

### 8.34 Subida de PDF, zoom/ampliación de presentaciones, manejo interno de archivos y acceso offline (8-dic-2026, v2.02, `develop`)

Bloque implementado por el Agente 1 (Builder Principal) sobre 3 puntos reportados en pruebas (pendiente de auditoría QA/UI-UX y despliegue del Agente 2):

- ✅ **1. Subida de PDF sin errores y zoom/ampliación en presentaciones PDF (e imágenes/Word):**
  - **Auditoría de subida PDF:** `zr-staging` ya tenía el bucket `contenido` con 500 MB y `allowed_mime_types = null` más políticas RLS válidas, pero en cliente había fallos reales en móviles: (a) `app/(app)/unidades/[unitId]/tarea/[assignmentId]/page.tsx` rechazaba PDFs si `file.type !== 'application/pdf'` (en Android/iOS suele llegar vacío o `application/octet-stream`) y bloqueaba por tamaño antes de comprimir; (b) `lib/subida.ts` subía sin MIME cuando `file.type` llegaba vacío; (c) `app/(profesor)/contenido-docente/page.tsx` no validaba `content.max_size_mb` (`system_config`) ni aseguraba reset de estados en `finally`; (d) `lib/comprimir-pdf.ts` no liberaba `canvas.height` ni acotaba páginas máximas al rasterizar (`MAX_PAGINAS_RASTER = 120`). Todo corregido con `mimeDeArchivo()` y `esPdfArchivo()` en `lib/material.ts` y `leerMaxTamanoMB()` + soporte de reintentos por bucket en `lib/subida.ts`.
  - **Visor PDF progresivo y anti-OOM en iPhone (`components/ui/VisorPdf.tsx`, nuevo, integrado en `components/ui/VisorMaterial.tsx`):** se cambió el worker de `pdfjs-dist` de CDN externo (`cdnjs.cloudflare.com`) al worker local `/pdf.worker.min.mjs` (carga instantánea y 100 % offline), con **virtualización real de memoria de `<canvas>`** (`IntersectionObserver` activo que libera `canvas.width = 0; canvas.height = 0` y llama `pagina.cleanup()` al salir del viewport conservando `aspectRatio` para evitar saltos de scroll), `loadingTask.destroy()` al desmontar, tope de píxeles adaptado a móvil iOS (`4_500_000` px / `dpr ≤ 2` en `< 768 px`, `10_000_000` en PC) y `disableAutoFetch: true` en URLs remotas para streaming por rangos. Corrige el crash real de iOS WebKit (*"Ocurrió un problema varias veces"*) reportado al abrir `Manual OEM` (`OEM Rover.pdf`, 14.3 MB en `zr-prod`). Re-render nítido con debounce al acercar.
  - **Controles de zoom y vista ampliada uniformes (PDF, Imágenes y Word):** nueva `BarraZoomVisor` (estilo Liquid Glass, botones `−`, porcentaje con reset al 100 %, `+` hasta 300 %, indicador de página en PDF y botón **"Ampliar"** a modal fullscreen interno `z-[85]` con safe-area y marca de agua), más doble toque (`100 % ↔ 200 %`) y pellizco de 2 dedos contenido dentro del visor (`useGestosZoom`) sin reactivar el zoom accidental de toda la app. El avance de lectura sigue midiéndose también en vista ampliada.
- ✅ **2. Optimización de carga y apertura interna controlada de archivos:**
  - Nuevo `lib/material-cache.ts`: caché en memoria de URLs firmadas (vigencia segura con margen de 2 min y dedupe de peticiones en vuelo) y de conversiones `.pptx → PDF` (`/api/convertir-pptx`), más `invalidarUrlCache` al reemplazar archivos.
  - `VisorMaterial.tsx` cachea el `userId` de sesión una sola vez en vez de consultar `auth.getUser()` cada 15 s, añade botón "Reintentar" si falla la carga y `preload="metadata"` en video/audio.
  - Apertura interna en todas las vistas que aún lanzaban pestañas/visores externos: `app/(admin)/material/page.tsx` (`vistaPrevia` ahora abre el modal interno `<VisorMaterial />` y muestra Aprobar/Rechazar solo para pendientes), `app/(app)/contenido/page.tsx` ("Ver" abre modal interno con `<VisorMaterial />` en vez de `mozilla.github.io`), `app/(profesor)/contenido-docente/page.tsx` (nuevo botón "Ver" interno junto a "Descargar"), `app/(profesor)/unidades-docente/[unitId]/material/[itemId]/page.tsx` (ahora pasa `registrarProgreso={false}`) y `app/(profesor)/unidades-docente/tarea/[assignmentId]/page.tsx` (descarga controlada sin bloqueo de popups tras `await`).
- ✅ **3. Acceso a materiales en modo sin conexión (offline):**
  - **Causa raíz del bloqueo:** (1) `public/sw.js` precacheaba rutas inexistentes (`/offline`, `/app.css`, `/app.js`), no incluía `.mjs` ni `/_next/static/*` ni `/descargas` y devolvía 503 crudo; (2) `VisorMaterial.tsx` pedía el worker de PDF desde `cdnjs.cloudflare.com`; (3) `app/(app)/layout.tsx` interpretaba errores de red como perfil incompleto, términos sin aceptar o cuenta sin validar y expulsaba a `/login`, `/completar-perfil` o `/`; (4) `page.tsx`, `unidades/page.tsx` y `unidades/[unitId]/page.tsx` redirigían a `/login` al fallar `getUser()` offline.
  - **Solución implementada:** `public/sw.js` actualizado a `zr-app-v3` (precachea `/pdf.worker.min.mjs`, `/logo-zr-mecademy.png` y soporta mensaje `CACHE_URLS` que cachea el HTML de `/descargas` junto con sus assets `/_next/static/*`, jamás cacheando redirecciones a `/login`; en navegación offline hace fallback a caché exacta → `/descargas`); `lib/offline-unidades.ts` ahora también intenta descargar presentaciones `.pptx` convertidas a PDF y expone `precachearEntornoOffline()` y `esErrorDeRed()`; `app/(app)/layout.tsx` nunca redirige por falta de red ni en `/descargas`; Inicio (`app/(app)/page.tsx`), `/unidades`, `/unidades/[unitId]` y `/unidades/[unitId]/material/[itemId]` muestran respaldo offline leyendo de IndexedDB (y `/descargas` soporta `?unidad=<id>`).

### 8.35 Control opt-in de descarga, Comunicados académicos (N.11) y Prototipo de prácticas y evaluación digital (8-dic-2026, v2.04, `develop`)

Bloque implementado por el Agente 1 (Builder Principal) y auditado/pulido por el Agente 2 (Auditor QA y Especialista UI/UX) sobre los 4 requerimientos priorizados por el equipo técnico (desplegado en Staging `develop` / `zr-staging`; sin tocar `main`/`zr-prod` hasta confirmación explícita del usuario):

- ✅ **1. Control de descarga por material (opt-in del profesor, desactivado por defecto):**
  - Reutiliza `content_items.allow_download` (`boolean not null default false`, migr. 181) sin romper RLS ni el visor interno de `v2.02`.
  - **Gestión docente y de Dirección:** interruptor «Permitir descarga a estudiantes» (desactivado por defecto) y botón rápido `Descarga: Permitida / Bloqueada` (≥ 44 px) en `app/(profesor)/contenido-docente/page.tsx`, `app/(profesor)/unidades-docente/[unitId]/page.tsx` y `app/(admin)/material/page.tsx` (en `/material` acotado a `direccion_academica` y `super_admin`).
  - **Vista de estudiante:** `app/(app)/unidades/[unitId]/material/[itemId]/page.tsx` muestra el botón «Descargar archivo» únicamente cuando `allow_download === true` (con registro de evento y manejo compatible con iOS PWA); `app/(app)/contenido/page.tsx` muestra el botón «Descargar» únicamente cuando `allow_download === true`.
- ✅ **2. Cierre de Comunicados académicos / Avisos importantes (N.11, rescatado y corregido desde `origin/feat/comunicados-v2.02`):**
  - **Base de datos (`supabase/migrations/246_comunicados_academicos.sql`, `246b_notifications_tipo_comunicado.sql` y `248_ajustes_qa_comunicados_y_practicas.sql` aplicadas en `zr-staging`):** tablas `announcements` (con archivado lógico `archived_at`) y `announcement_reads` con RLS explícita por rol (INSERT validado contra comunicados activos visibles para el usuario) e índices; RPCs `listar_comunicados()` (con `cohort_name`, `author_name`, `read_count` acotado al mismo universo de destinatarios activos que `total_recipients` y lectura para profesores en sus cohortes), `publicar_comunicado()` (con cast `'push'::public.notification_channel`), `marcar_comunicado_leido()` y `eliminar_comunicado()` (solo Dirección Académica y `super_admin`).
  - **Frontend (`app/comunicados/layout.tsx` + `app/comunicados/page.tsx` + integración):** reescrita con Liquid Glass puro (tokens `--zr-*`, sin `any` ni colores hardcodeados), envuelta en `<Marco>` dinámico por rol con soporte del Tour guiado (`admin-comunicados`), control de solvencia/validación de estudiante y restricción de roles en `proxy.ts`, safe-area y hora `America/Caracas`; conectada a `components/ui/Campanita.tsx` (`case 'comunicado'`), `lib/nav-direccion.ts`, `app/(app)/layout.tsx` y `app/(profesor)/layout.tsx` (vía `todasLasSecciones`, respetando el tope de 5 botones en la píldora móvil) y tarjeta de acceso rápido con contador de avisos sin leer en `app/(app)/page.tsx`.
- ✅ **3. Pase selectivo a Producción (`v2.05` en `main` / `zr-prod`; prototipo de prácticas retenido en Staging):**
  - Confirmado que `v2.02`/`v2.03` (con migraciones `244`, `245` y `checkin-session`) ya estaba en `main`/`zr-prod`. Por instrucción explícita del coordinador (9-dic-2026), en **`v2.05`** se promueven a Producción (`main` / `zr-prod`) **únicamente** el control opt-in de descarga por material (#1) y Comunicados académicos N.11 (#2, migraciones `246_comunicados_academicos.sql`, `246b_notifications_tipo_comunicado.sql` y `246c_ajustes_qa_comunicados.sql`), dejando el **Prototipo de casos sintéticos, casos reales y evaluación práctica digital (#4: migraciones `247` y `248` + rutas `/practicas*`) retenido exclusivamente en Staging (`develop` / `zr-staging`)**. En futuros pases a Producción, siempre se debe preguntar explícitamente al usuario si desea mantener el prototipo de prácticas en Staging o incluirlo.
- ✅ **4. Prototipo inicial — Casos sintéticos, Casos reales del día y Evaluación práctica digital:**
  - **Base de datos (`supabase/migrations/247_prototipo_casos_y_evaluacion_practica.sql` + ajustes QA en `248` aplicadas en `zr-staging`):** claves nuevas en `system_config` (`practica.peso_checklist_pct` 70, `practica.peso_defensa_pct` 30, `practica.nota_dominada` 16, `practica.escala_max` 20); tablas `practice_cases` (`sintetico` / `real`, sin `SELECT` directo de estudiante sobre la tabla base para impedir lectura anticipada de `reference_*` y `correct_diagnosis` antes de los 4 pasos, proveyendo `fn_listar_casos_estudiante`), `practice_case_attempts` (4 pasos **sin columna de nota**, Regla 1), `practice_rubrics` (checklist observable con ítems críticos y soporte `cohort_id IS NULL`) y `practice_evaluations` (cálculo 100 % en Postgres vía `fn_registrar_evaluacion_practica` priorizando `module_enrollments.passing_threshold`: Regla 2 puntos críticos no promedian, Regla 3 repetir no penaliza, Administración solo lectura); vista `v_practice_cases_student` (`security_invoker = true`); RPC `fn_enviar_intento_caso` con calibración (*"Estabas seguro y no era"* en sobreconfianza).
  - **Frontend aislado (`lib/flags.ts` `PROTOTIPO_PRACTICAS_HABILITADO = true`, `CASOS_HABILITADO = false` intacto):** `app/(profesor)/practicas/page.tsx` (3 pestañas responsive desde 320 px con objetivos táctiles ≥ 44 px: Casos sintéticos con ejemplo automotriz 1-tap, Casos reales del día con fecha `America/Caracas`, Evaluación práctica digital con constructor de rúbricas y calificación en vivo) y `app/(profesor)/practicas/[caseId]/page.tsx` (ensayo interactivo de los 4 pasos y calibración). Protegido en `proxy.ts` (`RUTAS_PROFESOR`: profesor, Dirección Académica y `super_admin`).

### 8.36 Fix en filtros del modal «Historial de evaluaciones» en Notas (9-dic-2026, v2.06, `develop`)

Bug real reportado en Dirección Académica (`components/notas/RegistrarEvaluacion.tsx` y `components/ui/Select.tsx`, construido por Agente 1 y auditado/pulido por Agente 2):

- ✅ **1. Menú desplegable de `Select` tapado detrás de modales `z-[80]`:** `components/ui/Select.tsx` renderizaba su portal en `z-[70]`, por debajo del modal «Historial de evaluaciones» (`z-[80]`), por lo que tocar «Todos los programas» parecía no responder (dejando además «Todos los módulos» bloqueado). Subido el portal de `Select` a `z-[120]` (por encima de modales `z-[80]` y visores `z-[85]`/`z-[90]`, y por debajo de `ActualizacionObligatoria` `z-[190]` y `Tour`/`SplashZR` `z-[200]`), con `stopPropagation()` en clic/mousedown, captura de tecla `Escape` para cerrar únicamente el desplegable sin cerrar el modal subyacente, `min-h-11 min-w-0 overflow-hidden` anti-desborde en 320 px y acabado Liquid Glass con `safe-area`.
- ✅ **2. Filtrado real por cohorte y módulo sin mezcla entre cohortes + protección de evaluaciones compartidas:** en `components/notas/RegistrarEvaluacion.tsx` el filtro `visibles` ignoraba `e.cohortId` (mezclando evaluaciones de cohortes que comparten programa, como `PTMA-2026-II` y `PTMA-2026-III`) y bloqueaba el selector de módulos cuando estaba en «Todos los programas». Ahora ambos selectores están siempre habilitados (en 1 columna legible sin cortes en 320–375 px y 2 columnas en `sm:`/1440 px, incluyendo cohortes históricas vía `cohorts(name)`, siglas del programa cuando está en «Todos los programas», acción rápida «Ver todas» y cierre por `Escape`); además, en modo `profesor` se excluyen evaluaciones de cohortes ajenas que compartan módulo y al editar una evaluación compartida de Aula Virtual (`cohort_id === null` / `kind === 'tarea'`) se preserva `cohort_id: null` y su tipo para no despojar de la evaluación a las demás cohortes del programa.

---

# PARTE IV — FLUJOGRAMAS POR ROL

## 9. FLUJOGRAMAS

### 9.1 Estudiante

```
INSCRIPCIÓN
  Vendedor captura → Admin valida firma+pago → clave temporal
  Descarga PWA → entra con cédula + clave → cambia clave
  Completa perfil, INCES, foto → T&C → carnet con QR

PRIMER SÁBADO
  Admin muestra QR → Estudiante escanea asistencia (C.3)
  Después, QR de refrigerio (si marcó asistencia, C.9)
  ZR Coffee entrega refrigerio (C.11)
  Diagnóstico de entrada (D)

CICLO SEMANAL (L-V)
  Lunes: lee guía (F.9)
  Martes: caso sintético 4 pasos (G.2)
  Miércoles: caso real (G.5)
  Jueves: envía duda (E.5)
  Viernes: diagnóstica 3 preguntas (E.7, H.35)

SÁBADO
  Asiste → Examen digital si aplica (H) → Evaluación práctica (I)
  Ve resultados (J.3, J.4, J.5)
  Si falló: "qué falló y por qué" (J.6)
  Feedback micro (K.1)

CIERRE MÓDULO
  Nota final → Mapa competencias → Feedback macro (K.2)

FINANZAS (paralelo)
  Ve estado de cuenta (O.3)
  Sube captura si vence cuota (O.5)
  Si no paga 30 días → bloqueo (O.2)
```

### 9.2 Profesor

```
ANTES DEL SÁBADO (viernes)
  Abre "Antes de la clase" (L.2) → ve dónde falla el grupo
  Ve dudas agrupadas (L.3, X) → prepara clínica
  Ve calendario de su sesión (V.9)

EL SÁBADO
  Contador asistencia en vivo (L.1, C.4)
  Abre diagnóstico → aparece a todos (D.2)
  Enseña
  Evaluación práctica en pantalla única (I.5)
    Checklist a toques con críticos (I.1, I.4)
    Defensa técnica 1-4 (I.2)
    Sistema calcula (I.3)

CIERRE
  Carga notas (J.1) → marca participación (J.2)
  Revisa feedback agregado (L.6, K.3)

ENTRE SEMANA
  Sube material a Aula Virtual (F)
  Crea casos manuales (G.7) o aprueba IA (G.8)
  Crea exámenes digitales (H.34, importa Excel H.14)
  Responde dudas (X)
  Ve mapa dominio de su cohorte (J.7)
```

### 9.3 Vendedor

```
CAPTURA DEL LEAD
  Abre app → crea perfil pre-inscrito (B.5)
  Datos iniciales: nombre, correo, cédula
  Si menor: datos del padre
  Sistema genera documento (B.6)
  Admin lo imprime para firma
```

### 9.4 Admin (operativo diario)

```
INICIO DEL DÍA
  Panel: hoy en la academia (M.1)
  Pre-inscritos pendientes de validar (M.5)

GESTIÓN
  Valida nuevos: firma + pago → activa + entrega clave
  Alumnos: ficha, búsqueda, CSV (M.2)

SÁBADO
  Muestra QR en pantalla (M.4)
  Monitorea asistencia (M.3)
  Fallback: registro manual (C.6)

FINANZAS
  Valida capturas subidas (M.6, O.6)
```

### 9.5 Dirección académica

```
LUNES
  Recibe correo con los 8 indicadores (N.3)
  Si algo en rojo: abre salud del sistema (N.2)

DURANTE LA SEMANA
  Gestiona cohortes (N.7), módulos (N.8), salones+horarios (N.9)
  Gestiona profesores (N.10)
  Publica comunicados (N.11)
  Aprueba borradores de contenido (N.12)
  Revisa currículo (N.6)

CIERRE DE MÓDULO
  Progreso y notas por módulo (N.4)
  Compara con módulos anteriores (N.5)

TRIMESTRE
  Línea base vs resultados (U.1)
  Encuesta motivación 0/6/12 (U.3)
  Ajustes al modelo
```

### 9.6 ZR Coffee

```
APERTURA
  Actualiza inventario (P.1)

EL SÁBADO
  Recibe tickets de refrigerio (C.11, P.4)
  Entrega refrigerio al validar ticket

VENTAS NORMALES
  Registra ventas con tasa de cambio (P.2)

REPORTE
  Al cierre: reporte de ventas (P.5)
```

### 9.7 Automatizaciones del sistema

```
EVENTO (no cron)
  Al escanear QR exitosamente → generar nuevo QR (C.2)

CADA HORA
  Recalcular solvencia
  Enviar recordatorios de pago (O.8)

CADA DÍA
  Verificar cuotas vencidas, bloquear si >30 días (O.2)
  Push recordatorio 24h antes de evento (V.8)
  Generar caso automático si llegó el martes (G.6)

CADA SEMANA (lunes)
  Calcular los 8 indicadores (U.5-U.12)
  Enviar correo a coordinación (N.3)

CADA EXAMEN
  Autocalificar en servidor (H.23)
  Nunca enviar correct_answer (H.24)
  Nota digital → sistema de Notas (H.33)

CADA EVALUACIÓN PRÁCTICA
  Calcular nota checklist 70% + defensa 30% (I.3)
  Alerta ítem crítico (I.4)
```

---

# PARTE V — PLAN DE EJECUCIÓN

## 10. SPRINTS CON FECHAS REALES Y MICRO-ACTIVIDADES

**10 sprints de 2 semanas** = 20 semanas = ~5 meses.

> **Estado real de los Sprints al 22-dic-2026** (auditoría completa en `docs/reportes/auditoria_plan_maestro_2026-12-22.md`):
>
> - **Sprint 0 (Preparación y línea base):** 🟡 Infraestructura (Staging + CI + auditoría UX) ✅ cerrada, pero **la línea base pedagógica (U.1 prueba práctica común, U.3 encuesta motivación 6 ítems y U.4 export Odoo) sigue 🔴 abierta**.
> - **Sprints 1, 2, 3 y 4:** ✅ **CERRADOS y en Producción (`v2.00`–`v2.05`)**. Incluyen inscripción vendedor→admin, cohortes/salones/profesores, Aula Virtual completa, visor PDF anti-OOM + offline, calendario general, `/monitoreo` (indicadores 1–4 y 8), mini-chequeo y compuerta por certificación.
> - **Sprint 5 (Ciclo semanal L–V, Casos, Diagnóstica viernes):** 🔴/🟡 **Pendiente de activar** — existe el prototipo de casos en Staging (`/practicas`, migr. 247/248), pero el ciclo L–V del estudiante, los casos en alumno (`CASOS_HABILITADO = false`) y la diagnóstica corta del viernes (E.7) aún no están activos.
> - **Sprint 6 (Evaluación práctica digital + Progreso + Currículo):** 🟡 **Parcial en Staging** — existe prototipo de rúbricas/defensa en `/practicas` y competencias por módulo (migr. 253); faltan "Qué falló y por qué" (J.6), What-If grades (J.8), cargar las competencias reales de los 13 módulos y conectar los indicadores 5 y 6.
> - **Sprint 7 (Exámenes fusionados + Rediseño piloto):** ✅ **100% cerrado en Staging (`v2.14`)** — fusión con Notas, importación Excel/Word, intentos/remedial/apelaciones, rediseño visual y banco aleatorio de N preguntas por intento (`questions_per_attempt`, H.11/H.12).
> - **Sprint 8 (Finanzas ZR Cash + Comunicados + Panel profesor):** ✅ **95% cerrado en Staging (`v2.14`)** — Comunicados N.11 en Producción; ZR Cash completo en Staging (BCV, captures comprimidos, validación con alerta de referencia repetida, generación masiva/automática de mensualidades, saldo a favor, recibo digital con folio, pagos en calendario del estudiante O.9 y Cashea) + Panel profesor `/hoy` compacto. Solo resta "Antes de la clase" (L.2).
> - **Sprint 9 (Dudas completas + Historial + Carga masiva CSV + Rediseño extendido):** 🔴 **Por iniciar** (solo rediseño extendido va ~80%). Faltan: imagen en dudas (X.7), alertas tiempo respuesta (X.8), historial de cambios por estudiante (N.13) y carga masiva CSV (N.14/M.11).
> - **Sprint 10 (Pulido final + 2FA + INCES + Release v1.0):** 🔴 **Por iniciar** — faltan 2FA TOTP para staff (A.7), límite de descargas por cuenta (F.18), validación formal INCES (B.9) y Lighthouse Accessibility ≥ 90 (R.7).
**Arranque:** lunes 3 de noviembre de 2026 (próximo lunes).
**Cierre proyectado:** sábado 21 de marzo de 2027.

**Principio de cada sprint:**
- Entregables concretos.
- Micro-actividades de 1-4 horas cada una.
- Criterios de validación binarios (✅ o 🔴).
- Dependencias explícitas.

---

### SPRINT 0 — Preparación y línea base
**Fechas:** Lun 3 nov – Dom 16 nov 2026 (2 semanas, antes del módulo de noviembre)
**Objetivo:** capturar línea base antes de que arranque el nuevo módulo. Sin esto no se puede medir después.

**Entregables:**
- U.1 Línea base: prueba práctica común a los 20 estudiantes
- U.3 Encuesta motivación semana 0 aplicada
- U.4 Export histórico 3 cohortes de Odoo
- R.1 Auditoría UX por rol (documento revisable por Pedro)
- A.4 Entorno staging separado de producción
- A.5 CI formal (`.github/workflows/`)

**Micro-actividades:**

Semana 1 (3-9 nov):
- [ ] L 3/11, 2h — Pedro + profesor: diseñar prueba práctica común (qué ejercicio, qué rúbrica)
- [ ] M 4/11, 1h — Admin: imprimir 20 hojas + materiales del ejercicio
- [ ] M 4/11, 2h — Marco: mover `.github/ci-pendiente.yml` → `.github/workflows/` + validar que corre en PRs
- [ ] X 5/11, 4h — Marco: crear proyecto `zr-staging` en Supabase + conectar a Vercel preview
- [ ] J 6/11, 2h — Admin: exportar de Odoo las 3 cohortes anteriores a .xlsx
- [ ] V 7/11, 3h — Vita + Claude: auditoría UX documento base (por rol: qué sobra, qué falta)
- [ ] S 8/11, 1 sesión — Profesor: aplicar prueba práctica a los 20

Semana 2 (10-16 nov):
- [ ] L 10/11, 2h — Admin: capturar resultados prueba práctica en hoja de cálculo
- [ ] L 10/11, 2h — Marco: configurar encuesta motivación 6 ítems como formulario en la app
- [ ] M 11/11, 1h — Admin: enviar encuesta a los 20 estudiantes vía push
- [ ] X-J 12-13/11 — Pedro: revisar documento de auditoría UX
- [ ] V 14/11, 2h — Dirección: cerrar línea base + export Odoo en documento consolidado
- [ ] S 15/11 — Hito: tasa de respuesta encuesta ≥80% confirmada

**Criterios de validación (cierre):**
- ✅ Línea base documentada con los 20 resultados firmados por profesor
- ✅ Encuesta ≥80% respondida
- ✅ Export Odoo entregado a Dirección
- ✅ Auditoría UX revisada por Pedro
- ✅ Un deploy a staging confirmado
- ✅ CI corre en al menos un PR

**Dependencias:** ninguna. Es el sprint de arranque.

---

### SPRINT 1 — Flujo de inscripción + Gestión académica base
**Fechas:** Lun 17 nov – Dom 30 nov 2026
**Objetivo:** el vendedor puede capturar leads y dirección puede gestionar cohortes/salones. Base para todo lo demás.

**Entregables:**
- B.5-B.8 Flujo vendedor → admin → clave
- N.7 Gestión de cohortes
- N.9 Gestión de salones y horarios
- N.10 Gestión de profesores (postulación + asignación)

**Micro-actividades:**

Semana 1 (17-23 nov):
- [ ] L 17/11, 3h — Marco: migración con tablas `rooms`, `schedules`, extender `cohorts`
- [ ] M 18/11, 3h — Marco: Edge Function `vendor-create-lead` + política RLS vendedor
- [ ] X 19/11, 4h — Marco: pantalla vendedor para crear lead (campos nombre/correo/cédula/padre)
- [ ] J 20/11, 3h — Marco: generador de PDF de inscripción (plantilla HTML + imprimible)
- [ ] V 21/11, 3h — Marco: pantalla admin "pre-inscritos pendientes de validar"
- [ ] V 21/11, 2h — Marco: botón "activar" admin → trigger clave temporal + email

Semana 2 (24-30 nov):
- [ ] L 24/11, 4h — Marco: pantallas dirección: CRUD de cohortes
- [ ] M 25/11, 4h — Marco: pantallas dirección: CRUD de salones y horarios
- [ ] X 26/11, 4h — Marco: pantallas dirección: gestión profesores (asignar a cohorte)
- [ ] J 27/11, 2h — Dirección: cargar salones y horarios reales del próximo mes
- [ ] V 28/11, 2h — Vendedor: probar flujo completo con 1 estudiante de prueba
- [ ] S 29/11 — Validación con Pedro

**Criterios de validación:**
- ✅ Un estudiante nuevo pasó por el flujo completo: vendedor → impresión → firma → admin activa → entra a la app
- ✅ Dirección cargó salones y horarios del próximo mes
- ✅ Dirección creó al menos 1 cohorte nueva asignando profesor + módulo

**Dependencias:** Sprint 0 (staging + CI).

---

### SPRINT 2 — E-Learning estructura (unidades) + Materiales base
**Fechas:** Lun 1 dic – Dom 14 dic 2026
**Objetivo:** el profesor puede crear unidades con materiales dentro.

**Entregables:**
- F.1-F.3 Modelo de datos units/items/materials
- F.4-F.7 Estados de unidad + visibilidad
- F.8-F.11 Subir PDF, PPTX→PDF, imagen (sin video aún)
- F.16 Carpetas jerárquicas (ya existen, verificar integración)

**Micro-actividades:**

Semana 1 (1-7 dic):
- [ ] L 1/12, 4h — Marco: migración `units`, `unit_items`, `materials` con RLS
- [ ] M 2/12, 3h — Marco: Edge Function `evaluate-unit-status` (open_at/close_at al consultar)
- [ ] X 3/12, 4h — Marco: pantalla profesor CRUD de unidades + orden drag-and-drop
- [ ] J 4/12, 3h — Marco: pantalla profesor subir PDF + visibilidad por elemento
- [ ] V 5/12, 4h — Marco: servicio conversión PPTX/DOCX → PDF (LibreOffice headless)

Semana 2 (8-14 dic):
- [ ] L 8/12, 3h — Marco: subida de imagen + visor
- [ ] M 9/12, 3h — Marco: visor PDF embebido (PDF.js) con URL firmada
- [ ] X 10/12, 2h — Marco: estado Programada → se abre sola en fecha (prueba con fechas pasadas/futuras)
- [ ] J 11/12, 2h — Marco: `allow_download` por material + URLs firmadas de vida corta
- [ ] V 12/12, 3h — Profesor: crear 1 unidad real completa con 3 materiales
- [ ] S 13/12 — Validación con Pedro + profesor

**Criterios de validación:**
- ✅ Profesor creó una unidad con PDF + PPTX convertido + imagen
- ✅ Unidad programada aparece sola en su fecha (prueba automatizada con fechas)
- ✅ Estudiante no puede acceder por URL directa a unidad cerrada
- ✅ PDF se ve dentro de la app sin descargar

**Dependencias:** Sprint 1 (cohortes y módulos para asociar unidades).

---

### SPRINT 3 — Calendario único + Video + Seguimiento visualización
**Fechas:** Lun 15 dic – Dom 28 dic 2026
**Objetivo:** calendario funcionando con eventos y video reproducible con tracking.

**Entregables:**
- V.1-V.5 Calendario mensual con eventos auto-generados
- V.9-V.10 Vista profesor + administrativa del calendario
- F.13 Video MP4 con URL firmada
- F.14 Fuente alternativa YouTube embed
- F.19 Marca de agua dinámica (cédula + nombre) en visor y reproductor
- F.21-F.26 Seguimiento visualización: segmentos vistos, hitos, completado ≥90%, guardado periódico

**Micro-actividades:**

Semana 1 (15-21 dic):
- [ ] L 15/12, 3h — Marco: migración `calendar_events` + triggers desde quizzes/tareas/unidades
- [ ] M 16/12, 4h — Marco: pantalla calendario mensual estudiante
- [ ] X 17/12, 3h — Marco: vista semanal + eventos tipados (clase, examen, entrega, caso, pago)
- [ ] J 18/12, 2h — Marco: vista profesor del calendario
- [ ] V 19/12, 2h — Marco: vista admin/dirección cruzada

Semana 2 (22-28 dic — semana corta por fiestas):
- [ ] L 22/12, 4h — Marco: subida de video MP4 + reproductor HTML5 + URL firmada
- [ ] M 23/12, 2h — Marco: embed de YouTube no listado como fuente alternativa
- [ ] X 24/12, 3h — Marco: marca de agua superpuesta dinámica (cédula + nombre + fecha)
- [ ] V 26/12, 4h — Marco: tracking de segmentos vistos (no solo posición final)
- [ ] S 27/12, 3h — Marco: criterio "completado" ≥90% + guardado cada 10-15s
- [ ] D 28/12 — Validación

**Criterios de validación:**
- ✅ Estudiante abre su calendario y ve clases con hora, salón, profesor
- ✅ Un evento creado por profesor aparece en el calendario del estudiante sin pasos adicionales
- ✅ Video reproduce en el teléfono y retoma al cerrar/abrir la app
- ✅ **Adelantar un video con la barra NO lo marca como visto** (prueba manual)
- ✅ Marca de agua visible con los datos del estudiante que lo está viendo

**Dependencias:** Sprint 1 (salones y horarios), Sprint 2 (materiales).

---

### SPRINT 4 — Dashboard 8 indicadores + Mini chequeo
**Fechas:** Lun 29 dic – Dom 11 ene 2027
**Objetivo:** dirección recibe el correo del lunes con los 8 indicadores poblados con datos reales.

**Entregables:**
- U.5-U.12 Cálculo de los 8 indicadores
- N.2 Pantalla "Salud del sistema" con los 8
- N.3 Correo automático de los lunes
- F.28-F.30 Mini chequeo final + bloqueo quiz por material obligatorio

**Micro-actividades:**

Semana 1 (29 dic – 4 ene):
- [ ] L 29/12, 3h — Marco: queries SQL para cada uno de los 8 indicadores
- [ ] M 30/12, 3h — Marco: Edge Function `calculate-weekly-indicators` + cron domingo noche
- [ ] X 31/12 — Fiesta
- [ ] V 2/1, 4h — Marco: pantalla `/inicio/salud` con los 8 indicadores en tarjetas
- [ ] S 3/1, 3h — Marco: Edge Function `send-weekly-report-email` + plantilla HTML
- [ ] D 4/1, 1h — Marco: configurar cron lunes 7am

Semana 2 (5-11 ene):
- [ ] L 5/1 — Hito: primer correo del lunes enviado y recibido por dirección
- [ ] M 6/1, 3h — Marco: mini chequeo (1-3 preguntas al terminar video/audio)
- [ ] X 7/1, 3h — Marco: material "validado" solo tras aprobar mini chequeo
- [ ] J 8/1, 3h — Marco: bloqueo de quiz si materiales obligatorios no completos
- [ ] V 9/1, 2h — Dirección: validar que los 8 indicadores reflejan datos reales
- [ ] S 10/1 — Validación

**Criterios de validación:**
- ✅ Dirección recibe correo del lunes con los 8 indicadores
- ✅ Los 8 indicadores poblados con datos reales del piloto (no ceros)
- ✅ Un estudiante que no vio el material obligatorio no puede iniciar el quiz

**Dependencias:** Sprint 2 (materiales), Sprint 3 (seguimiento visualización — base del indicador 1).

---

### SPRINT 5 — Casos semanales + Dudas + Ciclo semanal + Repaso viernes
**Fechas:** Lun 12 ene – Dom 25 ene 2027
**Objetivo:** el ciclo L-V completo funcionando. El estudiante abre la app todos los días.

**Entregables:**
- G.2-G.5 Casos: flujo 4 pasos + calibración + martes/miércoles
- G.7 Caso manual del profesor
- E.1-E.2 Tira de 6 días + tarjeta diaria
- E.5-E.6 Duda del jueves + agrupación por tema para profesor
- E.7 Diagnóstica del viernes (3 preguntas sin peso)
- X.1-X.5 Dudas: hilos ligados a material, estados, notificaciones

**Micro-actividades:**

Semana 1 (12-18 ene):
- [ ] L 12/1, 3h — Marco: migración `cases`, `case_attempts` con RLS
- [ ] M 13/1, 4h — Marco: pantalla caso 4 pasos (hipótesis → medición → razonamiento → confianza)
- [ ] X 14/1, 3h — Marco: calibración de confianza (4 mensajes según acierto × confianza)
- [ ] J 15/1, 3h — Marco: distinción sintético (martes) vs real (miércoles)
- [ ] V 16/1, 3h — Marco: constructor de caso manual del profesor
- [ ] S 17/1 — Fin semana 1

Semana 2 (19-25 ene):
- [ ] L 19/1, 4h — Marco: tira 6 días con estados (done/today/future candado)
- [ ] M 20/1, 3h — Marco: tarjeta del día cambia según día (L: material, M: caso, etc)
- [ ] X 21/1, 3h — Marco: duda del jueves obligatoria + agrupación por tema
- [ ] J 22/1, 3h — Marco: diagnóstica viernes (3 preguntas sin peso, usando banco)
- [ ] V 23/1, 3h — Marco: panel profesor "dudas agrupadas" (guion de clínica)
- [ ] S 24/1 — Profesor: usar dudas agrupadas en clínica del sábado real
- [ ] D 25/1 — Validación

**Criterios de validación:**
- ✅ Un estudiante completó caso sintético + caso real de una semana
- ✅ Un profesor recibió dudas agrupadas y las usó en clínica del sábado
- ✅ Indicador 1 (completitud antes del sábado) muestra datos reales (no estimados)
- ✅ Un estudiante que se equivocó estando seguro recibe el mensaje "Estabas seguro y no era"

**Dependencias:** Sprint 2 (materiales como fuente del caso), Sprint 4 (indicador 1).

---

### SPRINT 6 — Evaluación práctica digital + Progreso del estudiante + Currículo
**Fechas:** Lun 26 ene – Dom 8 feb 2027
**Objetivo:** el sábado se evalúa desde la app, sin papel. Y el estudiante ve su mapa de dominio.

**Entregables:**
- I.1-I.5 Checklist + defensa + nota servidor + alerta crítica
- I.6 Competencias atadas al currículo
- N.6 Currículo con competencias (los 13 módulos)
- J.4-J.6 Mapa de competencias + 4 estados + "qué falló y por qué"
- J.8 What-If grades

**Micro-actividades:**

Semana 1 (26 ene – 1 feb):
- [ ] L 26/1, 4h — Marco: migración `performance_evaluations`, `rubric_templates`, `rubric_criteria`, `eval_criteria_results`, `defense_questions`, `technical_defenses`
- [ ] M 27/1, 2h — Dirección + Marco: cargar los 13 módulos con sus competencias en el currículo
- [ ] X 28/1, 4h — Marco: pantalla única de evaluación práctica (checklist + defensa)
- [ ] J 29/1, 2h — Marco: ítems críticos (alerta sin topar nota, regla 2 del §5.1)
- [ ] V 30/1, 3h — Marco: cálculo en servidor: `checklist × 70% + defensa × 30%`

Semana 2 (2-8 feb):
- [ ] L 2/2, 4h — Marco: mapa de competencias (vista estudiante) con 4 estados
- [ ] M 3/2, 3h — Marco: "qué falló y por qué" con guía
- [ ] X 4/2, 3h — Marco: What-If grades (simular nota hipotética)
- [ ] J 5/2, 2h — Pruebas con profesor en evaluación real
- [ ] V 6/2 — Sábado: profesor evalúa un sábado completo desde la app
- [ ] S 7/2 — Validación

**Criterios de validación:**
- ✅ Profesor evaluó un sábado completo desde la app (sin papel)
- ✅ Indicador 5 (fallo en ítems críticos) muestra datos reales
- ✅ Indicador 6 (nivel defensa) poblado
- ✅ Estudiante que reprobó una competencia abre "qué falló" y sabe qué estudiar

**Dependencias:** Sprint 4 (dashboard para visibilizar indicadores 5 y 6), Sprint 5 (ciclo semanal activo).

---

### SPRINT 7 — Exámenes digitales fusionados + Rediseño piloto
**Fechas:** Lun 9 feb – Dom 22 feb 2027
**Objetivo:** exámenes digitales usables con todas las reglas (intentos, topes, banco aleatorio) y nota entra directo a Notas.

**Entregables:**
- H.1-H.7 Configuración de evaluación (tipo, tiempo, escala, ponderación, nota mínima, defaults)
- H.8-H.14 Banco de preguntas + aleatorización + importación Excel
- H.15-H.19 Intentos 100%/80% + 24h + "Requiere intervención"
- H.20-H.32 Integridad + puerta entre unidades
- H.33 Fusión nota digital → Notas
- H.34 Constructor de exámenes del profesor
- R.2 Rediseño piloto en 3 pantallas (carnet, inicio estudiante, "antes de la clase" profesor)

**Micro-actividades:**

Semana 1 (9-15 feb):
- [ ] L 9/2, 3h — Marco: migración `quizzes` + `questions` + extensiones
- [ ] M 10/2, 3h — Marco: constructor de evaluación (tipo, tiempo, escala, intentos)
- [ ] X 11/2, 4h — Marco: banco de preguntas + importación Excel/CSV
- [ ] J 12/2, 3h — Marco: aleatorización preguntas + opciones + semilla por intento
- [ ] V 13/2, 4h — Marco: Edge Function `start-attempt` con temporizador servidor
- [ ] S 14/2, 3h — Marco: Edge Function `submit-attempt` revisada con reglas de intentos

Semana 2 (16-22 feb):
- [ ] L 16/2, 3h — Marco: estado "Requiere intervención" + otorgar intento extra manual
- [ ] M 17/2, 3h — Marco: puerta entre unidades (prerrequisito + fecha)
- [ ] X 18/2, 3h — Marco: fusión examen digital → tabla de Notas
- [ ] J 19/2, 4h — Marco + Vita: rediseño pantalla carnet (azul oscuro, orgánico)
- [ ] V 20/2, 4h — Marco + Vita: rediseño pantalla inicio estudiante + "antes de clase" profesor
- [ ] S 21/2 — Validación con Pedro

**Criterios de validación:**
- ✅ Profesor crea examen con 25 preguntas en banco, estudiante ve 10 al azar
- ✅ Dos estudiantes ven preguntas en orden distinto
- ✅ Recargar la página NO cambia el orden del mismo estudiante
- ✅ Segundo intento NO se habilita antes de 24h, tope 80%
- ✅ Al vencer el tiempo, examen se envía solo
- ✅ Nota del examen digital aparece en Notas automáticamente
- ✅ 3 pantallas con diseño nuevo aprobadas por Pedro

**Dependencias:** Sprint 2 (unidades para asociar quizzes).

---

### SPRINT 8 — Finanzas "cachea" + Comunicados + Panel profesor completo
**Fechas:** Lun 23 feb – Dom 8 mar 2027
**Objetivo:** el estudiante paga por cuotas desde la app subiendo captura.

**Entregables:**
- O.4-O.7 Plan de cuotas + captura + validación + descuentos
- O.8 Recordatorios automáticos de pago
- O.9 Calendario con pagos
- N.11 Comunicados / anuncios
- L.2-L.3 "Antes de la clase" + dudas agrupadas (panel profesor)

**Micro-actividades:**

Semana 1 (23 feb – 1 mar):
- [ ] L 23/2, 3h — Marco: migración planes de cuotas configurables
- [ ] M 24/2, 3h — Marco: pantalla admin para configurar plan de cuotas por programa
- [ ] X 25/2, 4h — Marco: estudiante sube captura (bucket privado + URL firmada)
- [ ] J 26/2, 3h — Marco: pantalla admin validar captura (aprobar/rechazar con motivo)
- [ ] V 27/2, 3h — Marco: reglas de descuento por pago anticipado automatizadas
- [ ] S 28/2, 2h — Marco: calendario integra pagos vencidos y próximos

Semana 2 (2-8 mar):
- [ ] L 2/3, 3h — Marco: Edge Function recordatorios automáticos de pago
- [ ] M 3/3, 4h — Marco: pantallas de comunicados (dirección publica, estudiantes reciben)
- [ ] X 4/3, 3h — Marco: panel profesor "antes de la clase" (dónde falla el grupo)
- [ ] J 5/3, 3h — Marco: dudas agrupadas en vista del profesor
- [ ] V 6/3, 2h — Pedro: validar flujo completo de pago
- [ ] S 7/3 — Validación

**Criterios de validación:**
- ✅ Estudiante paga una cuota subiendo captura
- ✅ Admin la valida en < 24h
- ✅ Descuento por pago anticipado se aplica solo
- ✅ Un comunicado llega a toda la cohorte y se mide lectura
- ✅ Profesor abre "antes de la clase" el viernes y prepara su clínica

**Dependencias:** Sprint 1 (cohortes), Sprint 3 (calendario).

---

### SPRINT 9 — Dudas completas + Historial + Carga masiva + Rediseño extendido
**Fechas:** Lun 9 mar – Dom 22 mar 2027
**Objetivo:** cerrar las piezas sueltas académicas y extender el rediseño a más pantallas.

**Entregables:**
- X.6-X.9 FAQ + imágenes en dudas + tiempo respuesta + dudas por unidad
- N.13 Historial de cambios por estudiante
- N.14 Carga masiva estudiantes (CSV)
- M.11 Carga masiva relacionada
- R.2 extendido a ~70% de pantallas con diseño nuevo

**Micro-actividades:**

Semana 1 (9-15 mar):
- [ ] L 9/3, 3h — Marco: FAQ visible al grupo
- [ ] M 10/3, 2h — Marco: adjuntar imagen en duda
- [ ] X 11/3, 2h — Marco: tiempo respuesta por profesor + alertas
- [ ] J 12/3, 2h — Marco: dudas por unidad en panel dirección
- [ ] V 13/3, 3h — Marco: historial de cambios estudiante (traslados, bajas, reactivaciones)
- [ ] S 14/3, 3h — Marco: carga masiva CSV de estudiantes

Semana 2 (16-22 mar):
- [ ] L 16/3, 4h — Marco + Vita: rediseño pantallas de materiales + calendario
- [ ] M 17/3, 4h — Marco + Vita: rediseño paneles profesor
- [ ] X 18/3, 4h — Marco + Vita: rediseño paneles dirección
- [ ] J 19/3, 3h — Marco: estados vacíos, carga, error consistentes
- [ ] V 20/3, 2h — Marco: responsive real en 360px probado en 3 teléfonos
- [ ] S 21/3 — Validación

**Criterios de validación:**
- ✅ Admin carga 20 estudiantes vía CSV sin incidencias
- ✅ Rediseño nuevo en ≥70% de pantallas, aprobado por Pedro
- ✅ No hay scroll horizontal en 360px en ninguna pantalla clave

**Dependencias:** Sprint 7 (rediseño piloto).

---

### SPRINT 10 — Pulido final + Seguridad + Preparación egresados
**Fechas:** Lun 23 mar – Sáb 4 abr 2027 (sprint corto por cierre)
**Objetivo:** v1.0 lista para presentar.

**Entregables:**
- R.3-R.7 Jerarquía, estados, accesibilidad, microinteracciones
- F.17-F.20 Marca de agua + límite de descargas
- A.7 2FA para admin / dirección / super_admin
- F.10-F.11 Entregas del estudiante + moderación (solo si cabe)
- B.9 Validación del INCES conectado
- Documento final de release

**Micro-actividades:**

Semana 1 (23-29 mar):
- [ ] L 23/3, 3h — Marco: 2FA con TOTP para admin/dirección
- [ ] M 24/3, 3h — Marco: límite de descargas por cuenta
- [ ] X 25/3, 3h — Marco: entregas del estudiante (si cabe)
- [ ] J 26/3, 3h — Marco: moderación de entregas por profesor
- [ ] V 27/3, 4h — Marco + Vita: pulido R.3-R.7
- [ ] S 28/3, 2h — Marco: Lighthouse Accessibility ≥90 en todas las pantallas clave

Semana 2 (30 mar – 4 abr):
- [ ] L 30/3, 2h — Admin: validar que INCES está conectado y los datos son completos
- [ ] M 31/3, 3h — Pruebas finales con el piloto completo
- [ ] X 1/4, 3h — Pedro + Marco: revisión final de todas las pantallas
- [ ] J 2/4, 3h — Preparar documento de release v1.0
- [ ] V 3/4 — Lanzamiento oficial del rediseño completo
- [ ] S 4/4 — Hito: cierre del Sprint 10, cohorte entera en v1.0

**Criterios de validación:**
- ✅ 100% admin/dirección con 2FA activo
- ✅ Lighthouse Accessibility ≥90 en pantallas clave
- ✅ Material con marca de agua identifica al estudiante que filtró (prueba manual)
- ✅ INCES vinculado al 100% de los estudiantes activos

**Dependencias:** Sprint 7 y 9 (rediseño).

---

### BACKLOG P3 (no entra en estos 10 sprints)

- S Egresados y comunidad (bolsa de trabajo, red social, CV)
- T Microlearning + simulador "el Estudio" — investigación aparte primero
- W Tutor IA socrático (Khanmigo-style) — investigación aparte primero
- C.12 Asistencia por NFC
- O.11 Pasarela de pago real
- B.13 Firma digital en tablet
- F.20 Marca quemada en video
- **A.8 WiFi temporal de clase controlado desde ZR App (postergado — 24-dic-2026):** otorgar acceso WiFi temporal a estudiantes durante `class_sessions` activas (opcionalmente limitado a dominios de ZR App) y revocarlo al terminar la clase. Requiere infraestructura de red con portal cautivo/API (ej. UniFi, MikroTik o TP-Link Omada) integrada vía Edge Function.

Si Pedro aprueba traer alguno, se escribe un Sprint 11+ con sus micro-actividades.

---

### Resumen visual del cronograma

| Sprint | Fechas | Tema principal |
|---|---|---|
| 0 | 3-16 nov 2026 | Línea base + staging |
| 1 | 17-30 nov | Inscripción + gestión académica base |
| 2 | 1-14 dic | E-Learning estructura + materiales |
| 3 | 15-28 dic | Calendario + video + tracking |
| 4 | 29 dic – 11 ene 2027 | Dashboard 8 indicadores + mini chequeo |
| 5 | 12-25 ene | Casos + dudas + ciclo semanal |
| 6 | 26 ene – 8 feb | Evaluación práctica + progreso + currículo |
| 7 | 9-22 feb | Exámenes digitales + rediseño piloto |
| 8 | 23 feb – 8 mar | Finanzas "cachea" + comunicados |
| 9 | 9-22 mar | Dudas completas + rediseño extendido |
| 10 | 23 mar – 4 abr | Pulido + 2FA + release |

**Fechas importantes:**
- **16 nov 2026** — línea base capturada (antes del módulo de noviembre)
- **5 ene 2027** — primer correo del lunes a dirección
- **8 feb 2027** — primer sábado evaluado 100% desde la app
- **4 abr 2027** — v1.0 completa en producción

---

# PARTE VI — PLANTILLA DE REPORTE

## 11. PLANTILLA DE REPORTE DEL TÉCNICO

**Al cierre de cada sprint**, el técnico envía a Pedro (coordinador) un reporte con este formato exacto. No hay espacio para improvisar, es siempre la misma estructura.

### 11.1 Plantilla (copiar y pegar)

```
# REPORTE DE SPRINT [N] — ZR App

**Fechas:** [inicio] a [fin]
**Técnico:** Marco
**Fecha de envío:** [fecha]

---

## 1. ENTREGABLES

| # | Función | Esperado | Resultado | Notas |
|---|---|---|---|---|
| X.N | [nombre] | ✅ completar | ✅ / 🟡 / 🔴 | [línea breve] |
| X.N | [nombre] | ✅ completar | ✅ / 🟡 / 🔴 | [línea breve] |
...

**Resumen:** X de Y entregables completados (Z%).

---

## 2. CRITERIOS DE VALIDACIÓN

Para cada criterio del sprint, marco ✅ si se cumplió o 🔴 si no.

- ✅ / 🔴 [criterio 1 copiado del sprint]
- ✅ / 🔴 [criterio 2]
...

**Veredicto:** sprint CERRADO / sprint ABIERTO (quedan N criterios sin cumplir).

---

## 3. QUÉ QUEDÓ PENDIENTE Y POR QUÉ

Para cada 🟡 o 🔴 del punto 1:

- **[Función]**: [razón concreta: bloqueo técnico, falta decisión de Pedro, dependencia no lista, falló prueba, etc.]
- **[Función]**: [razón]

---

## 4. QUÉ SE DESCUBRIÓ DURANTE EL SPRINT

Cosas que no sabíamos al planificar:

- [Descubrimiento 1: ejemplo "La integración con Odoo requiere OAuth, no API Key"]
- [Descubrimiento 2]

Si alguno implica cambio al roadmap, lo marco con 🔄 y propongo cambio en §6.

---

## 5. MÉTRICAS DEL SPRINT

Para cada métrica única de las funciones entregadas (del §8 del documento maestro):

| Función | Métrica | Valor actual | Meta | Comentario |
|---|---|---|---|---|
| C.3 | % escaneos exitosos al primer intento | 94% | ≥90% | ✅ cumple |
| U.5 | Indicador 1: completitud antes del sábado | 70% | — baseline | Primera medición |
...

---

## 6. BLOQUEOS Y DECISIONES PARA EL PRÓXIMO SPRINT

- **[Bloqueo 1]**: necesito decisión de Pedro sobre [X]. Opciones: [A/B/C]. Mi recomendación: [A porque...].
- **[Bloqueo 2]**: dependencia no lista. [Qué falta y de quién].

---

## 7. PROPUESTA DE AJUSTE AL ROADMAP

Si algo cambió (nuevo épico, nueva función, prioridad distinta), lo propongo acá:

- 🔄 [Cambio propuesto]: [razón]. Si Pedro aprueba, actualizo `CLAUDE.md` sección [X].

---

## 8. NOTAS SUELTAS

Cualquier cosa que Pedro deba saber pero no cabe en los otros puntos.

---

**Fin del reporte.**
```

### 11.2 Reglas del reporte

- **Longitud:** no más de 2-3 páginas. Si algo requiere más, va como anexo adjunto.
- **Tono:** honesto. Un 🔴 claro vale más que un 🟢 ambiguo.
- **Frecuencia:** cierre de cada sprint (viernes o sábado de la segunda semana).
- **Entrega:** por correo o por el canal que Pedro prefiera, con el documento como archivo adjunto.

### 11.3 Reporte intermedio (opcional, mitad de sprint)

Al final de la primera semana, el técnico puede enviar un reporte corto de media página con solo:
- Qué se completó en semana 1 (% del sprint)
- Qué bloqueos aparecieron
- Si el sprint sigue en camino o hay riesgo

Esto evita sorpresas al cierre.

---

# PARTE VII — INSTRUCCIONES PARA LA IA DEL TÉCNICO

## 12. CÓMO DEBE OPERAR LA IA DEL TÉCNICO

Si eres **Claude Code** u otra IA de código trabajando con Marco en `C:\Dev\ZR App`:

### 12.1 Lo primero cada sesión

1. Lee este documento (`CLAUDE.md`, en la raíz del repo) completo si es tu primera sesión del día — ya se carga solo al abrir el repo, pero igual confírmalo.
2. Revisa **`AGENTS.md`** en la raíz si estás operando bajo el protocolo de equipo multi-agente (Agente 1 Builder Principal / Agente 2 Auditor QA y UI/UX): complementa a este documento sin reemplazarlo.
3. Lee el **§14.1 Historial por sesión de trabajo** — ahí están, en orden, todas las sesiones anteriores con lo que hicieron y los documentos que generaron en `docs/reportes/`. Léelo siempre, no solo el primer día.
4. Mira en qué sprint estamos (§10) y qué micro-actividades toca hoy.
5. Si hay un reporte abierto de sprint anterior, léelo (`docs/reportes/reporte_sprint_N.md`).

### 12.1bis Lo último de cada sesión — dejar rastro en el historial

Antes de cerrar cualquier sesión que hizo trabajo real (no una pregunta rápida), agrega una fila a **§14.1** con: fecha, 1-2 líneas de qué se hizo, y el nombre de los documentos que generaste en `docs/reportes/` (si generaste alguno). Esto es **además** de la regla §0.2 (actualizar el roadmap en el mismo PR) — §0.2 es para cuando cambia el "qué construir"; §14.1 es para que cualquier sesión nueva se entere de lo que pasó, aunque no haya cambiado el roadmap.

### 12.2 Jerarquía de documentos

| Prioridad | Archivo | Para qué |
|---|---|---|
| 1 | **El estado real de `zr-prod`** | La verdad final |
| 2 | **Este documento (`CLAUDE.md`)** | Qué construir, en qué orden, con qué prioridad, y cómo construirlo (reglas, stack, estilo) — todo junto, desde el 7-nov-2026 |
| 3 | **`docs/25_...`** | Detalle de las ~180 funciones (resumidas aquí en §8) |
| 4 | **`plan/07_ALCANCE_V10.md`** | Detalle técnico de pantallas ya especificadas |
| 5 | **`spec/`** | Especificación concreta por pieza |
| 6 | **`metodologia/`** | Por qué el modelo es así |

`docs/26_PAQUETE_COMPLETO_TECNICO_OCT2026.md` ya no se edita — es un archivo histórico que redirige aquí (ver nota al inicio del documento).

`AGENTS.md` (en la raíz) **complementa** a `CLAUDE.md` definiendo el protocolo operativo del equipo multi-agente (Agente 1 Builder Principal y Agente 2 Auditor QA / UI/UX), la **Matriz de Optimización de Tokens y Sub-Roles Operativos** (`1.1`–`1.4` y `2.1`–`2.3`, incluyendo la regla de indicar sub-rol y modelo en `PROMPT PARA AGENTE 2` y abrir hilo limpio en bloques grandes nuevos), la regla de pulido visual Liquid Glass y el protocolo de cierre/despliegue en 4 pasos con *gate* obligatorio antes de Producción (`main`). No duplica ni reemplaza el roadmap ni las reglas de negocio; ante cualquier conflicto manda la jerarquía de la tabla superior.

### 12.3 Cuando algo contradice este documento

- **No te detengas en seco.**
- **Di en una línea** qué contradice.
- **Pregunta a Pedro (producto) o Marco (técnico).**
- **Si dicen "procede", procedes.**
- En el mismo PR actualizas este documento (`CLAUDE.md`), sección correspondiente.
- Las 10 reglas absolutas (§6) siguen vigentes.

### 12.3bis Ante la duda, preguntar (regla del coordinador, 19-nov-2026)

- Si algo no quedó claro o surge una duda de producto, **pregunta antes de decidir**. No adivines.
- **Excepción:** si te mandaron a ejecutar algo concreto, ejecútalo. Pregunta solo lo que de verdad bloquea.
- Si es una **sugerencia, investigación o estudio**, pregunta casi siempre antes de construir: muestra lo que encontraste y deja que el coordinador elija.
- Preguntar no detiene el trabajo: sigue con lo que no depende de esa respuesta.

### 12.4 Antes de cerrar cualquier tarea

Checklist técnico que **debe** pasar antes de marcar una tarea como completada:

- [ ] ¿La tarea está en el sprint actual del §10?
- [ ] ¿La función tiene métrica única en el §8 (o en `docs/25_...`)?
- [ ] ¿La función tiene criterio de validación en el sprint?
- [ ] Si creaste tabla: RLS activo + políticas escritas + `test:rls` pasa.
- [ ] Si tocaste la base: migración nueva en `supabase/migrations/`.
- [ ] `npm run typecheck` pasa.
- [ ] `npm run test` pasa.
- [ ] Probaste camino feliz **y** camino de error.
- [ ] Funciona en 360px (teléfono real).
- [ ] Actualizaste el estado en §8 del épico (🔴 → 🟡 → ✅).
- [ ] Si cambió una dependencia, actualizaste §10.
- [ ] **Subiste el número de versión** en `lib/version.ts` (`APP_VERSION`, se ve en la barra lateral y en la cinta del entorno de prueba). Regla del coordinador (17-nov-2026): se sube en CADA cambio -- commit, migración, ajuste, prueba que deja algo distinto -- para saber a simple vista que el teléfono o la computadora ya tiene lo último. Versión actual: **2.14** (Staging `develop`) / **2.05** (Producción `main`).
- [ ] **Actualizaste este documento (`CLAUDE.md`)** en cada cambio de desarrollo (Agente 1 documenta siempre lo construido; el Agente 2 audita, pule y cierra).

### 12.5 Al cierre de cada sprint

- Preparas el reporte usando la plantilla del §11.
- Lo guardas en `docs/reportes/reporte_sprint_N.md`.
- Lo envías a Pedro.
- Esperas aprobación o cambios antes de arrancar el siguiente sprint.

### 12.6 Si encuentras algo construido que no aparece aquí

Es porque este documento se escribió sin auditar línea por línea las 131 migraciones de `zr-prod`. **No lo elimines.** Agrégalo al épico correspondiente en §8 con estado ✅ y la fecha en que se descubrió.

### 12.7 Si Pedro pide algo urgente fuera del sprint

- Pregunta: "¿Esto reemplaza algo del sprint actual, o se suma? Si se suma, ¿qué del sprint actual se posterga?"
- No arranques hasta que Pedro responda.
- Si lo meten, actualiza §10 con la nueva micro-actividad y el impacto en el sprint.

### 12.8 Si una micro-actividad toma más tiempo del estimado

- Si pasa el 50% más, para y escribe media línea en §10 ajustando el estimado para que la próxima vez sea realista.
- Si pasa el 200%, para completamente y pregunta a Marco si vale la pena seguir o rediseñar.

### 12.9 Casos específicos frecuentes

**"No puedo cargar la cédula del padre porque la columna no existe en profiles."**
- Mira el flujo de inscripción en §3. El padre no es un usuario, es un dato en la hoja física. Si necesitas guardarlo, va en una columna nueva de `students` como JSONB o en una tabla aparte `parental_contacts`. Pregunta antes de decidir estructura.

**"La IA de otra sesión creó una Edge Function que no está documentada aquí."**
- Lee la Edge Function. Si cumple una función listada en el §8, actualiza el estado a ✅ y menciónalo en §12.6. Si no, pregunta a Marco.

**"Pedro me pidió hacer X y no coincide con el roadmap."**
- Aplica §12.3. No te detengas, no reclames, procede y actualiza.


### 12.10 "Chequeo total" / chequeo masivo — qué significa y quién lo hace (regla del coordinador, 21-nov-2026; actualizado 8-dic-2026)

> **Responsabilidad exclusiva del Agente 2 (regla del 8-dic-2026):** los **chequeos masivos y chequeos totales** ya **NO** los realiza el Agente 1 (Builder Principal). Quedan asignados **exclusivamente al Agente 2 (Auditor QA y Especialista UI/UX)**. El Agente 1 únicamente construye, mantiene actualizado `CLAUDE.md` en cada cambio y documenta todo lo realizado para el relevo (`PROMPT PARA AGENTE 2`).

Cuando el coordinador pide un **"chequeo total"** (o tras un cambio masivo) el **Agente 2** ejecuta exactamente esto:

- **Para qué:** dejar la app perfecta antes de un día de uso. Se hace **cada viernes** o el día
  antes de cualquier día en que estudiantes, profesores y demás usuarios vayan a usar la app
  (sábados de clase, exámenes, inscripciones).
- **Dónde:** en `zr-staging` salvo que se diga producción. En producción es el mismo chequeo.
- **Perfiles, los 4 principales:** Dirección Académica, Profesor, Estudiante y Administración.
- **Qué se revisa en cada perfil, detalladamente:** funciones, secciones, botones, acciones
  (crear, editar, borrar, guardar, enviar, calificar, escanear...), proporciones y responsive.
  Se revisa en **teléfono y en PC**, en pantallas de distintos tamaños (mínimo 360 px y 1440 px).
  **Todas las secciones de la app, no solo E-Learning/Unidades.**
- **Criterio:** que todo funcione correctamente y como está previsto en este documento, sin
  errores en consola ni en el servidor.
- **Cada bug encontrado:** se documenta (qué, dónde, causa) y se soluciona en ese momento, sin
  esperar al final. Al terminar se re-prueba lo corregido.
- **Entregable:** informe en `docs/reportes/chequeo_total_<entorno>_<fecha>.md` con lo revisado
  por perfil, los bugs encontrados con su arreglo, y lo que NO se pudo revisar (sin dar falsa
  sensación de cobertura). Fila en §14.1 y versión subida (§12.4).
- **Reglas de seguridad del chequeo:** en producción no se crean ni se borran datos reales; las
  pruebas que escriben datos se hacen en staging o se deshacen. No se cambian claves de cuentas
  sin que el coordinador lo autorice.

---

# PARTE VIII — PREGUNTAS ABIERTAS Y DECISIONES

## 13. PREGUNTAS ABIERTAS Y DECISIONES TOMADAS

### 13.1 Preguntas abiertas (todavía bloquean algo)

| # | Pregunta | Bloquea | Para cuándo |
|---|---|---|---|
| 1 | ¿Formulario INCES ya está conectado al perfil? | B.9, certificación | Antes de certificar primera cohorte |
| 2 | ¿Odoo cómo se conecta técnicamente desde Supabase? (API REST, webhooks, Edge Function) | O.10 | Antes de Sprint 8 |
| 3 | ¿Simulador "el Estudio" cuál es exactamente? (API, integración, costo) | T.4 | Cuando se decida construir T |
| 4 | ¿Firma digital en tablet, con qué proveedor? | B.13 | Backlog |

### 13.2 Decisiones ya tomadas (resueltas)

- ✅ Grupo piloto = los 20 estudiantes actuales (U.2)
- ✅ Exámenes digitales y Notas se fusionan (H.33)
- ✅ La academia paga el consumo de IA (G.8, W)
- ✅ Odoo ya corre en servidor propio
- ✅ Los 13 módulos del currículo son los reales
- ✅ Dirección Académica es dueña de lo académico; Admin de lo operativo diario
- ✅ QR de asistencia y de refrigerio son flujos separados
- ✅ ZR Coffee es rol independiente, no bajo administración
- ✅ Vendedor crea perfil pre-inscrito, admin activa tras firma física + pago
- ✅ Mostrar QR disponible para admin, dirección y super_admin

---

# PARTE IX — HISTORIAL

## 14. HISTORIAL DE CAMBIOS

| Fecha | Versión | Cambios |
|---|---|---|
| 2026-10-26 | v1 (`docs/24`) | Primer roadmap maestro con 24 épicos |
| 2026-10-26 | v2 (`docs/25`) | +Flujo vendedor, +QR 2 flujos, +Dirección dueña de lo académico, +E-Learning integrado, +ZR Coffee aparte, +4 reglas pedagógicas, +ciclo semanal, +8 indicadores con ejemplos, +criterios validación, +decisiones tomadas |
| 2026-10-26 | v3 (`docs/26`) | **Documento consolidado único.** Reordena sprints en orden lógico, agrega fechas reales (3 nov 2026 – 4 abr 2027), agrega micro-actividades por día en cada sprint, agrega plantilla de reporte del técnico, agrega instrucciones completas para la IA del técnico. Reemplaza la necesidad de documentos separados. |
| 2026-11-07 | v4 (`CLAUDE.md`, este) | **Reconciliación.** `CLAUDE.md` y `docs/26_...` se habían separado (cada uno con secciones que el otro no tenía — ver nota al inicio del documento). Se fusionó todo aquí, en `CLAUDE.md`, por ser el archivo que toda IA de código carga sola; `docs/26_...` queda como histórico sin editar. Se agregó §12.1bis y §14.1 (historial por sesión de trabajo). |

---

## 14.1 HISTORIAL POR SESIÓN DE TRABAJO

> Esto es distinto a la tabla de arriba. La tabla de §14 lleva el historial de **versiones de este documento** (cuando cambia el roadmap o su estructura). Esta tabla lleva el historial de **sesiones de trabajo** — qué hizo cada sesión de la IA, aunque no haya tocado el roadmap. Regla de uso en §12.1 y §12.1bis: toda sesión nueva la lee antes de empezar, toda sesión que trabajó de verdad agrega una fila antes de cerrar.

| Fecha | Qué se hizo | Documentos generados |
|---|---|---|
| 2026-11-07 | Ronda de UX pedida por el coordinador sobre Aula Virtual en `zr-staging` (ver §8.4) y validación parcial del mapa de épicos contra el código real (ver §8.5). | — (cambios directo en §8 de este documento) |
| 2026-11-07 | Reporte de estado para el coordinador: qué está en `zr-prod` vs. qué está terminado en `zr-staging` esperando subir, más validación contra el documento maestro. | `docs/reportes/reporte_coordinador_2026-11-07.md` |
| 2026-11-07 | **Chequeo masivo de producción** (`zr-prod`/`main`) antes del arranque del nuevo programa del sábado: build/typecheck/lint, advisors de seguridad/rendimiento, RLS y Edge Functions de asistencia/QR/refrigerio, PWA/manifest, rutas enlazadas vs. reales, responsive 320-375px. Encontró y corrigió 1 bug real: el atajo "Mi carnet" del manifest apuntaba a `/carnet` (no existe) en vez de `/perfil` — ya desplegado a producción. | `docs/reportes/chequeo_masivo_produccion_2026-11-07.md` |
| 2026-11-07 | **Chequeo masivo de staging** (`zr-staging`/`develop`), mismo alcance que el de producción, más verificación funcional de punta a punta del módulo Unidades/E-Learning con cuentas QA reales (recorrido, compuerta, materiales, bloques de texto, dudas, tareas, examen de certificación completo). Encontró y corrigió 1 bug real de RLS (la compuerta de la migración 185 no bloqueaba `content_items` directamente — migración 190, ver §8.1). Dejó documentados sin tocar código: falta de enlace a `/calificar` (decisión intencional de Fase 0, a confirmar si se retoma), una pregunta inapropiada en un examen de prueba (pendiente de que Pedro la borre), y dos migraciones (188/189) aplicadas directo a la base el 6-nov sin quedar como archivo en git (efecto neto ya es cero). | `docs/reportes/chequeo_masivo_staging_2026-11-07.md` |
| 2026-11-07 | Lista de pruebas manuales de Aula Virtual en staging (por rol, con criterio de "no desplegar hasta marcar todo") + tareas pendientes de Sprint 0 y decisiones abiertas para la semana, armada para el trabajo del sábado. | `docs/reportes/SAB_7_NOV.md` |
| 2026-11-07 | Ronda de UX del coordinador sobre Aula Virtual: staff entra a Unidades como sí mismo, estética "Recorrido" en la vista de lectura del profesor, botón "Ver" en cada ítem de la unidad (ver §8.6). | — |
| 2026-11-07 | Tres ajustes a Notas de Dirección Académica pedidos directo por el coordinador, dos rondas sobre lo visto en vivo: reordenar columnas con drag-and-drop, historial de evaluaciones por sesión, formato de nota manual, barra lateral colapsable, color de scrollbars (ver §8.7). | — |
| 2026-11-07 | **Incidente en vivo (sábado de arranque):** PTMA-2026-III no tenía clase de hoy ni aparecía en `/qr` — a la cohorte nunca se le inició el módulo ya asignado. Corregido directo en `zr-prod` (dato, sin migración). Ver §8.8. | — |
| 2026-11-07 | **Incidente en vivo:** abrir el feedback de módulo (último sábado de Instrumentación automotriz en PTMA-2026-II) no mandaba push — nunca se había construido ese trigger. Se construyó, se probó en `zr-staging` y se aplicó a `zr-prod` (migración 192); se re-disparó el push real de hoy. Ver §8.8. | `supabase/migrations/192_push_feedback_macro_abierto.sql` |
| 2026-11-07 | Se agregó este apartado (§14.1) y la regla §12.1bis en `docs/26_...`, a pedido de Pedro, para que el historial de sesiones quedara dentro del documento maestro. | — |
| 2026-11-07 | **Reconciliación de `CLAUDE.md` y `docs/26_...`** (este mismo cambio): se detectó que ambos archivos se habían separado y se fusionó todo en `CLAUDE.md`, que queda como única fuente de verdad desde ahora. `docs/26_...` se dejó como histórico, con una nota al inicio que redirige aquí. | — |
| 2026-11-07 | Checklist de campos al descargar planillas (pedido de Dirección Académica): al bajar la planilla —masiva o individual— se elige qué datos salen impresos, todo marcado por defecto. Ver §8.9. Desplegado a staging y producción. | — (cambios en §8.9) |
| 2026-11-07 | **Revertido de `zr-prod`** el módulo completo de Unidades/Aula Virtual: nunca debió mergearse a producción (solo estaba validado en staging). Se restauraron las 4 entradas visibles (menú estudiante/profesor, botones de Mi módulo/Inicio) a "Material", y se limpiaron 3 enlaces secundarios (atajo de Dirección, enlace del profesor, botón volver de Exámenes). Dos hotfixes directos a `main`, sin tocar datos ni migraciones (las tablas del Aula ni existían en la base de prod). | — |
| 2026-11-07 | **Fix en staging:** Dirección Académica/super_admin perdían su propio menú (Panel, Asistencia, Personal, Cohortes, Notas académicas...) al entrar a Unidades como ellos mismos -- la barra lateral seguía siendo la reducida del profesor. Nuevo `lib/nav-direccion.ts` con su menú propio; ahora lo conservan completo, con "Unidades" resaltado. | `lib/nav-direccion.ts` |
| 2026-11-07 | **Fix en staging:** Dirección/super_admin no podían abrir el examen de otro profesor desde "Ver" (p. ej. certificación "sixeven 1") -- un filtro `.eq('teacher_id', user.id)` de más en el cliente los bloqueaba antes de llegar a la RLS, que ya se los permitía. Se quitó el filtro. | — |
| 2026-11-07 | **#3b cerrado (H.33, fusión Unidades → Notas)**, explicado por Pedro vía el coordinador: el examen/tarea digital, al crearse dentro de la unidad, ya es la evaluación en Notas -- sin registrarla aparte. Migración 193 (triggers + backfill, incluido el tope `least()` para un dato de prueba fuera de escala) + campo de % en las pantallas de crear examen/tarea + modal de confirmación. Solo en staging. Ver §8.6 #3b. | `supabase/migrations/193_fusion_examenes_tareas_notas.sql` |
| 2026-11-07 | **Bug reportado por el coordinador:** super_admin devuelto al panel al tocar "Certificación", "Crear examen nuevo" o agregar material, dentro de Unidades. Primer diagnóstico (chequeo de rol endurecido en los layouts) resultó equivocado -- el coordinador mandó un video reproduciendo el bug con ese fix ya desplegado. Analizando el video fotograma a fotograma se encontró la causa real: `proxy.ts` seguía exigiendo la cookie de "vista de recorrido" para que Dirección/super_admin entraran a `/crear-examen` y `/contenido-docente`, sin reflejar el fix de #1 (entrar como ellos mismos). Corregido. Ver §8.6bis. | — |
| 2026-11-07 | **#4 construido** (banner editable de la unidad): imagen propia o uno de 5 colores oscuros, y aspecto moderno/clásico por unidad -- a pedido explícito, después de haberlo dejado fuera de alcance al inicio del día. Migración 194 + bucket público `banners-unidad`. Ver §8.6 #4. Solo en staging. | `supabase/migrations/194_banner_unidad_personalizable.sql` |
| 2026-11-07 | **#4, ronda 2**: se quitó "aspecto" (migración 195), se agregó posición de imagen y comprimidor reutilizado, el color ahora también tiñe botones/contornos (acento), y "Ver" examen ya no va al constructor sino a una pantalla nueva (lista de estudiantes → corregir redacciones por intento, adaptando la cola `/calificar` que ya existía). Bug encontrado y corregido en el camino: `grade-answer` no dejaba calificar a `direccion_academica`. Ver §8.6 #4. Solo en staging. | `supabase/migrations/195_banner_unidad_ajustes.sql` |
| 2026-11-07 | **Bug reportado por el coordinador (video):** la selección de programa/módulo se perdía sola a mitad de trabajo, sin ningún clic, y mandaba de vuelta a elegir módulo. Analizado fotograma a fotograma -- causa exacta no confirmada (candidato: `use-recargar-al-volver.ts`, recarga la página tras 60s+ oculta). Corregido lo que sí se pudo con certeza: `ContextoDocente` ahora guarda la elección en `sessionStorage` y la restaura si se remonta. Ver §8.6ter. | — |
| 2026-11-07 | **Bug reportado por el coordinador (captura):** "No se pudo guardar" al calificar una redacción como super_admin. Causa confirmada por logs: `exam_answers.graded_by` (y otras 6 columnas iguales) referenciaban `teachers(id)` -- tabla de solo 3 filas, sin super_admin/Dirección. Migración 196: las 7 se relajan a `profiles(id)`; se dejaron intactas `cohorts.teacher_id`/`class_sessions.teacher_id`/`teacher_module_assignments.teacher_id`, que sí son "el profesor asignado de verdad". Ver §8.6quater. | `supabase/migrations/196_fks_graded_by_a_profiles.sql` |
| 2026-11-07 | **Ronda 3 del #4** (color a fondo, mismo día): el color de acento ahora tiñe TODOS los botones y contornos de `unidades-docente/[unitId]`, no solo el banner y el recorrido. **Responsive, 3 bugs reales encontrados y corregidos:** el modo edición no tenía padding de página (botón "Listo" pegado al borde, tapado por la campanita); `pt-14` no sumaba `env(safe-area-inset-top)` (bug en celulares con notch, corregido en 7 pantallas); el FAB "Editar unidad" no tenía `z-index` ni margen consciente del área segura inferior (quedaba tapado por la barra flotante en celulares con home indicator grande). Ver §8.6 #4, ronda 3. | — |
| 2026-11-07 | **Eliminar/renombrar unidades** (pedido explícito: "si quiero eliminar inglés 1"), en `/unidades-docente`. Renombrar es directo; eliminar muestra antes un resumen de qué hay dentro (material/examen enlazado no se borra, tareas con entregas sí se pierden, bloques de texto se borran, dudas quedan sin unidad). Falta de RLS encontrada y corregida en el camino: el bucket `tareas` no tenía NINGUNA política de DELETE -- los archivos de entregas se habrían quedado huérfanos en Storage para siempre. Borrado hecho con un RPC atómico (`fn_eliminar_unidad`, `security definer`, valida `is_staff()` él mismo). Ver §8.10. | `supabase/migrations/197_borrar_entregas_y_unidades.sql` |
| 2026-11-07 | **Separación de Notas y Material por cohorte** cuando dos cohortes comparten módulo (bug reportado por Dirección Académica/Pedro) -- `manual_exam_definitions` no tenía `cohort_id`, y la vista del estudiante en Material no filtraba por cohorte. Ver §8.11. | `supabase/migrations/198_separar_notas_manuales_por_cohorte.sql` |
| 2026-11-07 | **Ronda larga de correcciones de Unidades** sobre una grabación de prueba completa (profesor + estudiante) que Pedro y el coordinador transcribieron: RLS que bloqueaba al profesor subir su propio banner (causa de "new row violates row level security policy" en casi todo el editor), 3 tonalidades por color de banner, se quitó "agregar examen ya creado", módulo/programa dejan de mostrarse como selector al crear examen desde una unidad, limpieza de evaluaciones huérfanas al borrar examen/tarea (bug del "ya hay 100% ocupado"), certificación/tarea no pueden valer 0%, íconos por tipo real de material, el "bucle" al tocar material pendiente ahora explica por qué en vez de devolver a ciegas, reordenar con flechas, compresión en la entrega de tarea del estudiante, visor de entrega dentro de la app para el profesor (en vez de forzar descarga), decimales en la nota de tarea del estudiante, botón "agregar a mi calendario" en la tarea, y el padding que le faltaba por completo a `/unidades-docente`. Ver §8.12. Solo en staging. | `supabase/migrations/199_fixes_reunion_unidades.sql` |
| 2026-11-08 | **Cierre de los 2 pendientes de §8.12**: fecha propia del examen (`opens_at`/`closes_at`, ya existían en la base pero sin UI ni validación de servidor -- ahora bloquean de verdad vía `fn_exam_attempt_prepare`) e insignia de calendario en el inicio cuando hay algo próximo. Todo lo de §8.12 (migraciones 199 y 200) se commiteó y se pusheó a `develop` -- desplegado a `zr-staging`, no a `zr-prod`. | `supabase/migrations/200_exam_opens_closes_server_check.sql` |
| 2026-11-08 | **Limpieza de datos de prueba en Notas** (pedida por el coordinador, solo staging) y **3 pendientes del backlog de E-Learning**: Word (.docx) ya se abre dentro de la app (mammoth + DOMPurify), importación masiva de preguntas desde Word/Excel/CSV con pantalla de revisión obligatoria antes de agregar nada, y YouTube embed reutilizando `content_items.type='enlace'`/`external_url` que ya existían sin usarse. PowerPoint se queda en pestaña externa (decisión explícita, pendiente de si se paga un conversor). Ver §8.13. Nota de seguridad: `xlsx` se instaló desde el CDN de SheetJS, no de npm (la de npm tiene una vulnerabilidad sin parche). | — |
| 2026-11-08 | **3 bugs reales probando lo de arriba**: crear tarea fallaba por un valor de notificación que nunca se agregó al check de la migración 199; las flechas de reordenar no hacían nada (choque con el UNIQUE de order_index al intercambiar en paralelo); subir una imagen la dejaba en negro (bug de color/HDR del navegador, sin error visible) -- ahora se detecta y se sube el original sin comprimir en vez de la versión negra. Ver §8.14. | `supabase/migrations/201_notifications_tipos_tarea.sql` |
| 2026-11-08 | **Arrastrar de verdad para reordenar** (pedido explícito, mismo día que las flechas): `@dnd-kit` con "mantener presionado" (delay 200ms) antes de que el arrastre empiece, para no chocar con el scroll normal. Las flechas se quedan como respaldo. Ver §8.14. | — |
| 2026-11-08 | **2ª vuelta del bug de imagen en negro**: el coordinador precisó que solo pasa con fotos tomadas directo con la cámara, no con capturas de pantalla ni descargadas -- confirma que es el patrón de JPEGs de gama ancha/HDR. El primer intento (detectar negro y usar el original) no alcanzaba porque el umbral era muy estricto. Ahora además se reintenta la decodificación con `colorSpaceConversion: 'none'`, que puede arreglar el render en vez de solo detectarlo. Sigue siendo una red de seguridad -- pendiente confirmar con una foto real si queda algún caso. Ver §8.14. | — |
| 2026-11-08 | **3ª vuelta, causa confirmada**: el coordinador mandó la foto real -- perfil de color "Display P3 Gamut with sRGB Transfer" extraído con PIL fuera de la app. Probado en el navegador embebido (los 3 métodos de decodificación funcionaron ahí, no reproducible en este entorno), se atacó la causa de raíz: `lib/comprimir.ts` ahora quita el segmento ICC_PROFILE de un JPEG antes de decodificarlo, en vez de solo reintentar rutas distintas. Ver §8.14. | — |
| 2026-11-08 | **Ronda de prueba en vivo del estudiante**: `exams.unit_id` nunca se guardaba al crear un examen desde una unidad (por eso no entraba al calendario, aunque la tarea sí) -- corregido y rellenado lo que ya existía; el acceso "Material" del inicio y el botón "Ver" de notificaciones de material llevaban a la pantalla vieja (`/contenido`) en vez de Aula Virtual; acercar/alejar propio en el visor de imagen/PDF (la app desactiva el pellizco nativo a propósito en toda la app); investigado sin hallazgo real si faltaban cambios de Notas entre prod y staging (no se encontró ninguno); explicado dónde vive la nota mínima de aprobación (`system_config`, copiada una sola vez al matricular). Ver §8.15. | `supabase/migrations/202_backfill_exams_unit_id.sql` |
| 2026-11-08 | **Correcciones al zoom (fijo en pantalla, en todos los documentos, pellizco con 2 dedos), "agregar a mi calendario" en Android (Google Calendar en vez de descargar un archivo), tutorial desactualizado (texto del paso de "Accesos" y 2 pasos nuevos del profesor). Explicado el flujo real de aprobación de material/examen y por qué `material_progress` ya marcaba cosas como vistas (la cuenta de prueba sí las había abierto antes hoy, no fue nada marcado a mano). Ver §8.16. | — |
| 2026-11-08 | **Causa real de los exámenes sin publicar: no había acceso al listado de exámenes desde el menú del profesor.** Nueva pestaña "Exámenes"; esa pantalla ya no deja crear un examen nuevo (solo ver/editar/publicar/borrar -- crear sigue siendo solo desde Aula Virtual); nuevo interruptor "Publicar de una vez" (por defecto) / "Guardar como borrador" al crear un examen. Ver §8.17. | — |
| 2026-11-08 | **Certificación vs. práctica + bucle de examen + checks + gating de materiales.** Certificación oculta intentos/espera y fuerza 1 intento/0h en servidor; mensaje de intentos agotados distinto para certificación ("Ya has presentado este examen."); corregido el bucle real de `/examenes` sin acceso de menú en 5 sitios (`router.replace` a `/unidades`); se agregó acceso real a `/examenes` (botón "Mis exámenes" en `/unidades`, `BotonVolver` en la propia pantalla) en vez de eliminarla; checks de completado agregados para examen/tarea (antes solo material); confirmado sin cambios que el gating de materiales obligatorios antes de certificación (por fecha y por completitud) ya cubre el caso descrito por el coordinador. Bug responsive real encontrado al probar: el botón "Mis exámenes" partía el párrafo de `Encabezado` palabra por línea en móvil -- corregido en el componente compartido (`flex-col` → `sm:flex-row`), afecta a todas las pantallas que usan `accion`. Ver §8.18. | — |
| 2026-11-08 | **Pellizco con dos dedos: no funcionaba de verdad, solo los botones +/-.** Causa: los contenedores de imagen/PDF/Word no declaraban `touch-action` -- el navegador podía quedarse con el gesto de dos dedos antes de que el `touchmove` de `usePinchZoom` corriera. Agregado `touch-pan-x touch-pan-y` a los tres; corregido también un bug menor (distancia inicial 0 se descartaba por ser falsy). Ver §8.18. | — |
| 2026-11-08 | **El fix de `touch-action` del pellizco NO bastó (confirmado en vivo por el coordinador) -- cambio de estrategia: zoom NATIVO del navegador, solo en las 3 rutas del visor de material** (un `layout.tsx` propio por ruta con su propio `export const viewport`, reemplazando al de la raíz solo ahí), en vez de seguir afinando el gesto hecho a mano (que se retiró). Verificado con el `<meta viewport>` real en cada ruta. De paso, la etiqueta "Obligatorio (toca para quitar)" se superponía con "Quitar" (`Etiqueta` con `whitespace-nowrap`) -- corregido y, en una segunda vuelta pedida por el coordinador, reducido a una etiqueta chiquita apilada debajo de "Quitar" en vez de una fila ancha. Ver §8.18. | — |
| 2026-11-08 | **Rediseño completo de la tarjeta de cada ítem de unidad** (3ª vuelta sobre el mismo punto: icono+asa arriba, título a todo el ancho en su propia fila, botones "Quitar"/"Obligatorio-Opcional" (con el texto completo de vuelta) al final; flechitas de subir/bajar eliminadas -- `moverItem()` y su ícono, código muerto, se borraron). **Bug real encontrado con un chequeo automatizado de desborde horizontal a 320px** (ancho de un iPhone viejo): dos `<select>` en fila `flex` sin `min-w-0` desbordaban la pantalla -- un `<select>` nativo no se encoge por su opción más larga sin esa clase, a diferencia de un `<div>`. Corregidos los 2 encontrados; revisados los otros 13 `<select>` de la app, ninguno más en riesgo. Ver §8.18. | — |
| 2026-11-08 | **Chequeo masivo de `zr-staging`** (pedido explícito, antes de la reunión del lunes 9-nov con el profesor de inglés): 4 cuentas QA, responsive en 320/768/1440px con chequeo automatizado de desborde horizontal, funcional en estudiante/profesor/dirección/super_admin. Sin hallazgos nuevos más allá de los 3 ya corregidos esta misma noche (zoom, etiqueta Obligatorio, los 2 `<select>`). Contraseñas QA repuestas a aleatorias desconocidas al terminar. Ver §8.19. | `docs/reportes/chequeo_masivo_2026-11-08.md`, `docs/reportes/cambios_2026-11-06_a_2026-11-08.md` |
| 2026-11-08 | **Subir un video grande fallaba** ("The object exceeded the maximum allowed size") -- el bucket `contenido` no tenía `file_size_limit` propio. Migración 204: subido a 500MB. El video no se comprime en el navegador (no es viable rápido); el límite de bucket era la parte real que bloqueaba. Ver §8.20. | — |
| 2026-11-08 | **Guardar examen como borrador bloqueado por el tope de 100%** -- corregido guardando `weight:0` mientras sea borrador. **Borrar un examen no lo quitaba de Notas si ya tenía nota** -- corregido en `delete-exams`, ahora borra también `manual_exam_scores`/`manual_exam_definitions`. **Un borrador seguía apareciendo como columna en Notas** -- corregido en las 3 pantallas de Notas, filtrando por el estado real del examen de origen. Limpiada a mano una fila huérfana real que quedó de antes del fix de borrado. Ver §8.21. | — |
| 2026-11-08 | **El profesor no veía si administración aprobó/rechazó su material, ni por qué** -- agregada etiqueta de estado (Aprobado/En espera/Rechazado, tocable para ver el motivo) junto a cada material en `unidades-docente/[unitId]` (editar y lectura) + notificación push real al aprobar/rechazar (migración 205). Ver §8.22. | — |
| 2026-11-13 | **Revisión masiva + reunión del 9-nov.** Causa de "solo funciona en PTMA-II módulo 2": subida desde unidad fallaba en silencio (orden por conteo + cohorte/módulo del selector) y regla de producto del profesor (migr. 158). Corregidos `/examenes-academicos`, `/crear-examen`, `delete-exams`, tope de nota de tarea, aviso de cohorte sin módulo; Google Drive para video/audio; estudiante de prueba V-90000004; `develop` reparado (Electude) y CI en verde (build). Ver §8.23. | `docs/reportes/revision_masiva_2026-11-13.md` |
| 2026-11-13 | Agregar módulos nuevos desde `/modulos` (dirección/super_admin) y profesor puede preparar módulos futuros (migr. 206 aplicada a mano en staging). Ver §8.24. | `supabase/migrations/206_profesor_prepara_modulos_futuros.sql` |
| 2026-11-14 | Reunión del 14-nov sobre Unidades (4 audios): botón flotante Guardar cambios, enlaces cualquiera + pantalla completa, video vertical, borrar desde Notas borra en Unidades, examen sin % libre → borrador. Ver §8.25. | — |
| 2026-11-14 | Segunda ronda de la reunión: plantillas de unidad y examen (migr. 207), `/modulos` tipo→programa, fotos por enlace (Google Fotos), descripción en material. Ver §8.26. | `supabase/migrations/207_plantillas_unidad_examen.sql` |
| 2026-11-14 | Estudiante veía todo bloqueado en el módulo actual (calendario vs módulo actual, material de otra cohorte en unidad compartida) y selector de módulos cursados en /unidades. Migr. 208 y 209. Ver §8.27. | `supabase/migrations/208_estudiante_ve_modulos_cursados.sql`, `209_modulos_cursados_incluye_actual.sql` |
| 2026-11-15 | Cambios del coordinador por audio: remedial en certificación, aviso al profesor de exámenes por corregir (migr. 210). Ver §8.28. | `supabase/migrations/210_remedial_certificacion_y_aviso_correccion.sql` |
| 2026-11-17 | Versión 1.49: roles Dirección/Administración, 5 notificaciones nuevas (migr. 213), fondo granulado, campanita animada, versión central y regla de subirla en cada cambio; anotado el modo sin conexión. Ver §8.29 y §8.30. | `supabase/migrations/213_notificaciones_faltantes.sql` |
| 2026-11-18 | v1.54-1.55: Mi módulo/Malla/Dudas con el estilo nuevo; Dirección ve Dudas; Feedback más limpio; panel de Monitoreo del super admin (migr. 214). Ver §8.31. | `supabase/migrations/214_metricas_app_super_admin.sql` |
| 2026-11-15 | Nota base al entregar un examen, pantalla de cero + "Apelar nota" al salir, y pestañas de unidades solo del módulo abierto. Ver §8.28. | — |
| 2026-11-18 | Pruebas del profesor Arjona: id null al guardar preguntas, hora desplazada 4 h, certificación trabada por material sin aprobar (migr. 215), mensaje claro ante conexión lenta. Ver §8.31. | `supabase/migrations/215_obligatorios_solo_material_visible.sql` |
| 2026-11-18 | v1.57: salones por sede y por sábado (migr. 216), calendario con vistas Mes/Lista y botón flotante, marca de agua con el logo, PowerPoint → PDF con CloudConvert. Ver §8.32. | `supabase/migrations/216_salones_por_sede_y_sabado.sql` |
| 2026-11-19 | v1.62 revierte el QR; v1.63 revisión masiva: Dirección puede escanear, margen con muesca en 54 pantallas, rendimiento de RLS e índices (migr. 220-221); v1.64 recorrido con clics por rol: semana del módulo, "Lo que te espera" para profesor y Dirección; v1.65 flujo real de un módulo completo: examen con pantalla previa, tareas de módulos cursados (migr. 222), certificación aprobada, rendimiento; v1.69 cierre de notas también para exámenes; v1.70 Inglés virtual en paralelo (migr. 223-224), "Usar en otro corte", estudio para unificar pantallas. Ver §8.33. | `supabase/migrations/221_rendimiento_rls_e_indices.sql` |
| 2026-11-19 | **Investigación (solo lectura, nada aplicado):** cómo pasar develop/staging a main/prod sin perder datos: orden real de migraciones vs. por número (riesgo con `fn_exam_attempt_prepare`), backfill del Material de producción hacia Unidades (10 archivos), tutorial con ids nuevos (los estudiantes ya "vieron" `estudiante-aula`), Inglés Técnico en paralelo, plan por fases y decisiones pendientes. | `docs/reportes/plan_paso_a_produccion_2026-11-19.md` |
| 2026-11-19 | **Tutorial "Actualizaciones de la app"** para Unidades (v1.66): portada de novedades, progreso Paso X de N, Atrás, pasos que abren cosas solos (`clic`/`prefijo`) y recorrido completo de Unidades para estudiante (20 pasos) y profesor (19). Ver §8.32. | — |
| 2026-11-19 | Prueba en pantalla del tutorial de Unidades con cuentas de staging (estudiante y profesor): recorrido completo OK; el tour ahora elige solo el primer módulo del profesor (v1.67). Ver §8.32. | — |
| 2026-11-19 | Tutorial de Unidades para Dirección Académica (v1.68): recorrido propio en el layout de profesor + paso de aviso en el panel. Ver §8.32. | — |
| 2026-11-19 | v1.71: unificación de pantallas A a E (Mi módulo con pestañas para profesor y estudiante, ficha del corte para Dirección con calendario editable, Ver material dentro de la app, barras de 5; migr. 225-226) y tutorial actualizado. Ver §8.33. | `supabase/migrations/225_calendario_estudiante_todos_sus_modulos.sql`, `226_direccion_edita_calendario_modulos.sql` |
| 2026-11-20 | v1.72: filtro de asistencia por módulo, cobertura dentro de la ficha del corte (se quitó el profesor heredado de Programas), Personal por rol y vista de recorrido del estudiante acotada al corte. Ver §8.33. | — |
| 2026-11-20 | v1.73: ficha del corte a dos columnas en PC y Cobertura fuera del menú. Ver §8.33. | — |
| 2026-11-20 | v1.74: salones por día en calendario de mes dentro de la ficha del corte y accesos arriba. Ver §8.33. | — |
| 2026-11-20 | v1.75: selector de módulo y pestañas de Mi módulo con el estilo de la app. Ver §8.33. | — |
| 2026-11-20 | v1.76: datos editables del corte (super admin) en su ficha. Ver §8.33. | — |
| 2026-11-20 | v1.77: la barra del teléfono de Dirección Académica cambia Asistencia por Programas (Asistencia sigue en el panel y el menú ☰). | — |
| 2026-11-20 | v1.78: rendimiento (sin zod, QR y escáner bajo demanda) y sensación de app. Comparación main vs develop: no falta nada de producción en develop. Ver §8.33. | — |
| 2026-11-20 | v1.79: pruebas de escenarios por rol (migr. 227: profesor solo escribe en sus módulos), ficha responsive, vista de recorrido del estudiante, pestañas y campanita livianas. Ver §8.33 y el informe nocturno. | `supabase/migrations/227_profesor_escribe_solo_sus_modulos.sql` |
| 2026-11-20 | v1.80: migr. 228 (intento solo en examen visible), aviso de módulo sin profesor en Programas, textos más cortos. Informe completo de la noche. | `docs/reportes/informe_nocturno_2026-11-20.md`, `supabase/migrations/228_intento_solo_en_examen_visible.sql` |
| 2026-11-20 | v1.81: Administración no cambia notas (migr. 229 + 3 Edge Functions); enviar_notas suma % por corte. | `supabase/migrations/229_administracion_no_cambia_notas.sql` |
| 2026-11-20 | v1.82: evaluación LMS/UX/visual con 3 revisores; compuerta por corte y sin huecos (migr. 230), apelaciones con acceso y por módulo (231), textos, contraste y adaptabilidad. | `docs/reportes/evaluacion_lms_ux_visual_2026-11-20.md`, migraciones 230 y 231 |
| 2026-11-20 | v1.83: decisiones del coordinador (migr. 232): traslado de corte copia notas, otra oportunidad/prórroga por estudiante, auto-aprobación del material del profesor asignado, remedial sin caso imposible, notas provisionales, "Mi avance", retiro de /reportes y /sesiones. | `supabase/migrations/232_decisiones_20nov_traslado_prorroga_autoaprobar.sql` |
| 2026-11-20 | v1.84: calendario general parte 1 (migr. 233): horario estructurado, excepciones, función de la semana y pantalla `/calendario-general` con choques. | `docs/reportes/propuesta_calendario_general_2026-11-20.md`, `supabase/migrations/233_calendario_general_horario_y_excepciones.sql` |
| 2026-11-20 | v1.85: calendario general parte 2 — mover clases con resumen previo y avisos (migr. 234), calendario del estudiante/profesor con clases movidas (234b), sesión de asistencia según el calendario (235). | `supabase/migrations/234_mover_clases.sql`, `235_sesion_del_dia_segun_calendario.sql` |
| 2026-11-20 | v1.91: Dirección Académica edita los datos y el horario del corte. | — |
| 2026-11-20 | v1.90: cursos cortos como programa de un solo módulo (migr. 237-238) y horario estructurado en cortes nuevos (239); prueba completa por rol. | `supabase/migrations/237_cursos_como_programa_de_un_modulo.sql`, `239_horario_estructurado_en_cortes_nuevos.sql` |
| 2026-11-20 | v1.89: cursos cortos (migr. 236) en Planificación. | `supabase/migrations/236_cursos_cortos.sql` |
| 2026-11-20 | v1.88: vista Planificación (tipo hoja de Dirección) dentro del calendario general. | — |
| 2026-11-20 | v1.87: calendario general parte 3 — arrastrar una clase en la semana abre Mover con el destino puesto y el resumen calculado. | — |
| 2026-11-20 | **Investigación v2 del paso a producción (solo lectura, nada aplicado):** comparación objeto por objeto de `zr-prod` vs `zr-staging` (tablas, funciones, políticas, disparadores, crons, buckets), orden real de 66 migraciones + 3 sin registro (027 que producción nunca aplicó, 204 y 206 aplicadas a mano), traslado de Material a Unidades probado como estudiante de cada corte (con transacción que se deshace), error vigente de `enviar_notas` en producción, staging llamando a producción en `fn_generar_caso_del_dia`. v1.92. | `docs/reportes/plan_paso_a_produccion_2026-11-20.md` |
| 2026-11-20 | v1.93: un solo selector de rango (Semana · Mes · Trimestre · Semestre · Año) con una barra de navegación ‹ › compartida por las 5 vistas, nueva vista Mes (cuadrícula calendario, día con nombres en computadora/puntos en teléfono, tocar el día abre la lista de sus clases) y Planificación ya no tiene sus propios botones (ahora la controla el selector único) — probado en 1440 y 375px, sin desborde horizontal en ninguna vista. Ver §8.33. | — |
| 2026-11-20 | Respuestas del coordinador al plan de paso a producción (audio): cada corte ve solo su material (requiere `units.cohort_id` antes del paso), ensayo local aprobado, CloudConvert gratis con límite diario, PTMA-III sí tiene profesor en producción. Hallado: en producción el tope de 100 % y `enviar_notas` suman todos los cortes, PTMA-III no puede registrar evaluaciones en Introducción. v1.94. | `docs/reportes/plan_paso_a_produccion_2026-11-20.md` |
| 2026-11-21 | **Ensayo del paso a producción en copia local de `zr-prod`** (Docker, borrada al terminar): las 64 migraciones entran sin errores, conteos y notas idénticos, traslado del material 3 unidades/10 enlaces, PTMA-III ya puede registrar % en Introducción. Hallado roto hoy en producción: aviso de refrigerio (41 fallos) y "Devolver notas" (`'push'` sin cast a `notification_channel`). v1.95. | `docs/reportes/ensayo_paso_a_produccion_2026-11-21.md` |
| 2026-11-21 | v1.96: unidades por corte (migr. 241, cada corte ve solo sus unidades y su material) y arreglo del aviso de refrigerio y "Devolver notas" (migr. 240), solo en staging; traslado del material por corte en el plan. Ver §8.29bis. | `supabase/migrations/240_fix_canal_push_refrigerio_y_devolver_notas.sql`, `241_unidades_por_corte.sql` |
| 2026-11-21 | v1.97: **primer chequeo total de staging** (regla §12.10, agregada hoy): 4 perfiles × teléfono y PC, 96 cargas de pantalla sin desbordes ni errores de consola; corregidos el texto del carnet sin QR (el secreto del QR del carnet nunca se guarda, también en producción), el nombre accesible de la foto de perfil y el selector de rango del calendario general en el teléfono. | `docs/reportes/chequeo_total_staging_2026-11-21.md` |
| 2026-11-21 | v1.98: el carnet del estudiante deja de tener QR (decisión del coordinador): la asistencia se marca solo escaneando el QR de administración. Tutorial del carnet actualizado. | — |
| 2026-11-21 | v1.99: pantalla de "actualización obligatoria" con animación antes del tutorial, y tutorial sin "Omitir" con lectura mínima por paso. Ver §8.29ter. | — |
| 2026-11-21 | **v2.00: PASO A PRODUCCIÓN.** Respaldo completo, ensayo repetido sobre el respaldo (67 migraciones, app recorrida por perfil en la copia), comparación con staging (migr. 242 para alinear una política cambiada a mano), aplicación en `zr-prod`, traslado del material, 5 Edge Functions y `main` = `develop`. Producción quedó idéntica al ensayo. Ver §8.29quater. | `docs/reportes/paso_a_produccion_2026-11-21.md` |
| 2026-11-21 | v2.01 (staging y producción): en Inicio, el sábado, una sola tarjeta de asistencia (antes salía repetida); en Unidades el nombre del módulo se ve aunque el estudiante tenga uno solo (PTMA-III). Migr. 243 (`v_exam_best_score` con `security_invoker`). | `supabase/migrations/243_v_exam_best_score_security_invoker.sql` |
| 2026-12-07 | Actualización de `AGENTS.md` con el Protocolo de Equipo Multi-Agente (Agente 1 Builder Principal — Gemini 4 Neon High; Agente 2 Auditor QA y Especialista UI/UX — Claude Sonnet 5.5 / Opus 5.5) respetando la jerarquía de `CLAUDE.md`, más sincronización de referencias en §12.1 y §12.2. | `AGENTS.md` |
| 2026-12-08 | Actualización de `AGENTS.md` con el bloque obligatorio `PROMPT PARA AGENTE 2` al cierre del Agente 1 y el Protocolo de Cierre y Despliegue en 4 pasos del Agente 2 (QA/UI-UX → `npm run build` → Staging `develop` → gate obligatorio antes de Producción `main`), más sincronización de referencia en §12.2 de `CLAUDE.md`. | `AGENTS.md` |
| 2026-12-08 | **v2.02 (`develop`, construido por Agente 1 y auditado/pulido por Agente 2):** (1) subida segura de PDF en móviles (`mimeDeArchivo`/`esPdfArchivo`, validación `content.max_size_mb`, `upsert` solo en `contenido` para respetar RLS de `tareas`, compresión previa en tareas) y nuevo `VisorPdf` progresivo con worker local `/pdf.worker.min.mjs`, virtualización/reciclaje de `<canvas>` anti-OOM en iOS Safari sin condiciones de carrera al hacer zoom (corrige crash real con `Manual OEM` de 14.3 MB), zoom 100–300 % (botones, doble toque, pellizco 2 dedos activo también en vista ampliada y conservación de página al ampliar) y vista ampliada Liquid Glass uniforme en PDF, imágenes y Word; (2) caché en memoria de URLs firmadas y conversiones PPTX (`lib/material-cache.ts`, con limpieza al reemplazar/eliminar) y apertura interna controlada en `/material`, `/contenido`, `/contenido-docente` y vista previa docente; (3) acceso offline real (`public/sw.js` `zr-app-v3` separando documentos HTML de payloads RSC y sin cachear `/login`, blindaje de `app/(app)/layout.tsx` y `useTour` sin expulsión ni falso tour offline y con reconexión automática, más respaldo local en Inicio/Unidades/Material). Actualizada en §12.10 y `AGENTS.md` la regla de que los chequeos masivos/totales son exclusivos del Agente 2. Ver §8.34. | `AGENTS.md` (y cambios en §8.34 / §12.10) |
| 2026-12-08 | **v2.03 — Paso a Producción (`main` / `zr-prod`) + Chequeo total en Staging y Producción (Agente 2, §12.10):** aplicadas en `zr-prod` las migraciones `244` y `245` (conteos antes/después 100 % idénticos), unificada y redesplegada `checkin-session` en `zr-staging` (v4) y `zr-prod` (v8) conservando la validación `no_solvente`, y mergeado `develop → main`. Chequeo total en `zr-staging` sobre los **7 perfiles** (173 cargas en 320, 360 y 1440 px: 0 desbordes, 0 errores de consola, 0 errores 5xx; probado en vivo `VisorPdf` con zoom/vista ampliada y lectura offline real con `setOffline(true)`). Chequeo total en `zr-prod` (assets v2.02/v2.03, `sw.js` `zr-app-v3`, `/pdf.worker.min.mjs`, 21 rutas protegidas, 14 crons, 18 Edge Functions y simulación RLS de solo lectura en los perfiles reales sin tocar datos ni claves). Filtrado ruido externo de WebViews/cámara en `ReportarErrores.tsx`. | `docs/reportes/chequeo_total_staging_2026-12-08.md`, `docs/reportes/chequeo_total_produccion_2026-12-08.md` |
| 2026-12-08 | **v2.04 (`develop`, construido por Agente 1 y auditado/pulido por Agente 2):** (1) control opt-in de descarga por material (`content_items.allow_download`, desactivado por defecto) en `/contenido-docente`, `/unidades-docente/[unitId]`, `/material` (restringido a Dirección/`super_admin`), `/unidades/[unitId]/material/[itemId]` y `/contenido`; (2) cierre de Comunicados académicos N.11 (`246`, `246b` y `248` aplicadas en `zr-staging`, `app/comunicados/layout.tsx` con `<Marco>` por rol + Tour + gate de solvencia/roles en `proxy.ts`, `app/comunicados/page.tsx` Liquid Glass, `Campanita`, `lib/nav-direccion.ts` e Inicio manteniendo 5 botones en móvil); (3) verificación de coherencia para próximo pase a Producción (`v2.02`/`v2.03` ya en `main`/`zr-prod`, `v2.04` en `develop` con migraciones `246`, `246b`, `247` y `248` listas para cuando el usuario autorice el pase); (4) prototipo aislado de Casos sintéticos, Casos reales del día y Evaluación práctica digital (`247` + `248` en `zr-staging` sin fuga de respuestas de referencia a estudiante, `/practicas` y `/practicas/[caseId]` con 4 pasos sin nota, checklist 70 % con críticos sin promediar + defensa 30 % calculados en Postgres desde `system_config`). Tour actualizado en `lib/tour-pasos.ts`. Ver §8.35. | `supabase/migrations/246_comunicados_academicos.sql`, `246b_notifications_tipo_comunicado.sql`, `247_prototipo_casos_y_evaluacion_practica.sql`, `248_ajustes_qa_comunicados_y_practicas.sql` |
| 2026-12-09 | **v2.05 — Pase selectivo a Producción (`main` / `zr-prod`) + regla de retención del prototipo en Staging (Agente 2):** promovidos a `main` / `zr-prod` el control opt-in de descarga por material (`allow_download`) y Comunicados académicos N.11 (aplicadas en `zr-prod` las migraciones `246`, `246b` y `246c_ajustes_qa_comunicados.sql`), dejando retenido **exclusivamente en Staging (`develop` / `zr-staging`)** el prototipo de Casos sintéticos, Casos reales del día y Evaluación práctica digital (`247`, `248`, `app/(profesor)/practicas/**`). Documentada en `AGENTS.md` (Paso 4) y Anexo A1 #6 la regla permanente de preguntar siempre en futuros pases a Producción si ese prototipo sigue en Staging o se incluye. | `AGENTS.md`, `supabase/migrations/246c_ajustes_qa_comunicados.sql` |
| 2026-12-09 | **v2.06 (`develop`, construido por Agente 1 y auditado/pulido por Agente 2):** corregidos los selectores de «Historial de evaluaciones» en Notas (`components/ui/Select.tsx` portal `z-[70]` → `z-[120]` con Liquid Glass, `safe-area`, `min-w-0` anti-desborde y captura de `Escape` que no cierra el modal padre; `components/notas/RegistrarEvaluacion.tsx` filtro real por `cohortId` + `moduleId` sin mezclar cohortes del mismo programa ni mostrar cohortes ajenas al profesor, selector de módulos siempre operable con siglas, inclusión de `cohorts(name)`, preservación de `cohort_id: null` / `kind: 'tarea'` al editar evaluaciones compartidas de Aula Virtual y objetivos táctiles ≥ 44 px en 320–1440 px). Ver §8.36. | — |
| 2026-12-09 | Actualización de `AGENTS.md` y sincronización en `CLAUDE.md` (§12.2) con la **Matriz de Optimización de Tokens y Sub-Roles Operativos** (`Agente 1.1`–`1.4` y `Agente 2.1`–`2.3`), selección de sub-rol/modelo en `PROMPT PARA AGENTE 2` y regla de abrir hilo limpio al iniciar bloques grandes nuevos. | `AGENTS.md` |
| 2026-12-10 | **v2.07 (`develop`, Agente 1.2):** corregida relación ambigua de PostgREST en `components/notas/RegistrarEvaluacion.tsx` explicitando `cohorts!manual_exam_definitions_cohort_id_fkey(name)` en `COLUMNAS` (lo que restauró tanto el guardado como la carga del historial de evaluaciones que devolvía 0 por fallo silencioso), agregado manejo visible de errores en la carga inicial, corregido el plural `evaluaciones` (sin tilde) y añadidos botones prominentes «Crear evaluaciones» y «Modificar evaluaciones» con contador y encabezados claros en la pantalla. | — |
| 2026-12-12 | **v2.08 (`develop`, Agente 1.2):** mejorada la confirmación visual al escanear refrigerio en `app/(app)/refrigerio/page.tsx` con el nuevo componente `components/refrigerio/TicketRefrigerio.tsx` (ticket flotante estilo Liquid Glass con animación de entrada y brillo, sello «Ticket aprobado», nombre del estudiante, fecha/hora en `America/Caracas`, código de barras decorativo SVG y cierre manual cómodo sin auto-redirección apresurada), manteniendo intactos el flujo de asistencia y los estados de error/duplicado. | — |
| 2026-12-12 | **v2.09 (`develop`, Agente 1.3):** (1) **Comunicados flotantes estilo libro Liquid Glass + historial:** nuevo `components/comunicados/ComunicadosLibroModal.tsx` montado para estudiantes y profesores cuando tienen comunicados sin leer (pila estilo boletín institucional, swipe/flechas con indicación gestual, contador `Página X de N`, cierre habilitado únicamente al completar el recorrido marcando lectura) y botón «Historial de comunicados» en `Campanita.tsx`; (2) **Refrigerio para personal de la academia y profesores + vista en ZR Coffee:** migración `249_refrigerio_personal_y_reportes_zr_coffee.sql` aplicada en `zr-staging` (`staff_snack_claims` con `UNIQUE (profile_id, claim_date)`, `es_perfil_personal_academia`, `profesor_clase_hoy`, `detalle_refrigerios_programas_hoy`, `detalle_refrigerios_personal_hoy`), Edge Function `claim-snack-checkin` actualizada y desplegada en `zr-staging` (con fecha real `America/Caracas`), ruta `/refrigerio` movida a `app/refrigerio/page.tsx` compartida para todos los roles activos con accesos en menú/inicio, y nueva pantalla `/zr-coffee/refrigerios` con dos secciones («Refrigerios de programas» con profesor primero y estudiantes por módulo actual, y «Refrigerios de personal» mostrando quién escaneó y quién falta). Tour actualizado en `lib/tour-pasos.ts`. | `supabase/migrations/249_refrigerio_personal_y_reportes_zr_coffee.sql` |
| 2026-12-12 | **v2.10 (`develop`, Agente 1.1):** unificado y corregido el visor del escáner QR en móvil (`components/ui/VisorEscanerQR.tsx`, usado por `/refrigerio`, `/asistencia` y `/escanear/[sessionId]`): movida la regla `img, video { height: auto }` en `app/globals.css` a `@layer base` para que `h-full w-full object-cover` llene `100dvh` sin franjas negras ni recortes en iOS/Android; cámara con `decodeFromConstraints` (`facingMode: { ideal: 'environment' }`, `1280x720`, enfoque continuo y escaneo cada `160 ms` sobre todo el frame) para lectura natural sin pegar el teléfono; controles superiores, guía estética y tarjeta inferior en Liquid Glass respetando `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)`. | — |
| 2026-12-15 | **Coordinación y guía de Staging (`develop`, Agente 1.2):** documentada en `AGENTS.md` la regla de presupuesto diario compartido (2 técnicos, 50/50 sobre la cuota semanal: L-V 5.5%/11.0%, Sáb 14.0%/28.0% con margen ~30%, Dom 8.5%/17.0%) como guía de control de ritmo para validación UX en Staging; sincronizado `develop` y completado `docs/INSTRUCCIONES_TECNICO_STAGING.md` con las migraciones `250`–`253` (`252_lugares_practica_salones.sql`, `253_competencias_modulo.sql`) y el checklist exacto de configuración Web Push / VAPID para Supabase Staging y Vercel (`develop`). | `AGENTS.md`, `docs/INSTRUCCIONES_TECNICO_STAGING.md` |
| 2026-12-18 | **v2.11 (`develop`, Agente 1.3):** (1) **Sincronización de Staging (`zr-staging`):** aplicadas las migraciones pendientes `251_trazabilidad_plantillas`, `252_lugares_practica_salones` y `253_competencias_modulo` (confirmando `254_fix_rls_profesor_evaluaciones_manuales` activa en lugar de `250` y cron `send-push-cada-5-min` activo); actualizado `docs/INSTRUCCIONES_TECNICO_STAGING.md`; (2) **Corrección de Descarga de Unidades:** refactorizado `lib/offline-unidades.ts` y `components/ui/BotonDescargarUnidad.tsx` para persistir `ArrayBuffer`+`mimeType` en IndexedDB (evitando fallo de `Blob` en iOS Safari/WebKit), aislar errores por archivo con timeout de 45 s sin borrar la copia previa antes de confirmar, evitar guardar unidades vacías `0 MB` y reportar errores reales de red/permisos/espacio; filtrado de ítems no visibles en `app/(app)/unidades/[unitId]/page.tsx`, `timeZone: 'America/Caracas'` en fechas y `try/catch/finally` + fallback `window.location.assign` para descargas `allow_download` en `app/(app)/unidades/[unitId]/material/[itemId]/page.tsx` y `app/(app)/contenido/page.tsx`; (3) **Auditoría responsive/UX:** corregidos desbordes y objetivos táctiles `< 44 px` en `components/ui/ToggleSwitch.tsx`, `components/CompetenciasModuloEditor.tsx`, `components/LogrosCompetencias.tsx` y `components/material/VistaPlantillasBiblioteca.tsx`. | `docs/INSTRUCCIONES_TECNICO_STAGING.md` |
| 2026-12-19 | **v2.12 (`develop`):** (1) **Migración `255_sistema_pagos_mensualidades_bcv` aplicada en `zr-staging`:** creadas tablas `exchange_rates`, `payment_accounts` (4 cuentas semilla), `student_billing_profiles`, `student_charges`, `payment_reports`, bucket privado `comprobantes-pago` con políticas RLS (resolviendo `Bucket not found` al subir captures) y RPCs `aprobar_reporte_pago`, `rechazar_reporte_pago` (con notificación al estudiante), `activar_plan_cashea_mes` y `cachear_tasa_bcv` (conectada en `/api/bcv`) con soporte multi-rol (`profile_roles`); (2) **Experiencia inmersiva estilo Cashea (`components/pagos/ExperienciaCashea.tsx`):** integrada en `app/(app)/pagos/page.tsx` y `app/(admin)/finanzas/page.tsx` con paleta amarillo `#FFE600` / negro `#111111`, tipografía geométrica redondeada, recibo de cuotas activas, simulador "Línea Cotidiana · 0% interés", Modo Más Cuotas (Nivel 4–6) y activación real de cuotas del mes; (3) **Rediseño integral del Panel y Flujo del Profesor:** nuevo `/hoy` con tarjeta interactiva de clase (botones en 1 clic a Unidades, Cargar Notas, Exámenes y Dudas + lista nominal desplegable de asistencia en vivo), bandeja de pendientes + refrigerio, listado completo de módulos asignados y grilla de 8 herramientas docentes; barra docente actualizada (`Hoy`, `Unidades`, `Notas`, `Exámenes`, `Perfil`), franja contextual permanente en `ContextoDocente.tsx` (`fijarContextoDocente`) y botón directo `Ver entregas / Calificar` en `/crear-examen`; (4) **Optimización multi-resolución de Tablas de Notas y Asistencia (320 px–1440 px):** ancho controlado `w/max-w` con `line-clamp-2` en la columna sticky `Estudiante` para que nombres largos nunca tapen las columnas de notas, buscador instantáneo y selector `Tabla | Por estudiante (Tarjetas)` en `/notas/[cohortId]` y `/notas-academicas/[cohortId]`, más ajustes responsivos en `/notas`, `/notas-academicas`, `/asistencias` y `/finanzas`. Tour actualizado en `lib/tour-pasos.ts`. | `supabase/migrations/255_sistema_pagos_mensualidades_bcv.sql` |
| 2026-12-20 | **v2.13 (`develop`, ZR Cash):** (1) **Logo clonado y transición fluida `ZR App` → `ZR Cash` (`components/ui/SplashZRCash.tsx`):** clonados los iconos oficiales en alta resolución (`public/icon-zr-cash-192.png` y `public/icon-zr-cash-512.png`, fondo amarillo `#FFE600` y monograma `ZR` negro `#111111`) y creada la animación GPU al entrar a Finanzas/Pagos que replica `SplashZR` mostrando `ZR App` y cambiando fluidamente `App` por `Cash` (`ZR Cash`), conservando intacta la etiqueta de Staging (`EtiquetaEntorno` `z-[260]`) y todo el resto de la app con su paleta azul/navy original; (2) **Botones de acceso a Finanzas / Pagos en Amarillo y Negro:** variante `zrcash` en `BarraLateral`, `BarraFlotante`, `Panel` (`/finanzas`), `Inicio` (`/pagos`) y `AvisoSolvencia`; (3) **Interfaz completa `ZR Cash` (Blanco, Amarillo `#FFE600` y Negro `#111111` estilo Cashea):** aplicado `.zrcash-scope` (`app/globals.css`), `ToggleSwitch` (`variante="zrcash"`), `Select` adaptable en portal y cabeceras/tarjetas unificadas en `app/(admin)/finanzas/page.tsx` y `app/(app)/pagos/page.tsx`. | — |
| 2026-12-22 | **Auditoría del Plan Maestro y actualización documental (`develop`):** contrastados los 24 épicos y 10 sprints de `CLAUDE.md` contra el código real (250 migraciones hasta la `255`, 18 Edge Functions, 95 pantallas, `v2.13` Staging vs `v2.05` Prod). Actualizados §1.2, §8 (mapa de 24 épicos), §10 (estado real de los 10 sprints) y §12.4 en `CLAUDE.md`, corregida la contradicción de la migración `250` en `docs/INSTRUCCIONES_TECNICO_STAGING.md` y generado el informe ejecutivo de norte estratégico, faltantes y hoja de ruta ordenada. | `docs/reportes/auditoria_plan_maestro_2026-12-22.md`, `CLAUDE.md`, `docs/INSTRUCCIONES_TECNICO_STAGING.md` |
| 2026-12-22 | **v2.14 (`develop`) — Cierre integral de Academia, Editor Interactivo de Calendario, ZR Cash, Permisos Multi-Rol y UX Multi-Resolución:** (1) **Migración `256_cierre_zrcash_academia_calendario_permisos.sql`:** permisos multi-rol (`es_academico_activo`, `es_super_activo`) desbloqueando `sedes`, `rooms`, `programs` y `cohorts` para Dirección Académica; RPCs `crear_programa_academico`, `reordenar_modulo_programa`, `fn_autoplanificar_cohorte`, `fn_editar_tramo_calendario` (`estirar`, `mover`, `picar` vacaciones, `unir`), `generar_cargos_mes`, bloqueo de referencias duplicadas, `credit_balance_usd`, `receipt_folio`, penalización de nivel Cashea por mora, triggers de `doubt_responses` y validación de sorteo `questions_per_attempt`; (2) **Editor completo de Calendario en todas las vistas:** nuevo `EditorTramoModal.tsx` integrado en `PlanificacionCortes.tsx` (clic, drag-and-drop semanal, controles `+/-`, clic en celda vacía y auto-planificación), `/calendario-general` (Semana/Mes) y `CalendarioModulos.tsx` (`/cohortes/[cohortId]`); (3) **Academia (`/cohortes`, `/modulos`, `/salones`):** creación de programas completos con clonación de malla y mensualidad USD, asistente real de 3 pasos para nuevos cortes con selección de módulos, profesor inicial (`teacher_module_assignments`) y auto-planificación, reordenamiento `↑`/`↓` de módulos y gestión de sedes/salones para Dirección Académica; (4) **Cierre ZR Cash y Calendario Estudiante:** `ReciboDigitalModal.tsx`, compresión cliente de captures (`comprimirSiPesa`), generación de mensualidades en 1 clic, precio base por programa, alerta de referencias repetidas, saldo a favor y cuotas ZR Cash en `/calendario` (`lib/agenda.ts` + `VistaCalendario.tsx`); (5) **UX y paneles:** `/hoy` con selector compacto de módulo sin cascada de 12 RPCs, `/panel` unificado 2×4 con alertas de captures/cortes sin profesor y carga en lote, `FormularioInscripcion.tsx` en 2 pasos responsivos, estados en `/dudas-docente` y banco aleatorio `questions_per_attempt` en `/crear-examen`. | `supabase/migrations/256_cierre_zrcash_academia_calendario_permisos.sql`, `docs/INSTRUCCIONES_TECNICO_STAGING.md`, `CLAUDE.md` |
| 2026-12-29 | **Auditoría integral Full-Stack (`v2.20` `develop`), Pase Selectivo a Producción (`v2.11` `main` / `zr-prod`) y Bitácora Visual de Casos Sintéticos PTMA (`v2.21` `develop` / `zr-staging`):** (1) **Auditoría y hardening (`259`, `260` renumerada, `261`):** revocada exposición a `anon` y activado `security_invoker = true` en vistas académicas (`261`), cerradas brechas de protección en `proxy.ts`, multi-intento y banco en `/api/exam-review/[examId]`, multi-rol en `/api/delete-exams`, timeouts BCV y `TextoRico.tsx`; promovido selectivamente a **`main` / `zr-prod` (`v2.11`)** incluyendo únicamente correcciones de bugs, hardening (`261`) y captura opcional de pantalla en `ModalReporteBug` (`259`), manteniendo prototipos y ZR Cash retenidos en Staging; (2) **Bitácora de Taller Gamificada + Banco de 116 Casos PTMA en Staging (`v2.21`, migr. `262`):** extraídas las 21 presentaciones/exámenes oficiales de los 14 módulos de PTMA (más las 10 unidades OEM Rover de Inglés Técnico), creados 116 casos sintéticos seleccionables (8 a 9 por módulo en PTMA y homólogos PFTA), storytelling profesional de órdenes de trabajo y rangos de oficio (`lib/casos-storytelling.ts`), 14 ilustraciones SVG cohesivas estilo plano técnico (`components/casos/IlustracionCasoSVG.tsx`), nueva experiencia visual en 2 pasos en `app/(app)/caso/page.tsx` con soporte a Vista de Recorrido, corrección de `supabase/functions/generar-casos` (v2 en `zr-staging`) y rediseño editorial armónico de Inicio del estudiante (`app/(app)/page.tsx`) eliminando botones duplicados respecto a la barra inferior. | `supabase/migrations/259_reporte_bug_captura.sql`, `261_hardening_seguridad_anon_y_vistas.sql`, `262_banco_casos_sinteticos_ptma.sql` |

---

**Fin del documento.**

**Para dudas:** §13.
**Para proponer cambios:** §12.3.
**Para arrancar el próximo sprint:** §10, buscar el sprint cuya fecha de inicio sea más próxima.
**Para enviar reporte:** §11.

---

# ANEXO TÉCNICO — reglas de "cómo construir" (stack, estilo, convenciones del repo)

> Estas dos secciones (A1 y A2) vienen del `CLAUDE.md`/`AGENTS.md` anterior a la fusión del
> 26-oct-2026 y siguen 100% vigentes. Respaldo completo del maestro anterior en
> `docs/CLAUDE_AGENTS_viejo_2026-10-30.md`.

## A1. RAMAS Y ENTORNOS

Desde septiembre de 2026 hay dos entornos, no uno. Antes de esto, todo se trabajaba directo
sobre `main` contra la base de producción — eso se terminó.

| Rama | Qué es | Base de datos | Deploy |
|---|---|---|---|
| `main` | Producción. Lo que usan los estudiantes reales. | `zr-prod` (`hagbqhnittynxebdssua`) | Automático a producción en cada push. |
| `develop` | Donde se trabaja de ahora en más. | `zr-staging` (`iazqmnfekulxjcqelzog`) | Automático a un entorno de prueba aparte. |

**Reglas:**

1. Todo cambio nuevo — features, pruebas, casos sintéticos — se hace en `develop`, nunca directo
   en `main`. `main` solo recibe merges de `develop` ya probados, o un hotfix directo cuando algo
   en producción está roto y no puede esperar.
2. Las migraciones se crean y se aplican primero contra `zr-staging` (`develop`), se prueban ahí
   con datos falsos, y solo después se aplican contra `zr-prod` al mergear a `main`. Sigue
   aplicando la regla de "nunca se edita una migración ya aplicada", en ningún entorno.
3. Nunca se sincronizan datos reales de estudiantes hacia `zr-staging`. El entorno de prueba
   existe justamente para no arriesgar esos datos.
4. Si una migración necesita `ALTER TYPE ... ADD VALUE`, va SOLA en su propio archivo, sin nada
   más en la misma transacción que consulte ese valor nuevo — Postgres no lo permite en la misma
   transacción. Ejemplo real: la migración `021_direccion_academica.sql` tuvo que aplicarse en dos
   partes por esto.
5. `supabase/seed/seed_dev.sql` describe un esquema antiguo (13 módulos genéricos, sin las
   columnas que exige el currículo real de PTMA/PFTA) y no se puede correr tal cual contra el
   esquema actual. No usarlo como referencia de qué datos de prueba crear — antes de tocarlo, hay
   que reescribirlo para que coincida con las migraciones vigentes.
6. **Retención en Staging del Prototipo de Casos Sintéticos, Casos Reales y Evaluación Práctica Digital (orden del 9-dic-2026):**
   Las migraciones `247_prototipo_casos_y_evaluacion_practica.sql` y `248_ajustes_qa_comunicados_y_practicas.sql`, junto con las rutas `app/(profesor)/practicas/**` (`PROTOTIPO_PRACTICAS_HABILITADO`), viven **únicamente en `develop` / `zr-staging`** y **NO deben subirse a `main` / `zr-prod`** hasta autorización expresa del usuario sobre ese prototipo. En cualquier futuro pase a Producción de otros cambios, el Agente 2 debe preguntar explícitamente si sube solo los cambios nuevos dejando ese prototipo en Staging o si también lo incluye.

---

## A2. TUTORIAL GUIADO (TOUR)

Desde octubre de 2026 hay un tutorial guiado — pedido explícito del coordinador — para **todos
los roles menos `super_admin`**: estudiante, profesor, admin, Dirección Académica (comparte el de
admin, mismo panel) y ZR Coffee lo tienen; `super_admin` nunca.

Vive en `lib/tour-pasos.ts` (los pasos, por rol), `lib/useTour.ts` (el hook que decide qué
mostrar) y `components/ui/Tour.tsx` (el componente que dibuja la tarjeta y resalta la pantalla).
Cada persona guarda en `profiles.tour_pasos_vistos` la lista de IDs de los pasos que ya vio —
no es un booleano "ya vio el tour sí/no" (migración 173).

**Regla obligatoria: toda función, sección o pantalla nueva que un rol pueda no descubrir solo
tiene que agregar su propio paso al tour de ese rol**, en `lib/tour-pasos.ts`. No es opcional ni
"si hay tiempo" — es parte de terminar la tarea, igual que el `npm run typecheck` antes de dar
algo por hecho. Cómo hacerlo está documentado con detalle en los comentarios de ese mismo
archivo; en resumen:

1. Si la función vive en una pantalla nueva, su contenedor principal lleva un `id="tour-algo"`
   único en esa pantalla (si no hay un elemento puntual que resaltar, el paso usa `targetId: null`
   y se muestra centrado — sigue siendo válido, no hace falta inventar un recuadro).
2. Se agrega un objeto al arreglo de ese rol en `PASOS_POR_ROL` con un `id` **único y estable
   para siempre** (nunca se cambia ni se reusa — es lo que queda guardado en la base de cada
   persona que ya lo vio), la `ruta`, el `targetId`, y `titulo`/`texto` cortos, en español de
   Venezuela, sin tecnicismos.

**Por qué no hace falta tocar nada más:** `useTour.ts` ya calcula solo qué pasos le faltan a cada
quien. A quien nunca vio el tour de su rol, se lo muestra completo, con la bienvenida genérica. A
quien ya lo había visto y ahora hay pasos nuevos, **no se le repite nada de lo que ya vio** — ve
únicamente "Aprende a usar las nuevas funciones de ZR App" y entra directo a lo nuevo. Si no le
falta ningún paso, no ve nada automáticamente (pero puede repasarlo entero desde "Cómo usar la
app" en su perfil — `components/ui/BotonComoUsarApp.tsx`).

**Vista de recorrido:** el tour nunca se dispara para alguien que está viendo la app como otro
rol (p. ej. Dirección Académica recorriendo la vista de profesor) — cada layout distingue el rol
real del rol que se está recorriendo antes de activar el hook. Si agregas un paso para un rol que
también se puede recorrer (profesor, estudiante, ventas), no hace falta nada especial: esa
distinción ya está resuelta en el layout de cada rol.

**Responsivo:** `Tour.tsx` ya acomoda la tarjeta sola para que nunca se salga de la pantalla, sea
cual sea su tamaño (recorta el recuadro resaltado a lo visible, y si un elemento ocupa casi toda
la pantalla, renuncia al recuadro y centra la tarjeta en vez de cortarla contra el borde). No hace
falta tocar esa lógica al agregar un paso — solo probar en un teléfono angosto (320–375 px) que el
texto no quede demasiado largo.
