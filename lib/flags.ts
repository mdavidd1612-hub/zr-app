/**
 * Interruptores de producto — no de infraestructura. No hay dos entornos
 * separados (se decidió no montarlos, tomaría demasiado tiempo antes de la
 * demo); esto es lo que existe en su lugar: apagar una función para todo el
 * mundo sin tocar la base de datos ni el código que la sostiene.
 */

// "Casos" (el caso de hoy del estudiante, "Casos" del profesor): los genera
// la IA y todavía nadie de la academia los ha revisado uno por uno para
// descartar alucinaciones — el coordinador lo pidió explícitamente apagado
// hasta que los profesores puedan revisarlos bien. La base, el cron semanal
// (migración 076) y la Edge Function generar-casos siguen corriendo exactos
// igual; solo se deja de mostrar en la interfaz. Se reactiva cambiando esto
// a `true` y desplegando — nada más.
export const CASOS_HABILITADO = false

// Simulador Electude (/electude): el coordinador pidió ocultarlo (18-nov-2026) porque
// no está funcionando. Solo se oculta el acceso del Inicio; la pantalla y su código
// quedan intactos. Se reactiva con `true`.
export const ELECTUDE_HABILITADO = false

// Prototipo de casos sintéticos, casos reales de práctica y evaluación práctica
// digital (migración 247): solo visible para profesor, Dirección Académica y
// super_admin en /practicas; no altera el flujo del estudiante (CASOS_HABILITADO
// sigue en false).
export const PROTOTIPO_PRACTICAS_HABILITADO = true

// Prototipo de Centro de Solicitudes Internas (migración 260, solo en develop):
// canal formal entre coordinaciones/roles y para pedir cambios o mejoras de
// ZR App. Solo visible para personal; nunca para estudiantes.
export const PROTOTIPO_SOLICITUDES_HABILITADO = true
