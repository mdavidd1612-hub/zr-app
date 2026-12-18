/**
 * Utilidades compartidas de Finanzas, Bancos Nacionales y Tasa Oficial BCV.
 *
 * Regla BCV en Venezuela:
 * - El BCV publica en la tarde de cada día hábil la tasa con fecha valor del
 *   siguiente día hábil.
 * - La tasa publicada el viernes en la tarde tiene fecha valor lunes (rige
 *   sábado, domingo y lunes completo).
 * - Cuando un estudiante o administración reporta un pago de un día anterior
 *   (por ejemplo, "el viernes pasado"), el cálculo Bs. <-> USD usa la tasa BCV
 *   vigente de esa fecha exacta.
 */

export type TipoPago = 'mensualidad' | 'inscripcion' | 'herramientas' | 'otro'
export type CanalPago = 'pago_movil' | 'transferencia' | 'binance' | 'zelle' | 'efectivo' | 'otro'

export const TIPOS_PAGO: { id: TipoPago; label: string; corta: string }[] = [
  { id: 'mensualidad', label: 'Pago de mensualidad', corta: 'Mensualidad' },
  { id: 'inscripcion', label: 'Pago de inscripción', corta: 'Inscripción' },
  { id: 'herramientas', label: 'Pago de herramientas', corta: 'Herramientas' },
  { id: 'otro', label: 'Pago extra / Otro concepto', corta: 'Otro pago' },
]

export const CANALES_PAGO: { id: CanalPago; label: string; monedaSugerida: 'VES' | 'USD' }[] = [
  { id: 'pago_movil', label: 'Pago Móvil', monedaSugerida: 'VES' },
  { id: 'transferencia', label: 'Transferencia Nacional', monedaSugerida: 'VES' },
  { id: 'binance', label: 'Binance Pay (USDT)', monedaSugerida: 'USD' },
  { id: 'zelle', label: 'Zelle', monedaSugerida: 'USD' },
  { id: 'efectivo', label: 'Efectivo en sede', monedaSugerida: 'USD' },
  { id: 'otro', label: 'Otro método', monedaSugerida: 'VES' },
]

/** Lista completa de bancos nacionales de Venezuela para el reporte de pagos. */
export const BANCOS_VENEZUELA: string[] = [
  '0102 - Banco de Venezuela (BDV)',
  '0134 - Banesco',
  '0105 - Banco Mercantil',
  '0108 - BBVA Provincial',
  '0191 - Banco Nacional de Crédito (BNC)',
  '0172 - Bancamiga',
  '0114 - Bancaribe',
  '0115 - Banco Exterior',
  '0104 - Venezolano de Crédito',
  '0175 - Banco Digital de los Trabajadores (Bicentenario)',
  '0163 - Banco del Tesoro',
  '0128 - Banco Caroní',
  '0138 - Banco Plaza',
  '0151 - BFC Banco Fondo Común',
  '0174 - Banplus',
  '0156 - 100% Banco',
  '0177 - BANFANB',
  '0168 - Bancrecer',
  '0169 - R4 / Mi Banco',
  '0137 - Sofitasa',
  '0146 - Bangente',
  '0157 - DelSur',
  '0171 - Banco Activo',
]

/** Niveles estilo Cashea ("Club Puntualidad ZR") para el prototipo en staging. */
export const NIVELES_CASHEA_ZR: {
  nivel: number
  nombre: string
  inicialPct: number
  cuotasQuincenales: number
  beneficio: string
}[] = [
  { nivel: 1, nombre: 'Nivel 1 · Inicial', inicialPct: 50, cuotasQuincenales: 2, beneficio: '50% al iniciar el mes + 2 cuotas quincenales sin interés' },
  { nivel: 2, nombre: 'Nivel 2 · Constante', inicialPct: 45, cuotasQuincenales: 2, beneficio: '45% de inicial + 2 cuotas quincenales sin interés' },
  { nivel: 3, nombre: 'Nivel 3 · Puntual', inicialPct: 40, cuotasQuincenales: 2, beneficio: '40% de inicial + recordatorio flexible sin bloqueo inmediato' },
  { nivel: 4, nombre: 'Nivel 4 · Destacado', inicialPct: 35, cuotasQuincenales: 3, beneficio: 'Desbloquea Modo Más Cuotas (hasta 3 cuotas en herramientas)' },
  { nivel: 5, nombre: 'Nivel 5 · Pro ZR', inicialPct: 25, cuotasQuincenales: 3, beneficio: '25% de inicial + prioridad en talleres y prácticas extras' },
  { nivel: 6, nombre: 'Nivel 6 · Élite ZR', inicialPct: 20, cuotasQuincenales: 3, beneficio: '20% de inicial mínima + financiamiento total de herramientas' },
]

/** Devuelve YYYY-MM-DD actual en hora de Caracas (UTC-4). */
export function hoyCaracasISO(ahora = new Date()): string {
  const caracasMs = ahora.getTime() - 4 * 60 * 60 * 1000
  const d = new Date(caracasMs)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Devuelve YYYY-MM actual en hora de Caracas. */
export function periodoActualCaracas(ahora = new Date()): string {
  return hoyCaracasISO(ahora).slice(0, 7)
}

/** Formatea dólares estadounidenses: $50.00 */
export function fmtUSD(n: number): string {
  const val = Number.isFinite(n) ? n : 0
  return `$${val.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Formatea bolívares venezolanos: Bs. 2.450,35 */
export function fmtVES(n: number): string {
  const val = Number.isFinite(n) ? n : 0
  return `Bs. ${val.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Formatea la tasa BCV con 2 a 4 decimales: Bs. 52,45 */
export function fmtTasa(n: number): string {
  const val = Number.isFinite(n) ? n : 0
  return `Bs. ${val.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`
}

/**
 * Si hoy es viernes después de las 2:00 p.m. Caracas, sábado o domingo,
 * explica explícitamente al usuario que está viendo la tasa BCV con vigencia
 * de fin de semana / lunes.
 */
export function etiquetaVigenciaTasa(fechaConsultadaISO: string, esHoy: boolean): string {
  const [y, m, d] = fechaConsultadaISO.split('-').map(Number)
  if (!y || !m || !d) return 'Tasa oficial BCV'
  const fechaUTC = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  const dia = fechaUTC.getUTCDay() // 0 dom, 5 vie, 6 sab
  if (esHoy) {
    if (dia === 5) return 'Tasa BCV vigente (viernes / tasa del lunes)'
    if (dia === 6 || dia === 0) return 'Tasa BCV del viernes (vigente fin de semana y lunes)'
    if (dia === 1) return 'Tasa BCV vigente del lunes (publicada el viernes)'
    return 'Tasa oficial BCV de hoy'
  }
  const texto = fechaUTC.toLocaleDateString('es-VE', { weekday: 'short', day: 'numeric', month: 'short' })
  return `Tasa BCV del ${texto}`
}

/**
 * Calcula el nivel de alerta automática del mes según el día actual en Caracas
 * cuando el estudiante todavía tiene deuda > $0 en el mes.
 */
export function calcularAlertaCicloMes(
  saldoPendienteUsd: number,
  ahora = new Date(),
): { nivel: 'ninguna' | 'quincena' | 'advertencia' | 'critica'; titulo: string; detalle: string } {
  if (saldoPendienteUsd <= 0.01) {
    return { nivel: 'ninguna', titulo: '', detalle: '' }
  }
  const iso = hoyCaracasISO(ahora)
  const [y, m, dia] = iso.split('-').map(Number)
  const ultimoDiaMes = new Date(y, m, 0).getDate()

  if (dia >= 26 || dia === ultimoDiaMes || dia <= 4) {
    return {
      nivel: 'critica',
      titulo: 'Última advertencia: cuenta en riesgo de bloqueo',
      detalle: `Tienes un saldo vencido de ${fmtUSD(saldoPendienteUsd)}. Reporta tu pago hoy para evitar el bloqueo de asistencia y materiales.`,
    }
  }
  if (dia >= 20) {
    return {
      nivel: 'advertencia',
      titulo: 'Advertencia de pago pendiente (días 20–25)',
      detalle: `Aún resta ${fmtUSD(saldoPendienteUsd)} de tu mensualidad. Evita que tu cuenta pase a No Solvente al cierre del mes.`,
    }
  }
  if (dia >= 15) {
    return {
      nivel: 'quincena',
      titulo: 'Recordatorio de quincena',
      detalle: `Te recordamos tu saldo del mes (${fmtUSD(saldoPendienteUsd)}). Puedes abonar una parte o pagar completo y subir tu capture aquí.`,
    }
  }
  return { nivel: 'ninguna', titulo: '', detalle: '' }
}
