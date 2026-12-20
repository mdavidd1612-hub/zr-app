'use client'

import { useMemo, useState } from 'react'
import {
  NIVELES_CASHEA_ZR,
  fmtTasa,
  fmtUSD,
  fmtVES,
  hoyCaracasISO,
} from '@/lib/bcv'

export interface CuotaCasheaReal {
  id: string
  concept: string
  amount_usd: number
  paid_usd: number
  due_date: string | null
  installment_number: number | null
  total_installments: number | null
  status: string
}

export interface ExperienciaCasheaProps {
  nombreEstudiante: string
  nivelActual: number
  pagosPuntuales: number
  cuotaMensualUsd: number
  tasaHoy: number
  periodoActual: string
  cuotasRealesMes: CuotaCasheaReal[]
  activandoPlan: boolean
  onActivarPlanMes: (masCuotas: boolean) => Promise<void>
  onPagarMonto: (montoUsd: number, cargoId?: string) => void
}

/** Normaliza cualquier número de nivel al rango válido 1..6. */
function normalizarNivel(nivel: number): number {
  if (!Number.isFinite(nivel)) return 1
  return Math.min(6, Math.max(1, Math.trunc(nivel)))
}

/** Suma días a una fecha ISO YYYY-MM-DD y la formatea en español de Venezuela (America/Caracas). */
function formatearFechaMasDiasCaracas(baseISO: string, diasExtra: number): string {
  const partes = baseISO.split('-').map(Number)
  const y = partes[0] || 2026
  const m = partes[1] || 1
  const d = partes[2] || 1
  const fechaUTC = new Date(Date.UTC(y, m - 1, d + diasExtra, 16, 0, 0))
  return fechaUTC.toLocaleDateString('es-VE', {
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Caracas',
  })
}

/** Formatea una fecha YYYY-MM-DD o ISO timestamp en es-VE con zona America/Caracas. */
function formatearFechaVencimientoCaracas(fechaRaw: string | null): string {
  if (!fechaRaw) return 'Sin fecha fija'
  const soloFecha = fechaRaw.slice(0, 10)
  const [y, m, d] = soloFecha.split('-').map(Number)
  if (y && m && d) {
    const seguraUTC = new Date(Date.UTC(y, m - 1, d, 16, 0, 0))
    return seguraUTC.toLocaleDateString('es-VE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'America/Caracas',
    })
  }
  const parsed = new Date(fechaRaw)
  if (Number.isNaN(parsed.getTime())) return fechaRaw
  return parsed.toLocaleDateString('es-VE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Caracas',
  })
}

/** Convierte "2026-12" en "diciembre 2026" o devuelve el string original si tiene otro formato. */
function formatearPeriodoLegible(periodo: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(periodo.trim())
  if (!match) return periodo
  const y = Number(match[1])
  const m = Number(match[2])
  if (!y || m < 1 || m > 12) return periodo
  const fecha = new Date(Date.UTC(y, m - 1, 15, 16, 0, 0))
  return fecha.toLocaleDateString('es-VE', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Caracas',
  })
}

/** Reparte un saldo en N cuotas iguales al centavo para que la suma cuadre exacto. */
function repartirEnCuotasExactas(totalRestanteUsd: number, numCuotas: number): number[] {
  if (numCuotas <= 0) return []
  const totalCentavos = Math.max(0, Math.round(totalRestanteUsd * 100))
  const baseCentavos = Math.floor(totalCentavos / numCuotas)
  const residuo = totalCentavos - baseCentavos * numCuotas
  return Array.from({ length: numCuotas }, (_, idx) => {
    const extra = idx < residuo ? 1 : 0
    return (baseCentavos + extra) / 100
  })
}

/**
 * Badge oficial con estética Cashea: amarillo vibrante #FFE600,
 * negro carbón #111111, borde #E5CE00 e ícono de rayo geométrico.
 */
export function BadgeNivelCashea({
  nivel,
  size = 'sm',
}: {
  nivel: number
  size?: 'sm' | 'md'
}) {
  const nivelSeguro = normalizarNivel(nivel)
  const esMd = size === 'md'

  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full border border-[#E5CE00] bg-[#FFE600] text-[#111111]',
        "font-['Plus_Jakarta_Sans','Poppins','Montserrat',var(--font-raleway),sans-serif] font-black tracking-tight select-none shrink-0",
        esMd ? 'px-3 py-1 text-xs sm:text-sm shadow-xs' : 'px-2.5 py-0.5 text-[11px] leading-4',
      ].join(' ')}
      aria-label={`Club Cashea Nivel ${nivelSeguro}`}
    >
      <svg
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
        className={esMd ? 'h-3.5 w-3.5 shrink-0' : 'h-3 w-3 shrink-0'}
      >
        <path d="M9.4 1.3a.6.6 0 0 1 .55.77L8.78 6h3.47a.6.6 0 0 1 .47.97l-6.1 7.5a.6.6 0 0 1-1.02-.57L6.95 9.8H3.75a.6.6 0 0 1-.48-.96l5.65-7.3a.6.6 0 0 1 .48-.24Z" />
      </svg>
      <span>{esMd ? `Nivel ${nivelSeguro}` : `N${nivelSeguro} · Nivel ${nivelSeguro}`}</span>
    </span>
  )
}

export function ExperienciaCashea({
  nombreEstudiante,
  nivelActual,
  pagosPuntuales,
  cuotaMensualUsd,
  tasaHoy,
  periodoActual,
  cuotasRealesMes,
  activandoPlan,
  onActivarPlanMes,
  onPagarMonto,
}: ExperienciaCasheaProps) {
  const nivelReal = normalizarNivel(nivelActual)
  const pagosSeguros = Math.max(0, Math.trunc(Number.isFinite(pagosPuntuales) ? pagosPuntuales : 0))
  const tasaSegura = Number.isFinite(tasaHoy) && tasaHoy > 0 ? tasaHoy : 0
  const cuotaBaseSugerida =
    Number.isFinite(cuotaMensualUsd) && cuotaMensualUsd > 0
      ? Math.round(cuotaMensualUsd * 100) / 100
      : 100

  // Nivel seleccionado para explorar beneficios en el Club Cashea y probar el simulador
  const [nivelSimulado, setNivelSimulado] = useState<number>(nivelReal)
  const [montoInput, setMontoInput] = useState<string>(() => String(cuotaBaseSugerida))
  const [masCuotas, setMasCuotas] = useState<boolean>(false)

  const primerNombre = useMemo(() => {
    const limpio = (nombreEstudiante || '').trim()
    if (!limpio) return 'Estudiante'
    return limpio.split(/\s+/)[0] || 'Estudiante'
  }, [nombreEstudiante])

  const infoNivelActual =
    NIVELES_CASHEA_ZR.find((n) => n.nivel === nivelReal) ?? NIVELES_CASHEA_ZR[0]
  const infoNivelSimulado =
    NIVELES_CASHEA_ZR.find((n) => n.nivel === nivelSimulado) ?? infoNivelActual

  // Regla del Club: 1 nivel cada 3 pagos puntuales
  const progresoNivel = useMemo(() => {
    if (nivelReal >= 6) {
      return {
        esMaximo: true,
        porcentaje: 100,
        faltan: 0,
        avanceEnBloque: 3,
      }
    }
    const metaSiguiente = nivelReal * 3
    if (pagosSeguros < metaSiguiente) {
      const faltan = Math.min(3, Math.max(1, metaSiguiente - pagosSeguros))
      const avanceEnBloque = 3 - faltan
      return {
        esMaximo: false,
        porcentaje: Math.round((avanceEnBloque / 3) * 100),
        faltan,
        avanceEnBloque,
      }
    }
    const avanceModulo = pagosSeguros % 3
    const faltan = 3 - avanceModulo
    return {
      esMaximo: false,
      porcentaje: Math.round((avanceModulo / 3) * 100),
      faltan,
      avanceEnBloque: avanceModulo,
    }
  }, [nivelReal, pagosSeguros])

  // Opciones rápidas de monto en USD
  const montosRapidos = useMemo(() => {
    const base = [50, 100, 150]
    if (
      Number.isFinite(cuotaMensualUsd) &&
      cuotaMensualUsd > 0 &&
      !base.some((m) => Math.abs(m - cuotaMensualUsd) < 0.01)
    ) {
      return [Math.round(cuotaMensualUsd * 100) / 100, ...base]
    }
    return base
  }, [cuotaMensualUsd])

  const montoSimulado = useMemo(() => {
    const normalizado = montoInput.replace(',', '.').trim()
    const num = Number.parseFloat(normalizado)
    if (!Number.isFinite(num) || num <= 0) return 0
    return Math.min(10000, Math.round(num * 100) / 100)
  }, [montoInput])

  // Cálculo del checkout simulado estilo Cashea
  const puedeMasCuotasSim = nivelSimulado >= 4
  const numCuotasSim = puedeMasCuotasSim && masCuotas ? 3 : 2
  const inicialPctSim = infoNivelSimulado.inicialPct
  const inicialSimUsd = useMemo(
    () => Math.round(montoSimulado * (inicialPctSim / 100) * 100) / 100,
    [montoSimulado, inicialPctSim]
  )
  const restanteSimUsd = useMemo(
    () => Math.max(0, Math.round((montoSimulado - inicialSimUsd) * 100) / 100),
    [montoSimulado, inicialSimUsd]
  )
  const cuotasSimuladas = useMemo(
    () => repartirEnCuotasExactas(restanteSimUsd, numCuotasSim),
    [restanteSimUsd, numCuotasSim]
  )

  const hoyISO = useMemo(() => hoyCaracasISO(), [])
  const periodoLegible = useMemo(() => formatearPeriodoLegible(periodoActual), [periodoActual])

  // Procesamiento del plan activo del mes si existen cuotas reales
  const resumenPlanReal = useMemo(() => {
    if (cuotasRealesMes.length === 0) return null

    const ordenadas = [...cuotasRealesMes].sort((a, b) => {
      const numA = a.installment_number ?? 999
      const numB = b.installment_number ?? 999
      if (numA !== numB) return numA - numB
      return (a.due_date ?? '').localeCompare(b.due_date ?? '')
    })

    let totalUsd = 0
    let pagadoUsd = 0
    let proximaPendienteId: string | null = null

    for (const c of ordenadas) {
      const monto = Number.isFinite(c.amount_usd) ? c.amount_usd : 0
      const pagado = Number.isFinite(c.paid_usd) ? c.paid_usd : 0
      totalUsd += monto
      pagadoUsd += Math.min(monto, Math.max(0, pagado))

      const pendiente = Math.max(0, Math.round((monto - pagado) * 100) / 100)
      const estaPagada = c.status === 'paid' || c.status === 'pagado' || pendiente <= 0.01
      if (!estaPagada && proximaPendienteId === null) {
        proximaPendienteId = c.id
      }
    }

    const restanteUsd = Math.max(0, Math.round((totalUsd - pagadoUsd) * 100) / 100)
    const pctPagado = totalUsd > 0 ? Math.min(100, Math.round((pagadoUsd / totalUsd) * 100)) : 100

    return {
      ordenadas,
      totalUsd: Math.round(totalUsd * 100) / 100,
      pagadoUsd: Math.round(pagadoUsd * 100) / 100,
      restanteUsd,
      pctPagado,
      proximaPendienteId,
    }
  }, [cuotasRealesMes])

  const handleSeleccionarNivel = (nuevoNivel: number) => {
    setNivelSimulado(nuevoNivel)
    if (nuevoNivel < 4) {
      setMasCuotas(false)
    }
  }

  return (
    <section
      aria-label="Experiencia de cuotas Cashea ZR Mecademy"
      className="w-full min-w-0 overflow-hidden rounded-[28px] border-2 border-[#FFE600]/60 bg-[#F6F6F2] text-[#111111] shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-all font-['Plus_Jakarta_Sans','Poppins','Montserrat',var(--font-raleway),sans-serif]"
    >
      {/* =====================================================================
          A) HERO / HEADER AMARILLO CASHEA (#FFE600) + CLUB CASHEA ZR
         ===================================================================== */}
      <div className="bg-[#FFE600] px-4 pt-5 pb-6 text-[#111111] sm:px-6 sm:pt-6">
        {/* Marca superior: wordmark cashea + × ZR Mecademy + pill 0% INTERÉS */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="inline-flex items-center gap-1.5 select-none">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111111] text-[#FFE600] shadow-xs">
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-4.5 w-4.5"
                >
                  <path d="M11.6 1.8a.75.75 0 0 1 .69.96L10.8 7.5h4.2a.75.75 0 0 1 .59 1.21l-7.4 9.1a.75.75 0 0 1-1.28-.71l1.65-5.1H4.7a.75.75 0 0 1-.6-1.2l6.9-8.72a.75.75 0 0 1 .6-.28Z" />
                </svg>
              </span>
              <span className="text-2xl sm:text-[28px] font-black tracking-[-0.05em] lowercase leading-none text-[#111111]">
                cashea
              </span>
            </div>

            <span className="inline-flex items-center rounded-full bg-[#111111] px-2.5 py-1 text-[11px] font-extrabold tracking-tight text-[#FFE600]">
              × ZR Mecademy
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#111111]/15 bg-white px-3 py-1 text-[11px] font-black tracking-wide text-[#111111] uppercase shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-[#00C853]" aria-hidden="true" />
            0% INTERÉS
          </span>
        </div>

        {/* Saludo estilo app Cashea */}
        <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#111111]/75">
              Línea de estudio sin intereses
            </p>
            <h2 className="text-xl sm:text-2xl font-black tracking-[-0.03em] text-[#111111] leading-tight">
              ¡Hola, {primerNombre}! Estudia hoy y paga en cuotas
            </h2>
          </div>
          {tasaSegura > 0 && (
            <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#111111]/10 px-3 py-1 text-xs font-extrabold text-[#111111] tabular-nums">
              <span>BCV hoy:</span>
              <span className="font-black">{fmtTasa(tasaSegura)}</span>
            </p>
          )}
        </div>

        {/* Tarjeta interna oscura: Club Cashea ZR */}
        <div className="mt-4 rounded-2xl bg-[#111111] p-4 text-white shadow-lg sm:rounded-3xl sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFE600]">
                  Club Cashea ZR
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/90 tabular-nums">
                  {pagosSeguros} {pagosSeguros === 1 ? 'pago puntual' : 'pagos puntuales'}
                </span>
              </div>
              <p className="mt-1 text-base sm:text-lg font-black tracking-[-0.02em] text-white">
                {infoNivelActual.nombre}
              </p>
            </div>

            <BadgeNivelCashea nivel={nivelReal} size="md" />
          </div>

          {/* Barra de progreso amarilla hacia el siguiente nivel */}
          <div className="mt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-bold text-white/85">
                {progresoNivel.esMaximo
                  ? '¡Alcanzaste el nivel máximo del Club Cashea ZR!'
                  : `Te ${
                      progresoNivel.faltan === 1
                        ? 'falta 1 pago puntual'
                        : `faltan ${progresoNivel.faltan} pagos puntuales`
                    } para subir a Nivel ${nivelReal + 1}`}
              </span>
              <span className="font-black text-[#FFE600] tabular-nums">
                {progresoNivel.esMaximo ? 'MAX · N6' : `${progresoNivel.avanceEnBloque}/3 pagos`}
              </span>
            </div>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-valuenow={progresoNivel.porcentaje}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso hacia el siguiente nivel del Club Cashea ZR"
            >
              <div
                className="h-full rounded-full bg-[#FFE600] transition-all duration-300"
                style={{ width: `${Math.max(8, progresoNivel.porcentaje)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-white/65">
              Subes 1 nivel automáticamente por cada 3 pagos reportados a tiempo.
            </p>
          </div>

          {/* Grilla interactiva de los 6 Niveles (N1 a N6) */}
          <div className="mt-4 border-t border-white/10 pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-extrabold text-white/80">
                Explora los 6 niveles y simula tu inicial:
              </span>
              {nivelSimulado !== nivelReal && (
                <button
                  type="button"
                  onClick={() => handleSeleccionarNivel(nivelReal)}
                  className="min-h-8 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-[#FFE600] hover:bg-white/20 transition-colors cursor-pointer"
                >
                  Volver a mi Nivel {nivelReal}
                </button>
              )}
            </div>

            <div
              className="grid grid-cols-3 gap-2 sm:grid-cols-6"
              role="group"
              aria-label="Niveles del Club Cashea ZR"
            >
              {NIVELES_CASHEA_ZR.map((item) => {
                const desbloqueado = item.nivel <= nivelReal
                const esActual = item.nivel === nivelReal
                const seleccionado = item.nivel === nivelSimulado

                return (
                  <button
                    key={item.nivel}
                    type="button"
                    onClick={() => handleSeleccionarNivel(item.nivel)}
                    aria-pressed={seleccionado}
                    className={[
                      'min-h-12 rounded-2xl px-2 py-2 text-center transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer border',
                      seleccionado
                        ? 'bg-[#FFE600] text-[#111111] border-[#FFE600] shadow-[0_0_0_2px_rgba(255,230,0,0.35)] scale-[1.02]'
                        : desbloqueado
                          ? 'bg-[#1A1A1A] text-white border-white/20 hover:border-[#FFE600]/60'
                          : 'bg-[#1A1A1A]/60 text-white/60 border-white/10 hover:border-white/30',
                    ].join(' ')}
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight">
                      <span>N{item.nivel}</span>
                      {esActual && (
                        <span
                          className={[
                            'h-1.5 w-1.5 rounded-full',
                            seleccionado ? 'bg-[#111111]' : 'bg-[#00C853]',
                          ].join(' ')}
                          title="Tu nivel actual"
                        />
                      )}
                      {!desbloqueado && (
                        <svg
                          viewBox="0 0 16 16"
                          fill="currentColor"
                          aria-hidden="true"
                          className="h-3 w-3 opacity-75"
                        >
                          <path d="M8 1.5a3.5 3.5 0 0 0-3.5 3.5v2H3.75A1.75 1.75 0 0 0 2 8.75v4.5C2 14.216 2.784 15 3.75 15h8.5A1.75 1.75 0 0 0 14 13.25v-4.5A1.75 1.75 0 0 0 12.25 7H11.5V5A3.5 3.5 0 0 0 8 1.5ZM10 7V5a2 2 0 1 0-4 0v2h4Z" />
                        </svg>
                      )}
                    </span>
                    <span
                      className={[
                        'text-[11px] font-extrabold tabular-nums',
                        seleccionado ? 'text-[#111111]/85' : 'text-white/75',
                      ].join(' ')}
                    >
                      {item.inicialPct}% inic.
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Detalle del beneficio del nivel explorado */}
            <div className="mt-3 flex flex-wrap items-start justify-between gap-2 rounded-2xl bg-[#1A1A1A] p-3 border border-white/10">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-[#FFE600]">
                    {infoNivelSimulado.nombre}
                  </span>
                  {nivelSimulado === nivelReal ? (
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-black uppercase text-[#16A34A]">
                      Tu nivel activo
                    </span>
                  ) : nivelSimulado < nivelReal ? (
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white/90">
                      Desbloqueado · Simulando
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FFE600]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#FFE600]">
                      Vista previa · Se desbloquea con {(nivelSimulado - 1) * 3} pagos
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-white/85 leading-relaxed">
                  {infoNivelSimulado.beneficio}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenedor interior con las tarjetas blancas estilo app Cashea */}
      <div className="space-y-4 p-3.5 sm:space-y-5 sm:p-6">
        {/* ===================================================================
            B) RECIBO OFICIAL DE PLAN CASHEA ACTIVO (si cuotasRealesMes > 0)
           =================================================================== */}
        {resumenPlanReal && (
          <div className="rounded-3xl border border-black/8 bg-white p-4 text-[#111111] shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-black uppercase tracking-wide text-[#16A34A]">
                  <span className="h-2 w-2 rounded-full bg-[#00C853]" aria-hidden="true" />
                  Plan activo · 0% interés
                </span>
                <h3 className="mt-2 text-lg sm:text-xl font-black tracking-[-0.03em] text-[#111111]">
                  Tu plan de cuotas activo ({periodoLegible})
                </h3>
                <p className="text-xs font-medium text-[#52525B]">
                  Paga cada cuota antes de su vencimiento para sumar puntos en tu Club Cashea ZR.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F6F6F2] px-3.5 py-2.5 text-left sm:text-right shrink-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#52525B]">
                  Resta por pagar
                </p>
                <p className="text-xl font-black tracking-[-0.03em] text-[#111111] tabular-nums">
                  {fmtUSD(resumenPlanReal.restanteUsd)}
                </p>
                {tasaSegura > 0 && resumenPlanReal.restanteUsd > 0 && (
                  <p className="text-[11px] font-bold text-[#52525B] tabular-nums">
                    {fmtVES(resumenPlanReal.restanteUsd * tasaSegura)}
                  </p>
                )}
              </div>
            </div>

            {/* Progreso pagado del plan */}
            <div className="mt-4 rounded-2xl bg-[#F6F6F2] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#52525B]">
                  Pagado:{' '}
                  <strong className="font-black text-[#111111] tabular-nums">
                    {fmtUSD(resumenPlanReal.pagadoUsd)}
                  </strong>{' '}
                  de{' '}
                  <strong className="font-black text-[#111111] tabular-nums">
                    {fmtUSD(resumenPlanReal.totalUsd)}
                  </strong>
                </span>
                <span className="font-black text-[#16A34A] tabular-nums">
                  {resumenPlanReal.pctPagado}% completado
                </span>
              </div>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-black/10"
                role="progressbar"
                aria-valuenow={resumenPlanReal.pctPagado}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progreso de tu plan de cuotas activo"
              >
                <div
                  className="h-full rounded-full bg-[#00C853] transition-all duration-300"
                  style={{ width: `${resumenPlanReal.pctPagado}%` }}
                />
              </div>
            </div>

            {/* Línea de tiempo vertical de cuotas reales */}
            <ol className="mt-5 space-y-0" aria-label="Cronograma de cuotas del mes">
              {resumenPlanReal.ordenadas.map((cuota, index) => {
                const esUltima = index === resumenPlanReal.ordenadas.length - 1
                const montoTotal = Number.isFinite(cuota.amount_usd) ? cuota.amount_usd : 0
                const montoPagado = Number.isFinite(cuota.paid_usd) ? cuota.paid_usd : 0
                const pendienteUsd = Math.max(
                  0,
                  Math.round((montoTotal - montoPagado) * 100) / 100
                )
                const estaPagada =
                  cuota.status === 'paid' || cuota.status === 'pagado' || pendienteUsd <= 0.01
                const esProxima = cuota.id === resumenPlanReal.proximaPendienteId
                const esInicial =
                  cuota.installment_number === 0 ||
                  /inicial/i.test(cuota.concept) ||
                  (cuota.installment_number === 1 && index === 0 && /1\s*\/|inicial/i.test(cuota.concept))

                const etiquetaTitulo = cuota.concept?.trim()
                  ? cuota.concept
                  : esInicial
                    ? 'Pago inicial'
                    : `Cuota ${cuota.installment_number ?? index + 1}${
                        cuota.total_installments ? ` de ${cuota.total_installments}` : ''
                      }`

                return (
                  <li key={cuota.id} className="relative flex gap-3.5">
                    {/* Columna de nodo + línea punteada */}
                    <div className="flex flex-col items-center">
                      {estaPagada ? (
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A] border-2 border-[#16A34A]"
                          aria-label="Cuota pagada"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            aria-hidden="true"
                            className="h-4 w-4"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3.5 8.5 6.5 11.5 12.5 4.5"
                            />
                          </svg>
                        </span>
                      ) : esProxima ? (
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFE600] text-[#111111] border-2 border-[#111111] font-black text-xs shadow-xs"
                          aria-label="Próxima cuota pendiente"
                        >
                          {index + 1}
                        </span>
                      ) : (
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F6F6F2] text-[#52525B] border-2 border-black/20 font-extrabold text-xs"
                          aria-label="Cuota programada"
                        >
                          {index + 1}
                        </span>
                      )}

                      {!esUltima && (
                        <span
                          className={[
                            'my-1 w-0.5 flex-1 min-h-6 border-l-2 border-dashed',
                            estaPagada ? 'border-[#16A34A]/50' : 'border-black/20',
                          ].join(' ')}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {/* Contenido de la cuota */}
                    <div
                      className={[
                        'mb-3.5 min-w-0 flex-1 rounded-2xl p-3.5 sm:p-4 border transition-colors',
                        esProxima
                          ? 'border-[#111111] bg-[#FFFDF0] shadow-xs'
                          : estaPagada
                            ? 'border-black/5 bg-[#F6F6F2]/70'
                            : 'border-black/10 bg-white',
                      ].join(' ')}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm sm:text-base font-black tracking-[-0.02em] text-[#111111]">
                              {etiquetaTitulo}
                            </p>
                            {estaPagada ? (
                              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-black text-[#16A34A]">
                                Pagada
                              </span>
                            ) : esProxima ? (
                              <span className="rounded-full bg-[#FFE600] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
                                Próxima a pagar
                              </span>
                            ) : (
                              <span className="rounded-full bg-black/6 px-2.5 py-0.5 text-[11px] font-bold text-[#52525B]">
                                Pendiente
                              </span>
                            )}
                          </div>

                          <p className="mt-0.5 text-xs font-medium text-[#52525B]">
                            Vence: {formatearFechaVencimientoCaracas(cuota.due_date)}
                            {montoPagado > 0 && !estaPagada
                              ? ` · Abonado ${fmtUSD(montoPagado)}`
                              : ''}
                          </p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p
                            className={[
                              'text-base sm:text-lg font-black tracking-[-0.03em] tabular-nums',
                              estaPagada ? 'text-[#16A34A]' : 'text-[#111111]',
                            ].join(' ')}
                          >
                            {fmtUSD(estaPagada ? montoTotal : pendienteUsd)}
                          </p>
                          {!estaPagada && tasaSegura > 0 && (
                            <p className="text-xs font-bold text-[#52525B] tabular-nums">
                              {fmtVES(pendienteUsd * tasaSegura)}
                            </p>
                          )}
                        </div>
                      </div>

                      {esProxima && !estaPagada && (
                        <div className="mt-3 pt-3 border-t border-black/10 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#52525B]">
                            0% interés · Tasa BCV del día de pago
                          </span>
                          <button
                            type="button"
                            onClick={() => onPagarMonto(pendienteUsd, cuota.id)}
                            className="w-full sm:w-auto min-h-11 rounded-full bg-[#FFE600] hover:bg-[#FFD600] active:scale-[0.99] border border-[#E5CE00] px-5 py-2.5 text-sm font-black tracking-tight text-[#111111] shadow-xs transition-all cursor-pointer"
                          >
                            Pagar esta cuota ahora ({fmtUSD(pendienteUsd)})
                          </button>
                        </div>
                      )}

                      {!esProxima && !estaPagada && (
                        <div className="mt-2.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => onPagarMonto(pendienteUsd, cuota.id)}
                            className="min-h-11 rounded-full bg-[#F6F6F2] hover:bg-black/10 px-4 py-2 text-xs font-extrabold text-[#111111] transition-colors cursor-pointer"
                          >
                            Adelantar esta cuota
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {/* ===================================================================
            C) SIMULADOR INTERACTIVO "Compra hoy, paga después · Línea Cotidiana"
           =================================================================== */}
        <div className="rounded-3xl border border-black/8 bg-white p-4 text-[#111111] shadow-xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#52525B]">
                Línea Cotidiana · Simulador Cashea
              </span>
              <h3 className="mt-0.5 text-lg sm:text-xl font-black tracking-[-0.03em] text-[#111111]">
                Compra hoy, paga después
              </h3>
              <p className="text-xs font-medium text-[#52525B]">
                Divide tu mensualidad o herramientas cada 14 días sin intereses.
              </p>
            </div>

            <BadgeNivelCashea nivel={nivelSimulado} size="md" />
          </div>

          {/* Selección de monto rápido + input libre en USD */}
          <div className="mt-4 rounded-2xl bg-[#F6F6F2] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label
                htmlFor="cashea-monto-usd-input"
                className="text-xs font-extrabold uppercase tracking-wide text-[#52525B]"
              >
                Monto a financiar (USD)
              </label>
              {tasaSegura > 0 && montoSimulado > 0 && (
                <span className="text-xs font-bold text-[#52525B] tabular-nums">
                  Equivale hoy a{' '}
                  <strong className="font-black text-[#111111]">
                    {fmtVES(montoSimulado * tasaSegura)}
                  </strong>
                </span>
              )}
            </div>

            {/* Chips de monto rápido */}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {montosRapidos.map((valor) => {
                const activo = Math.abs(montoSimulado - valor) < 0.01
                const esCuotaMes =
                  Number.isFinite(cuotaMensualUsd) &&
                  cuotaMensualUsd > 0 &&
                  Math.abs(valor - cuotaMensualUsd) < 0.01

                return (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setMontoInput(String(valor))}
                    className={[
                      'min-h-11 rounded-full px-4 py-2 text-xs sm:text-sm font-black tracking-tight tabular-nums transition-all cursor-pointer border',
                      activo
                        ? 'bg-[#111111] text-[#FFE600] border-[#111111] shadow-xs'
                        : 'bg-white text-[#111111] border-black/12 hover:border-[#111111]/40',
                    ].join(' ')}
                  >
                    ${valor}
                    {esCuotaMes ? ' · Mi mes' : ''}
                  </button>
                )
              })}
            </div>

            {/* Input limpio para cualquier monto en USD */}
            <div className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-black/12 bg-white px-3.5 py-2 focus-within:border-[#111111] transition-colors">
              <span className="text-xl font-black text-[#111111] select-none">$</span>
              <input
                id="cashea-monto-usd-input"
                type="number"
                inputMode="decimal"
                min={1}
                max={10000}
                step="0.01"
                value={montoInput}
                onChange={(e) => setMontoInput(e.target.value)}
                placeholder="100.00"
                className="w-full min-w-0 bg-transparent py-1 text-xl sm:text-2xl font-black tracking-[-0.03em] text-[#111111] placeholder:text-black/25 tabular-nums focus:outline-none"
              />
              <span className="rounded-full bg-[#F6F6F2] px-2.5 py-1 text-[11px] font-extrabold text-[#52525B] shrink-0">
                USD
              </span>
            </div>
          </div>

          {/* Toggle "Modo Más Cuotas" */}
          <div className="mt-3.5">
            {puedeMasCuotasSim ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#F6F6F2] p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-black text-[#111111]">Modo Más Cuotas</span>
                    <span className="rounded-full bg-[#FFE600] px-2 py-0.5 text-[10px] font-black uppercase text-[#111111]">
                      Nivel {nivelSimulado}+
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[#52525B]">
                    {masCuotas
                      ? 'Activado: Inicial + 3 cuotas cada 14 días (0% interés).'
                      : 'Estándar: Inicial + 2 cuotas cada 14 días (0% interés).'}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={masCuotas}
                  aria-label="Activar Modo Más Cuotas (3 cuotas quincenales)"
                  onClick={() => setMasCuotas((prev) => !prev)}
                  className={[
                    'min-h-11 rounded-full px-4 py-2 text-xs font-black tracking-tight transition-all cursor-pointer flex items-center gap-2 border',
                    masCuotas
                      ? 'bg-[#111111] text-[#FFE600] border-[#111111]'
                      : 'bg-white text-[#111111] border-black/15 hover:border-[#111111]',
                  ].join(' ')}
                >
                  <span>{masCuotas ? '3 cuotas' : '2 cuotas'}</span>
                  <span
                    className={[
                      'inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors',
                      masCuotas ? 'bg-[#FFE600]' : 'bg-black/20',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'h-4 w-4 rounded-full transition-transform',
                        masCuotas ? 'translate-x-4 bg-[#111111]' : 'translate-x-0 bg-white',
                      ].join(' ')}
                    />
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-dashed border-black/15 bg-[#F6F6F2] p-3.5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/8 text-[#52525B]">
                    <svg
                      viewBox="0 0 16 16"
                      fill="currentColor"
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                    >
                      <path d="M8 1.5a3.5 3.5 0 0 0-3.5 3.5v2H3.75A1.75 1.75 0 0 0 2 8.75v4.5C2 14.216 2.784 15 3.75 15h8.5A1.75 1.75 0 0 0 14 13.25v-4.5A1.75 1.75 0 0 0 12.25 7H11.5V5A3.5 3.5 0 0 0 8 1.5ZM10 7V5a2 2 0 1 0-4 0v2h4Z" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-[#111111]">
                      Modo Más Cuotas (3 cuotas quincenales)
                    </p>
                    <p className="text-xs font-medium text-[#52525B]">
                      Disponible desde Nivel 4 · Ahora divides en inicial + 2 cuotas sin interés.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNivelSimulado(4)
                    setMasCuotas(true)
                  }}
                  className="min-h-11 rounded-full bg-white hover:bg-[#FFE600]/30 border border-black/15 px-3.5 py-2 text-xs font-extrabold text-[#111111] transition-colors cursor-pointer shrink-0"
                >
                  Simular Nivel 4
                </button>
              </div>
            )}
          </div>

          {/* Línea de tiempo vertical idéntica al checkout de Cashea */}
          <div className="mt-5">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#52525B]">
              Así quedan tus pagos ({1 + numCuotasSim} entregas · 0% interés)
            </p>

            <ol className="space-y-0" aria-label="Desglose simulado de cuotas Cashea">
              {/* Nodo 1: HOY · Pago Inicial */}
              <li className="relative flex gap-3.5">
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#FFE600] text-[#111111] shadow-xs">
                    <svg
                      viewBox="0 0 16 16"
                      fill="currentColor"
                      aria-hidden="true"
                      className="h-4 w-4"
                    >
                      <path d="M9.4 1.3a.6.6 0 0 1 .55.77L8.78 6h3.47a.6.6 0 0 1 .47.97l-6.1 7.5a.6.6 0 0 1-1.02-.57L6.95 9.8H3.75a.6.6 0 0 1-.48-.96l5.65-7.3a.6.6 0 0 1 .48-.24Z" />
                    </svg>
                  </span>
                  <span
                    className="my-1 w-0.5 flex-1 min-h-6 border-l-2 border-dashed border-[#111111]/30"
                    aria-hidden="true"
                  />
                </div>

                <div className="mb-3.5 min-w-0 flex-1 rounded-2xl border-2 border-[#111111] bg-[#FFFDF0] p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#FFE600] px-2.5 py-0.5 text-[11px] font-black uppercase text-[#111111]">
                          Hoy
                        </span>
                        <p className="text-sm sm:text-base font-black tracking-[-0.02em] text-[#111111]">
                          Pago inicial ({inicialPctSim}%)
                        </p>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#52525B]">
                        Activa tu solvencia de inmediato
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-xl sm:text-2xl font-black tracking-[-0.03em] text-[#111111] tabular-nums">
                        {fmtUSD(inicialSimUsd)}
                      </p>
                      {tasaSegura > 0 && (
                        <p className="text-xs font-bold text-[#52525B] tabular-nums">
                          {fmtVES(inicialSimUsd * tasaSegura)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </li>

              {/* Nodos siguientes: Cuotas cada 14 días */}
              {cuotasSimuladas.map((montoCuota, idx) => {
                const numeroCuota = idx + 1
                const dias = 14 * numeroCuota
                const fechaEstimada = formatearFechaMasDiasCaracas(hoyISO, dias)
                const esUltima = idx === cuotasSimuladas.length - 1

                return (
                  <li key={numeroCuota} className="relative flex gap-3.5">
                    <div className="flex flex-col items-center">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#111111]/25 bg-white text-xs font-black text-[#111111]">
                        {numeroCuota}
                      </span>
                      {!esUltima && (
                        <span
                          className="my-1 w-0.5 flex-1 min-h-6 border-l-2 border-dashed border-[#111111]/25"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div
                      className={[
                        'min-w-0 flex-1 rounded-2xl border border-black/10 bg-[#F6F6F2] p-3.5 sm:p-4',
                        esUltima ? '' : 'mb-3.5',
                      ].join(' ')}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm sm:text-base font-black tracking-[-0.02em] text-[#111111]">
                              Cuota {numeroCuota} · {fechaEstimada}
                            </p>
                            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-black text-[#16A34A]">
                              0% interés
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-[#52525B]">
                            En {dias} días · Pagadero en USD o Bs. a tasa BCV del día
                          </p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-lg sm:text-xl font-black tracking-[-0.03em] text-[#111111] tabular-nums">
                            {fmtUSD(montoCuota)}
                          </p>
                          {tasaSegura > 0 && (
                            <p className="text-xs font-bold text-[#52525B] tabular-nums">
                              {fmtVES(montoCuota * tasaSegura)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          {/* Aviso si está simulando un nivel distinto al suyo real */}
          {nivelSimulado !== nivelReal && (
            <div className="mt-4 rounded-2xl border border-[#E5CE00] bg-[#FFFDF0] p-3 text-xs font-semibold text-[#111111]">
              Estás viendo la simulación de <strong>Nivel {nivelSimulado}</strong> ({inicialPctSim}%
              de inicial). Tu cuenta actualmente está en{' '}
              <strong>
                Nivel {nivelReal} ({infoNivelActual.inicialPct}% de inicial)
              </strong>
              .
            </div>
          )}

          {/* Acciones finales estilo Cashea (botones píldora min-h-12 font-black) */}
          <div className="mt-5 flex flex-col gap-2.5">
            {cuotasRealesMes.length === 0 ? (
              <>
                <button
                  type="button"
                  disabled={activandoPlan}
                  onClick={() => {
                    const usarMasCuotasReal = nivelReal >= 4 ? masCuotas : false
                    void onActivarPlanMes(usarMasCuotasReal)
                  }}
                  className="w-full min-h-12 rounded-full bg-[#111111] hover:bg-[#1A1A1A] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed px-5 py-3 text-sm sm:text-base font-black tracking-[-0.01em] text-[#FFE600] shadow-md transition-all cursor-pointer"
                >
                  {activandoPlan
                    ? 'Activando tu plan Cashea...'
                    : `Activar plan Cashea para mi mes (${periodoActual})`}
                </button>

                <button
                  type="button"
                  disabled={activandoPlan || inicialSimUsd <= 0}
                  onClick={() => onPagarMonto(inicialSimUsd)}
                  className="w-full min-h-12 rounded-full bg-[#FFE600] hover:bg-[#FFD600] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed border border-[#E5CE00] px-5 py-3 text-sm sm:text-base font-black tracking-[-0.01em] text-[#111111] transition-all cursor-pointer"
                >
                  Reportar inicial de {fmtUSD(inicialSimUsd)} ahora
                </button>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={inicialSimUsd <= 0}
                  onClick={() => onPagarMonto(inicialSimUsd)}
                  className="w-full min-h-12 rounded-full bg-[#FFE600] hover:bg-[#FFD600] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed border border-[#E5CE00] px-5 py-3 text-sm font-black tracking-[-0.01em] text-[#111111] transition-all cursor-pointer"
                >
                  Abonar inicial simulada ({fmtUSD(inicialSimUsd)})
                </button>

                <button
                  type="button"
                  disabled={montoSimulado <= 0}
                  onClick={() => onPagarMonto(montoSimulado)}
                  className="w-full min-h-12 rounded-full bg-[#111111] hover:bg-[#1A1A1A] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 text-sm font-black tracking-[-0.01em] text-[#FFE600] transition-all cursor-pointer"
                >
                  Abonar monto simulado ({fmtUSD(montoSimulado)})
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default ExperienciaCashea
