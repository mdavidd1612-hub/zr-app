'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { Select } from '@/components/ui/Select'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { SplashZRCash } from '@/components/ui/SplashZRCash'
import {
  IconoAviso,
  IconoCamara,
  IconoCheck,
  IconoFinanzas,
  IconoOjo,
  IconoReloj,
} from '@/components/ui/Iconos'
import {
  BANCOS_VENEZUELA,
  CANALES_PAGO,
  TIPOS_PAGO,
  calcularAlertaCicloMes,
  etiquetaVigenciaTasa,
  fmtTasa,
  fmtUSD,
  fmtVES,
  hoyCaracasISO,
  periodoActualCaracas,
  type CanalPago,
  type TipoPago,
} from '@/lib/bcv'
import {
  BadgeNivelCashea,
  ExperienciaCashea,
  type CuotaCasheaReal,
} from '@/components/pagos/ExperienciaCashea'
import { ReciboDigitalModal, type DatosReciboZRCash } from '@/components/pagos/ReciboDigitalModal'
import { comprimirSiPesa } from '@/lib/comprimir'

interface CuentaPago {
  id: string
  channel: CanalPago
  label: string
  bank_name: string | null
  account_holder: string | null
  rif_or_id: string | null
  phone_or_account: string | null
  instructions: string | null
  currency: 'VES' | 'USD'
}

interface CargoEstudiante {
  id: string
  period_month: string
  charge_type: string
  concept: string
  amount_usd: number
  paid_usd: number
  due_date: string | null
  installment_number: number | null
  total_installments: number | null
  status: string
}

interface ReportePago {
  id: string
  period_month: string
  payment_type: TipoPago
  concept: string | null
  payment_channel: CanalPago
  destination_account_label: string | null
  origin_bank: string | null
  reference_number: string | null
  payment_date: string
  bcv_rate_applied: number
  original_currency: 'VES' | 'USD'
  reported_amount_ves: number
  reported_amount_usd: number
  approved_amount_ves: number | null
  approved_amount_usd: number | null
  receipt_folio: string | null
  receipt_path: string | null
  status: 'pendiente' | 'aprobado' | 'rechazado'
  rejection_reason: string | null
  created_at: string
}

type PestanaPagos = 'estado' | 'reportar' | 'cashea'

const CUENTAS_FALLBACK: CuentaPago[] = [
  {
    id: 'fallback-pm',
    channel: 'pago_movil',
    label: 'Pago Móvil ZR Mecademy',
    bank_name: 'Banesco (0134)',
    account_holder: 'ZR Mecademy',
    rif_or_id: 'Consultar RIF en sede',
    phone_or_account: '0412-8217792',
    instructions: 'Paga en Bolívares a la tasa BCV vigente y adjunta el capture.',
    currency: 'VES',
  },
  {
    id: 'fallback-binance',
    channel: 'binance',
    label: 'Binance Pay (USDT)',
    bank_name: 'Binance',
    account_holder: 'ZR Mecademy',
    rif_or_id: 'USDT 1:1',
    phone_or_account: 'pagos@zrmecademy.com',
    instructions: 'Adjunta el capture con el Order ID de Binance.',
    currency: 'USD',
  },
]

export default function MisPagosPage() {
  const router = useRouter()
  const [cargando, setCargando] = useState(true)
  const [pestana, setPestana] = useState<PestanaPagos>('estado')

  const [userId, setUserId] = useState<string | null>(null)
  const [esVistaAdmin, setEsVistaAdmin] = useState(false)
  const [nombreEstudiante, setNombreEstudiante] = useState('')
  const [cedulaEstudiante, setCedulaEstudiante] = useState('')
  const [programaNombre, setProgramaNombre] = useState<string | null>(null)
  const [estadoSolvencia, setEstadoSolvencia] = useState<'solvente' | 'solvente_pendiente' | 'no_solvente'>('solvente')

  // Perfil financiero y estado del mes
  const [cuotaMensualUsd, setCuotaMensualUsd] = useState<number>(100)
  const [saldoFavorUsd, setSaldoFavorUsd] = useState<number>(0)
  const [nivelPuntualidad, setNivelPuntualidad] = useState<number>(1)
  const [pagosPuntuales, setPagosPuntuales] = useState<number>(0)
  const [cargos, setCargos] = useState<CargoEstudiante[]>([])
  const [reportes, setReportes] = useState<ReportePago[]>([])
  const [cuentas, setCuentas] = useState<CuentaPago[]>([])
  const [copiadoId, setCopiadoId] = useState<string | null>(null)

  // Tasa oficial BCV vigente (hoy / viernes->lunes)
  const hoyISO = useMemo(() => hoyCaracasISO(), [])
  const periodoActual = useMemo(() => periodoActualCaracas(), [])
  const [tasaHoy, setTasaHoy] = useState<number>(0)
  const [fechaTasaHoy, setFechaTasaHoy] = useState<string>(hoyISO)
  const [esTasaLunes, setEsTasaLunes] = useState<boolean>(false)

  // Formulario de reporte de pago (3 pasos claros estilo Cashea)
  const [pasoForm, setPasoForm] = useState<1 | 2 | 3>(1)
  const [tipoPago, setTipoPago] = useState<TipoPago>('mensualidad')
  const [cargoSeleccionadoId, setCargoSeleccionadoId] = useState<string>('')
  const [concepto, setConcepto] = useState<string>('')
  const [canal, setCanal] = useState<CanalPago>('pago_movil')
  const [cuentaDestinoId, setCuentaDestinoId] = useState<string>('')
  const [bancoOrigen, setBancoOrigen] = useState<string>(BANCOS_VENEZUELA[1])
  const [bancoOtro, setBancoOtro] = useState<string>('')
  const [referencia, setReferencia] = useState<string>('')
  const [fechaPago, setFechaPago] = useState<string>(hoyISO)
  const [tasaFechaPago, setTasaFechaPago] = useState<number>(0)
  const [cargandoTasaFecha, setCargandoTasaFecha] = useState<boolean>(false)
  const [monedaCaptura, setMonedaCaptura] = useState<'VES' | 'USD'>('VES')
  const [montoDigitado, setMontoDigitado] = useState<string>('')
  const [archivoCapture, setArchivoCapture] = useState<File | null>(null)
  const [enviando, setEnviando] = useState<boolean>(false)
  const [mensajeExito, setMensajeExito] = useState<string | null>(null)
  const [errorForm, setErrorForm] = useState<string | null>(null)

  // Visor de comprobante propio y recibo digital verificado
  const [captureUrlVista, setCaptureUrlVista] = useState<string | null>(null)
  const [reciboAbierto, setReciboAbierto] = useState<DatosReciboZRCash | null>(null)

  // Activación real del plan de cuotas Cashea del mes
  const [activandoCashea, setActivandoCashea] = useState<boolean>(false)

  async function pedirTasa(fecha: string): Promise<{ tasa: number; fecha: string; esTasaLunes: boolean }> {
    try {
      const res = await fetch(`/api/bcv?fecha=${encodeURIComponent(fecha)}`, { cache: 'no-store' })
      if (!res.ok) return { tasa: 0, fecha, esTasaLunes: false }
      const json = (await res.json()) as { tasa?: number; fecha?: string; esTasaLunes?: boolean }
      return {
        tasa: Number(json.tasa ?? 0),
        fecha: json.fecha ?? fecha,
        esTasaLunes: Boolean(json.esTasaLunes),
      }
    } catch {
      return { tasa: 0, fecha, esTasaLunes: false }
    }
  }

  async function cargarDatos() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.replace('/login')
      return
    }

    const [{ data: perfil }, infoTasa] = await Promise.all([
      supabase.from('profiles').select('full_name, cedula, role').eq('id', user.id).maybeSingle(),
      pedirTasa(hoyISO),
    ])

    if (infoTasa.tasa > 0) {
      setTasaHoy(infoTasa.tasa)
      setFechaTasaHoy(infoTasa.fecha)
      setEsTasaLunes(infoTasa.esTasaLunes)
      setTasaFechaPago(infoTasa.tasa)
    }

    const rol = perfil?.role
    const simulandoAdmin = rol === 'super_admin' || rol === 'admin' || rol === 'direccion_academica'
    setEsVistaAdmin(simulandoAdmin)

    // Si es un admin en vista de recorrido, tomamos un estudiante real de muestra
    // para que pueda ver cómo luce Mis Pagos con datos vivos.
    let targetStudentId = user.id
    if (simulandoAdmin) {
      const { data: primerEst } = await supabase
        .from('v_students')
        .select('id, full_name, cedula, payment_status, cohorts(name, modules(programs(name)))')
        .limit(1)
        .maybeSingle()
      if (primerEst && primerEst.id) {
        targetStudentId = primerEst.id
        setNombreEstudiante(primerEst.full_name ?? 'Estudiante Demo')
        setCedulaEstudiante(primerEst.cedula ?? '')
        setEstadoSolvencia((primerEst.payment_status as 'solvente' | 'solvente_pendiente' | 'no_solvente') ?? 'solvente')
        const coh = primerEst.cohorts as { name?: string; modules?: { programs?: { name?: string } | null } | null } | null
        setProgramaNombre(coh?.modules?.programs?.name ?? coh?.name ?? null)
      } else {
        setNombreEstudiante(perfil?.full_name ?? 'Vista Estudiante')
        setCedulaEstudiante(perfil?.cedula ?? 'V-00000000')
      }
    } else {
      setNombreEstudiante(perfil?.full_name ?? '')
      setCedulaEstudiante(perfil?.cedula ?? '')
      const { data: est } = await supabase
        .from('v_students')
        .select('payment_status, cohorts(name, modules(programs(name)))')
        .eq('id', user.id)
        .maybeSingle()
      if (est) {
        setEstadoSolvencia((est.payment_status as 'solvente' | 'solvente_pendiente' | 'no_solvente') ?? 'solvente')
        const coh = est.cohorts as { name?: string; modules?: { programs?: { name?: string } | null } | null } | null
        setProgramaNombre(coh?.modules?.programs?.name ?? coh?.name ?? null)
      }
    }
    setUserId(targetStudentId)

    // Cargar tablas nuevas de la migración 254 (con tolerancia si aún no aplican la migración)
    const [resBilling, resCharges, resReports, resAccounts] = await Promise.all([
      supabase.from('student_billing_profiles').select('*').eq('student_id', targetStudentId).maybeSingle(),
      supabase.from('student_charges').select('*').eq('student_id', targetStudentId).neq('status', 'anulado').order('period_month', { ascending: false }),
      supabase.from('payment_reports').select('*').eq('student_id', targetStudentId).order('created_at', { ascending: false }).limit(20),
      supabase.from('payment_accounts').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    ])

    if (resBilling.data) {
      const fee = Number(resBilling.data.monthly_fee_usd ?? 100)
      const lvl = Number(resBilling.data.punctuality_level ?? 1)
      setCuotaMensualUsd(fee)
      setSaldoFavorUsd(Number((resBilling.data as { credit_balance_usd?: number }).credit_balance_usd ?? 0))
      setNivelPuntualidad(lvl)
      setPagosPuntuales(Number(resBilling.data.on_time_payments_count ?? 0))
    }

    if (resCharges.data) {
      setCargos(
        resCharges.data.map((c) => ({
          id: String(c.id),
          period_month: String(c.period_month),
          charge_type: String(c.charge_type),
          concept: String(c.concept),
          amount_usd: Number(c.amount_usd),
          paid_usd: Number(c.paid_usd),
          due_date: c.due_date ? String(c.due_date) : null,
          installment_number: c.installment_number !== null && c.installment_number !== undefined ? Number(c.installment_number) : null,
          total_installments: c.total_installments !== null && c.total_installments !== undefined ? Number(c.total_installments) : null,
          status: String(c.status),
        })),
      )
    }

    if (resReports.data) {
      setReportes(
        resReports.data.map((r) => ({
          id: String(r.id),
          period_month: String(r.period_month),
          payment_type: r.payment_type as TipoPago,
          concept: r.concept ? String(r.concept) : null,
          payment_channel: r.payment_channel as CanalPago,
          destination_account_label: r.destination_account_label ? String(r.destination_account_label) : null,
          origin_bank: r.origin_bank ? String(r.origin_bank) : null,
          reference_number: r.reference_number ? String(r.reference_number) : null,
          payment_date: String(r.payment_date),
          bcv_rate_applied: Number(r.bcv_rate_applied),
          original_currency: (r.original_currency as 'VES' | 'USD') ?? 'VES',
          reported_amount_ves: Number(r.reported_amount_ves ?? 0),
          reported_amount_usd: Number(r.reported_amount_usd ?? 0),
          approved_amount_ves: r.approved_amount_ves !== null ? Number(r.approved_amount_ves) : null,
          approved_amount_usd: r.approved_amount_usd !== null ? Number(r.approved_amount_usd) : null,
          receipt_folio: (r as { receipt_folio?: string | null }).receipt_folio ?? null,
          receipt_path: r.receipt_path ? String(r.receipt_path) : null,
          status: r.status as 'pendiente' | 'aprobado' | 'rechazado',
          rejection_reason: r.rejection_reason ? String(r.rejection_reason) : null,
          created_at: String(r.created_at),
        })),
      )
    }

    const listaCuentas =
      resAccounts.data && resAccounts.data.length > 0
        ? (resAccounts.data as unknown as CuentaPago[])
        : CUENTAS_FALLBACK
    setCuentas(listaCuentas)
    if (listaCuentas[0]) setCuentaDestinoId(listaCuentas[0].id)

    setCargando(false)
  }

  useEffect(() => {
    void cargarDatos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Cuando el estudiante cambia la fecha en que hizo el pago (ej. viernes pasado),
  // consultamos automáticamente la tasa oficial BCV de ese día exacto.
  useEffect(() => {
    if (!fechaPago) return
    let activo = true
    setCargandoTasaFecha(true)
    void pedirTasa(fechaPago).then((info) => {
      if (!activo) return
      if (info.tasa > 0) setTasaFechaPago(info.tasa)
      setCargandoTasaFecha(false)
    })
    return () => {
      activo = false
    }
  }, [fechaPago])

  // Cálculos del mes actual: cuánto es su cuota, cuánto ha abonado y cuánto debe
  const cargosMesActual = cargos.filter((c) => c.period_month === periodoActual)
  const otrosCargosAbiertos = cargos.filter(
    (c) => c.period_month !== periodoActual && (c.status === 'pendiente' || c.status === 'abonado'),
  )

  const totalMesUsd =
    cargosMesActual.length > 0
      ? cargosMesActual.reduce((acc, c) => acc + c.amount_usd, 0)
      : cuotaMensualUsd

  const abonadoMesUsd =
    cargosMesActual.length > 0
      ? cargosMesActual.reduce((acc, c) => acc + c.paid_usd, 0)
      : reportes
          .filter((r) => r.period_month === periodoActual && r.status === 'aprobado' && r.payment_type === 'mensualidad')
          .reduce((acc, r) => acc + (r.approved_amount_usd ?? r.reported_amount_usd), 0)

  const deudaAnteriorUsd = otrosCargosAbiertos.reduce((acc, c) => acc + Math.max(0, c.amount_usd - c.paid_usd), 0)
  const pendienteMesUsd = Math.max(0, totalMesUsd - abonadoMesUsd)
  const saldoTotalPendienteUsd = Math.round((pendienteMesUsd + deudaAnteriorUsd) * 100) / 100
  const saldoTotalPendienteVes = tasaHoy > 0 ? saldoTotalPendienteUsd * tasaHoy : 0
  const porcentajeAbonado = totalMesUsd > 0 ? Math.min(100, Math.round((abonadoMesUsd / totalMesUsd) * 100)) : 100
  const pagosEnRevision = reportes.filter((r) => r.status === 'pendiente')

  const alertaCiclo = calcularAlertaCicloMes(saldoTotalPendienteUsd)

  // Conversión bidireccional en vivo del formulario
  const valorNum = parseFloat(montoDigitado.replace(',', '.')) || 0
  const tasaActivaForm = tasaFechaPago > 0 ? tasaFechaPago : tasaHoy
  const equivalenteUsdForm =
    monedaCaptura === 'USD'
      ? valorNum
      : tasaActivaForm > 0
      ? Math.round((valorNum / tasaActivaForm) * 100) / 100
      : 0
  const equivalenteVesForm =
    monedaCaptura === 'VES'
      ? valorNum
      : tasaActivaForm > 0
      ? Math.round(valorNum * tasaActivaForm * 100) / 100
      : 0

  function copiarDatosCuenta(c: CuentaPago) {
    const lineas = [
      c.label,
      c.bank_name ? `Banco: ${c.bank_name}` : '',
      c.rif_or_id ? `RIF/ID: ${c.rif_or_id}` : '',
      c.phone_or_account ? `Dato: ${c.phone_or_account}` : '',
      saldoTotalPendienteUsd > 0 && c.currency === 'VES' && tasaHoy > 0
        ? `Monto sugerido Bs.: ${saldoTotalPendienteVes.toFixed(2)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
    void navigator.clipboard?.writeText(lineas)
    setCopiadoId(c.id)
    setTimeout(() => setCopiadoId((prev) => (prev === c.id ? null : prev)), 2200)
  }

  function iniciarReporteConMonto(usdSugerido?: number, cargoId?: string) {
    setErrorForm(null)
    setMensajeExito(null)
    if (cargoId) setCargoSeleccionadoId(cargoId)
    if (usdSugerido && usdSugerido > 0) {
      if (monedaCaptura === 'VES' && tasaHoy > 0) {
        setMontoDigitado((usdSugerido * tasaHoy).toFixed(2))
      } else {
        setMontoDigitado(usdSugerido.toFixed(2))
      }
    }
    setPasoForm(1)
    setPestana('reportar')
  }

  async function enviarReportePago(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setErrorForm(null)

    if (valorNum <= 0) {
      setErrorForm('Ingresa el monto exacto que pagaste.')
      return
    }
    if (tasaActivaForm <= 0) {
      setErrorForm('No tenemos tasa BCV cargada para esa fecha. Verifica tu conexión.')
      return
    }
    if ((canal === 'pago_movil' || canal === 'transferencia' || canal === 'binance' || canal === 'zelle') && !referencia.trim()) {
      setErrorForm('Escribe el número de referencia o ID de operación del comprobante.')
      return
    }
    if (!archivoCapture && canal !== 'efectivo') {
      setErrorForm('Adjunta la foto o capture del comprobante para que Administración lo valide.')
      return
    }

    setEnviando(true)
    const supabase = createClient()

    let rutaCapture: string | null = null
    if (archivoCapture) {
      const { archivo: archivoListo } = await comprimirSiPesa(archivoCapture, 300 * 1024)
      const ext = (archivoListo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
      const ruta = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || 'jpg'}`
      const { error: errSubida } = await supabase.storage
        .from('comprobantes-pago')
        .upload(ruta, archivoListo, { cacheControl: '3600', upsert: false })
      if (errSubida) {
        setEnviando(false)
        setErrorForm(`No se pudo subir el capture (${errSubida.message}). Verifica que la migración 254 esté aplicada.`)
        return
      }
      rutaCapture = ruta
    }

    const cuentaElegida = cuentas.find((c) => c.id === cuentaDestinoId)
    const bancoFinal =
      canal === 'pago_movil' || canal === 'transferencia'
        ? bancoOrigen === 'OTRO'
          ? bancoOtro.trim()
          : bancoOrigen
        : bancoOtro.trim() || CANALES_PAGO.find((x) => x.id === canal)?.label || null

    const { error: errInsert } = await supabase.from('payment_reports').insert({
      student_id: userId,
      charge_id: cargoSeleccionadoId || null,
      period_month: fechaPago.slice(0, 7) || periodoActual,
      payment_type: tipoPago,
      concept: concepto.trim() || TIPOS_PAGO.find((t) => t.id === tipoPago)?.label || 'Pago reportado',
      payment_channel: canal,
      destination_account_id: cuentaElegida && !cuentaElegida.id.startsWith('fallback-') ? cuentaElegida.id : null,
      destination_account_label: cuentaElegida?.label ?? null,
      origin_bank: bancoFinal,
      reference_number: referencia.trim() || null,
      payment_date: fechaPago,
      bcv_rate_applied: tasaActivaForm,
      original_currency: monedaCaptura,
      reported_amount_ves: equivalenteVesForm,
      reported_amount_usd: equivalenteUsdForm,
      receipt_path: rutaCapture,
      status: 'pendiente',
    })

    setEnviando(false)
    if (errInsert) {
      setErrorForm(errInsert.message)
      return
    }

    setMensajeExito('Tu pago fue enviado a Administración. En cuanto validen el capture se descontará de tu saldo.')
    setReferencia('')
    setConcepto('')
    setMontoDigitado('')
    setArchivoCapture(null)
    setPasoForm(1)
    setPestana('estado')
    await cargarDatos()
  }

  async function verCapture(path: string) {
    const supabase = createClient()
    const { data } = await supabase.storage.from('comprobantes-pago').createSignedUrl(path, 300)
    if (data?.signedUrl) setCaptureUrlVista(data.signedUrl)
  }

  async function activarPlanCasheaMes(masCuotas: boolean) {
    if (!userId) return
    setErrorForm(null)
    setMensajeExito(null)
    setActivandoCashea(true)
    const supabase = createClient()
    const { error: errRpc } = await supabase.rpc('activar_plan_cashea_mes' as never, {
      p_student_id: userId,
      p_period_month: periodoActual,
      p_mas_cuotas: masCuotas,
    } as never)
    setActivandoCashea(false)
    if (errRpc) {
      setErrorForm(errRpc.message)
      return
    }
    setMensajeExito('Plan Cashea × ZR activado para este mes. Ya puedes pagar tu inicial y tus cuotas sin interés.')
    await cargarDatos()
  }

  if (cargando) {
    return (
      <div className="zrcash-scope min-h-dvh bg-[#F5F5F0]">
        <SplashZRCash />
        <PantallaEsqueleto />
      </div>
    )
  }

  const cuotasCasheaMes: CuotaCasheaReal[] = cargosMesActual
    .filter((c) => c.charge_type === 'cuota_cashea')
    .sort((a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0))
    .map((c) => ({
      id: c.id,
      concept: c.concept,
      amount_usd: c.amount_usd,
      paid_usd: c.paid_usd,
      due_date: c.due_date,
      installment_number: c.installment_number,
      total_installments: c.total_installments,
      status: c.status,
    }))

  return (
    <div className="zrcash-scope min-h-dvh space-y-6 bg-[#F5F5F0] px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))] text-[#111111]">
      <SplashZRCash />
      <BotonVolver href="/" />

      {/* Header oficial ZR Cash (Amarillo #FFE600, Negro #111111 y Blanco) */}
      <header className="overflow-hidden rounded-[26px] border border-[#111111]/12 bg-[#FFE600] p-5 text-[#111111] shadow-[0_12px_32px_-12px_rgba(17,17,17,0.18)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-zr-cash-192.png"
              alt="ZR Cash"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-2xl ring-2 ring-[#111111]/15 shadow-xs"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="zr-display text-2xl font-black tracking-[-0.03em] text-[#111111] sm:text-3xl">
                  ZR <span className="rounded-xl bg-[#111111] px-2.5 py-0.5 text-xl text-[#FFE600] sm:text-2xl">Cash</span>
                </h1>
              </div>
              <p className="mt-1 truncate text-xs font-bold text-[#111111]/75">
                {programaNombre ? programaNombre : 'Pagos, Tasa BCV y Cuotas 0%'}
              </p>
            </div>
          </div>
          <BadgeNivelCashea nivel={nivelPuntualidad} size="md" />
        </div>
      </header>

      {esVistaAdmin && (
        <div className="rounded-2xl border border-[#111111]/15 bg-white px-4 py-3 text-xs text-[#111111] shadow-2xs">
          <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-black text-[#111111]">Vista de prueba</span>{' '}
          Estás previsualizando <strong>ZR Cash</strong> del estudiante{' '}
          <span className="font-bold">{nombreEstudiante}</span> ({cedulaEstudiante}).
        </div>
      )}

      {mensajeExito && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950">
          <IconoCheck size={20} className="mt-0.5 shrink-0 text-emerald-600" />
          <p>{mensajeExito}</p>
        </div>
      )}

      {/* Alerta automática según calendario del mes: Día 15 / 20-25 / Fin de mes */}
      {alertaCiclo.nivel !== 'ninguna' && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            alertaCiclo.nivel === 'critica'
              ? 'border-zr-error/50 bg-zr-error/15 text-zr-text'
              : alertaCiclo.nivel === 'advertencia'
              ? 'border-zr-warning/50 bg-zr-warning/15 text-zr-text'
              : 'border-zr-blue/40 bg-zr-blue/12 text-zr-text'
          }`}
        >
          <IconoAviso
            size={22}
            className={`mt-0.5 shrink-0 ${
              alertaCiclo.nivel === 'critica'
                ? 'text-zr-error'
                : alertaCiclo.nivel === 'advertencia'
                ? 'text-zr-warning'
                : 'text-zr-blue-light'
            }`}
          />
          <div className="space-y-1 text-xs leading-relaxed sm:text-sm">
            <p className="font-bold">{alertaCiclo.titulo}</p>
            <p className="text-zr-text-muted">{alertaCiclo.detalle}</p>
          </div>
        </div>
      )}

      {/* Selector de pestañas unificado estilo ZR Cash (Negro + Amarillo #FFE600) */}
      <ToggleSwitch
        variante="zrcash"
        valor={pestana}
        onChange={setPestana}
        opciones={[
          { id: 'estado', label: 'Mi saldo' },
          { id: 'reportar', label: 'Reportar pago' },
          { id: 'cashea', label: 'Cuotas 0%' },
        ]}
      />

      {/* =====================================================================
          PESTAÑA 1: ESTADO DE CUENTA, MONTO USD + BS. BCV Y CUENTAS RECEPTORAS
         ===================================================================== */}
      {pestana === 'estado' && (
        <div className="space-y-6">
          {/* Tarjeta principal oscura estilo Cashea con montos en Blanco y Amarillo #FFE600 */}
          <div className="relative overflow-hidden rounded-[26px] border border-[#111111] bg-[#111111] p-5 text-white shadow-[0_18px_40px_-16px_rgba(17,17,17,0.45)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#FFE600]">
                Saldo por pagar este mes
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  estadoSolvencia === 'no_solvente'
                    ? 'bg-red-500/20 text-red-300'
                    : saldoTotalPendienteUsd <= 0.01
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-[#FFE600] text-[#111111]'
                }`}
              >
                {estadoSolvencia === 'no_solvente'
                  ? 'Bloqueado por mora'
                  : saldoTotalPendienteUsd <= 0.01
                  ? 'Solvente · Al día'
                  : pagosEnRevision.length > 0
                  ? `${pagosEnRevision.length} pago en revisión`
                  : 'Pendiente del mes'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="zr-display text-4xl font-black tabular-nums text-white sm:text-5xl">
                {fmtUSD(saldoTotalPendienteUsd)}
              </p>
              {tasaHoy > 0 && (
                <p className="text-lg font-extrabold tabular-nums text-[#FFE600] sm:text-xl">
                  ≈ {fmtVES(saldoTotalPendienteVes)}
                </p>
              )}
            </div>

            {/* Píldora de Tasa Oficial BCV */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 font-semibold text-zinc-200">
                <IconoReloj size={14} className="text-[#FFE600]" />
                {tasaHoy > 0 ? (
                  <>
                    {esTasaLunes
                      ? `Tasa BCV del lunes (${fechaTasaHoy}): ${fmtTasa(tasaHoy)} / $`
                      : `${etiquetaVigenciaTasa(fechaTasaHoy, true)}: ${fmtTasa(tasaHoy)} / $`}
                  </>
                ) : (
                  'Consultando tasa BCV oficial…'
                )}
              </span>
              {saldoFavorUsd > 0.01 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 font-extrabold text-emerald-300">
                  Saldo a favor disponible: {fmtUSD(saldoFavorUsd)}
                </span>
              )}
            </div>

            {/* Barra de progreso del mes */}
            <div className="mt-5 space-y-2 rounded-2xl border border-white/12 bg-white/[0.06] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  Mensualidad del mes: <strong className="text-white">{fmtUSD(totalMesUsd)}</strong>
                </span>
                <span className="font-extrabold text-[#FFE600]">Abonado: {fmtUSD(abonadoMesUsd)}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-[#FFE600] transition-all duration-500"
                  style={{ width: `${porcentajeAbonado}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>{porcentajeAbonado}% completado</span>
                <span>Resta: {fmtUSD(pendienteMesUsd)}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => iniciarReporteConMonto(saldoTotalPendienteUsd > 0 ? saldoTotalPendienteUsd : undefined)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#FFE600] px-5 text-sm font-black text-[#111111] shadow-md transition-transform hover:bg-[#FFD600] active:scale-[0.99]"
              >
                <IconoFinanzas size={18} />
                <span>{saldoTotalPendienteUsd > 0 ? 'Ya pagué · Subir capture' : 'Reportar otro pago'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPestana('cashea')}
                className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#FFE600]/45 bg-white/10 px-5 text-sm font-extrabold text-[#FFE600] transition-colors hover:bg-white/15"
              >
                <span>Plan Cuotas 0%</span>
              </button>
            </div>
          </div>

          {/* Desglose de cargos abiertos si tiene varios conceptos (inscripción, herramientas, cuotas) */}
          {cargos.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-zr-text-muted">
                Detalle de cargos y abonos
              </h2>
              <div className="space-y-2">
                {cargos.map((c) => {
                  const resta = Math.max(0, c.amount_usd - c.paid_usd)
                  return (
                    <div key={c.id} className="zr-card flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-zr-text">{c.concept}</p>
                        <p className="text-xs text-zr-text-muted">
                          Total {fmtUSD(c.amount_usd)} · Abonado {fmtUSD(c.paid_usd)}
                          {c.due_date ? ` · Vence ${c.due_date}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {resta <= 0.01 ? (
                          <span className="rounded-full bg-zr-success/15 px-3 py-1 text-xs font-bold text-zr-success">
                            Pagado
                          </span>
                        ) : (
                          <>
                            <div className="text-right">
                              <p className="text-sm font-bold tabular-nums text-zr-text">{fmtUSD(resta)}</p>
                              {tasaHoy > 0 && (
                                <p className="text-[11px] tabular-nums text-zr-text-muted">{fmtVES(resta * tasaHoy)}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => iniciarReporteConMonto(resta, c.id)}
                              className="rounded-full bg-[#FFE600] px-3.5 py-2 text-xs font-black text-[#111111] hover:bg-[#FFD600]"
                            >
                              Abonar
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Cuentas de la Academia con botón de Copiar en 1 toque */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-zr-text-muted">
              Cuentas oficiales para pagar
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {cuentas.map((c) => (
                <div key={c.id} className="zr-card flex flex-col justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-zr-text">{c.label}</p>
                      <span className="rounded-full border border-[#111111]/15 bg-[#FFE600]/35 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#111111]">
                        {c.currency === 'VES' ? 'Bs. BCV' : 'USD / USDT'}
                      </span>
                    </div>
                    {c.bank_name && <p className="text-xs font-semibold text-zr-text-muted">{c.bank_name}</p>}
                    {c.rif_or_id && <p className="text-xs tabular-nums text-zr-text">{c.rif_or_id}</p>}
                    {c.phone_or_account && (
                      <p className="text-sm font-bold tabular-nums text-zr-blue-light">{c.phone_or_account}</p>
                    )}
                    {c.instructions && <p className="pt-1 text-[11px] leading-snug text-zr-text-muted">{c.instructions}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => copiarDatosCuenta(c)}
                    className={`min-h-10 w-full rounded-full text-xs font-black transition-colors ${
                      copiadoId === c.id
                        ? 'bg-[#111111] text-[#FFE600]'
                        : 'bg-[#FFE600] text-[#111111] hover:bg-[#FFD600]'
                    }`}
                  >
                    {copiadoId === c.id ? '¡Datos copiados!' : 'Copiar datos de pago'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Historial de pagos y estado de validación */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-zr-text-muted">
              Mis pagos reportados
            </h2>
            {reportes.length === 0 ? (
              <div className="zr-card p-5 text-center text-xs text-zr-text-muted">
                Aún no has reportado pagos por aquí. Cuando pagues tu mensualidad o abono, toca &ldquo;Reportar pago&rdquo;.
              </div>
            ) : (
              <div className="space-y-2">
                {reportes.map((r) => (
                  <div key={r.id} className="zr-card space-y-2 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-zr-text">
                          {r.concept || TIPOS_PAGO.find((t) => t.id === r.payment_type)?.label || 'Pago'}
                        </p>
                        <p className="text-xs text-zr-text-muted">
                          {r.payment_date} · {CANALES_PAGO.find((c) => c.id === r.payment_channel)?.label}
                          {r.reference_number ? ` · Ref. ${r.reference_number}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          r.status === 'aprobado'
                            ? 'bg-zr-success/15 text-zr-success'
                            : r.status === 'rechazado'
                            ? 'bg-zr-error/15 text-zr-error'
                            : 'bg-zr-warning/15 text-zr-warning'
                        }`}
                      >
                        {r.status === 'aprobado'
                          ? 'Aprobado'
                          : r.status === 'rechazado'
                          ? 'Observado'
                          : 'En validación'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="tabular-nums text-zr-text-muted">
                        Reportado:{' '}
                        <strong className="text-zr-text">
                          {fmtUSD(r.approved_amount_usd ?? r.reported_amount_usd)}
                        </strong>{' '}
                        ({fmtVES(r.reported_amount_ves)} a tasa {fmtTasa(r.bcv_rate_applied)})
                      </span>
                      <div className="flex items-center gap-3">
                        {r.status === 'aprobado' && (
                          <button
                            type="button"
                            onClick={() =>
                              setReciboAbierto({
                                folio: r.receipt_folio || `ZRC-${r.period_month.replace('-', '')}-${r.id.slice(0, 6).toUpperCase()}`,
                                nombreEstudiante,
                                cedulaEstudiante,
                                programa: programaNombre,
                                fechaPago: r.payment_date,
                                periodo: r.period_month,
                                tipoPago: r.payment_type,
                                concepto: r.concept,
                                canal: r.payment_channel,
                                bancoOrigen: r.origin_bank,
                                referencia: r.reference_number,
                                montoUsd: r.approved_amount_usd ?? r.reported_amount_usd,
                                montoVes: r.approved_amount_ves ?? r.reported_amount_ves,
                                tasaBcv: r.bcv_rate_applied,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFE600] px-2.5 py-1 text-[11px] font-black text-[#111111]"
                          >
                            <IconoCheck size={13} />
                            <span>Recibo digital</span>
                          </button>
                        )}
                        {r.receipt_path && (
                          <button
                            type="button"
                            onClick={() => void verCapture(r.receipt_path!)}
                            className="inline-flex items-center gap-1 font-bold text-zr-blue-light underline"
                          >
                            <IconoOjo size={15} />
                            <span>Ver capture</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {r.status === 'rechazado' && r.rejection_reason && (
                      <p className="rounded-lg bg-zr-error/12 px-3 py-2 text-xs text-zr-error">
                        Motivo: {r.rejection_reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: FORMULARIO EN 3 PASOS PARA REPORTAR PAGO + CAPTURE
         ===================================================================== */}
      {pestana === 'reportar' && (
        <form onSubmit={enviarReportePago} className="space-y-5">
          {/* Indicador visual de pasos (Stepper) */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 1 as const, t: '1 · Concepto' },
              { n: 2 as const, t: '2 · Banco y fecha' },
              { n: 3 as const, t: '3 · Monto y capture' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setPasoForm(s.n)}
                className={`rounded-xl border px-2 py-2.5 text-center text-xs font-bold transition-colors ${
                  pasoForm === s.n
                    ? 'border-[#111111] bg-[#FFE600] font-black text-[#111111] shadow-xs'
                    : pasoForm > s.n
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-zr-border bg-white text-zr-text-muted'
                }`}
              >
                {s.t}
              </button>
            ))}
          </div>

          {errorForm && (
            <p className="rounded-xl border border-zr-error/40 bg-zr-error/15 px-4 py-3 text-xs font-semibold text-zr-error">
              {errorForm}
            </p>
          )}

          {pasoForm === 1 && (
            <div className="zr-card space-y-4 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-zr-blue-light">Paso 1 de 3</p>
                <h3 className="mt-1 text-lg font-bold text-zr-text">¿Qué estás pagando?</h3>
                <p className="text-xs text-zr-text-muted">
                  Estudiante: <strong className="text-zr-text">{nombreEstudiante}</strong>
                  {cedulaEstudiante ? ` · ${cedulaEstudiante}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TIPOS_PAGO.map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => setTipoPago(tp.id)}
                    className={`min-h-12 rounded-xl border px-4 py-3 text-left text-sm font-bold transition-colors ${
                      tipoPago === tp.id
                        ? 'border-[#111111] bg-[#FFE600] font-black text-[#111111]'
                        : 'border-zr-border bg-zr-bg text-zr-text hover:border-[#111111]/40'
                    }`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>

              {cargos.filter((c) => c.status !== 'pagado').length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                    Aplicar a un cargo específico (opcional)
                  </label>
                  <Select
                    value={cargoSeleccionadoId}
                    onChange={(e) => setCargoSeleccionadoId(e.target.value)}
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm text-zr-text"
                  >
                    <option value="">Descontar automáticamente de mi deuda del mes</option>
                    {cargos
                      .filter((c) => c.status !== 'pagado')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.concept} — Resta {fmtUSD(Math.max(0, c.amount_usd - c.paid_usd))}
                        </option>
                      ))}
                  </Select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                  Concepto o nota adicional
                </label>
                <input
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  placeholder={
                    tipoPago === 'herramientas'
                      ? 'Ej. Kit de multímetro / uniforme'
                      : tipoPago === 'otro'
                      ? 'Describe qué estás pagando'
                      : 'Ej. Abono primera quincena de diciembre'
                  }
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setPasoForm(2)}
                className="min-h-12 w-full rounded-full bg-[#111111] text-sm font-black text-[#FFE600]"
              >
                Siguiente: Banco y fecha ›
              </button>
            </div>
          )}

          {pasoForm === 2 && (
            <div className="zr-card space-y-4 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-zr-blue-light">Paso 2 de 3</p>
                <h3 className="mt-1 text-lg font-bold text-zr-text">¿Por dónde y cuándo pagaste?</h3>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">Método utilizado</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CANALES_PAGO.map((cp) => (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => {
                        setCanal(cp.id)
                        setMonedaCaptura(cp.monedaSugerida)
                      }}
                      className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        canal === cp.id
                          ? 'border-[#111111] bg-[#FFE600] font-black text-[#111111]'
                          : 'border-zr-border bg-zr-bg text-zr-text'
                      }`}
                    >
                      {cp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                  ¿A cuál cuenta de ZR Mecademy lo enviaste?
                </label>
                <Select
                  value={cuentaDestinoId}
                  onChange={(e) => setCuentaDestinoId(e.target.value)}
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm text-zr-text"
                >
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label} {c.bank_name ? `(${c.bank_name})` : ''}
                    </option>
                  ))}
                </Select>
              </div>

              {canal === 'pago_movil' || canal === 'transferencia' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase text-zr-text-muted">
                    Banco desde donde pagaste (Bancos Nacionales)
                  </label>
                  <Select
                    value={bancoOrigen}
                    onChange={(e) => setBancoOrigen(e.target.value)}
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm text-zr-text"
                  >
                    {BANCOS_VENEZUELA.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value="OTRO">Otro banco / billetera…</option>
                  </Select>
                  {bancoOrigen === 'OTRO' && (
                    <input
                      value={bancoOtro}
                      onChange={(e) => setBancoOtro(e.target.value)}
                      placeholder="Escribe el nombre del banco"
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text"
                    />
                  )}
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                    Titular o correo desde donde enviaste
                  </label>
                  <input
                    value={bancoOtro}
                    onChange={(e) => setBancoOtro(e.target.value)}
                    placeholder="Ej. correo de Binance / Zelle o recibido por…"
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                    Fecha exacta del pago
                  </label>
                  <input
                    type="date"
                    max={hoyISO}
                    value={fechaPago}
                    onChange={(e) => setFechaPago(e.target.value)}
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-3 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-zr-blue-light">
                    {cargandoTasaFecha
                      ? 'Buscando tasa BCV de ese día…'
                      : tasaActivaForm > 0
                      ? `Tasa BCV de esa fecha: ${fmtTasa(tasaActivaForm)} / $`
                      : 'Tasa pendiente'}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                    Número de referencia
                  </label>
                  <input
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="Ej. últimos 6 u 8 dígitos"
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPasoForm(1)}
                  className="min-h-12 flex-1 rounded-xl border border-zr-border text-sm font-bold text-zr-text"
                >
                  ‹ Atrás
                </button>
                <button
                  type="button"
                  onClick={() => setPasoForm(3)}
                  className="min-h-12 flex-1 rounded-full bg-[#111111] text-sm font-black text-[#FFE600]"
                >
                  Siguiente: Capture ›
                </button>
              </div>
            </div>
          )}

          {pasoForm === 3 && (
            <div className="zr-card space-y-4 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-zr-blue-light">Paso 3 de 3</p>
                <h3 className="mt-1 text-lg font-bold text-zr-text">Monto pagado y foto del capture</h3>
                <p className="text-xs text-zr-text-muted">
                  Se calcula automáticamente con la tasa BCV del <strong>{fechaPago}</strong> ({fmtTasa(tasaActivaForm)}).
                </p>
              </div>

              <ToggleSwitch
                variante="zrcash"
                valor={monedaCaptura}
                onChange={setMonedaCaptura}
                opciones={[
                  { id: 'VES', label: 'Pagué en Bolívares (Bs.)' },
                  { id: 'USD', label: 'Pagué en Dólares ($)' },
                ]}
              />

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                  Monto exacto del comprobante ({monedaCaptura === 'VES' ? 'Bs.' : 'USD'})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={montoDigitado}
                  onChange={(e) => setMontoDigitado(e.target.value)}
                  placeholder={monedaCaptura === 'VES' ? 'Ej. 4520.50' : 'Ej. 50.00'}
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3.5 text-lg font-bold tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                />
                {valorNum > 0 && tasaActivaForm > 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-zr-blue-light">
                    Equivale a:{' '}
                    {monedaCaptura === 'VES'
                      ? `${fmtUSD(equivalenteUsdForm)} abonados a tu cuenta`
                      : `${fmtVES(equivalenteVesForm)} a tasa BCV del ${fechaPago}`}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                  Subir capture del pago
                </label>
                <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zr-border bg-zr-bg p-4 text-center transition-colors hover:border-zr-blue">
                  <IconoCamara size={26} className="text-zr-blue-light" />
                  <span className="text-xs font-bold text-zr-text">
                    {archivoCapture ? archivoCapture.name : 'Toca aquí para elegir la captura de pantalla'}
                  </span>
                  <span className="text-[11px] text-zr-text-muted">
                    Imagen JPG, PNG o PDF del comprobante de Pago Móvil, transferencia o Binance
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => setArchivoCapture(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPasoForm(2)}
                  className="min-h-12 flex-1 rounded-xl border border-zr-border text-sm font-bold text-zr-text"
                >
                  ‹ Atrás
                </button>
                <button
                  type="submit"
                  disabled={enviando}
                  className="min-h-12 flex-[1.5] rounded-full bg-[#FFE600] text-sm font-black text-[#111111] shadow-sm hover:bg-[#FFD600] disabled:opacity-50"
                >
                  {enviando ? 'Enviando capture…' : 'Enviar pago a validar'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* =====================================================================
          PESTAÑA 3: EXPERIENCIA INMERSIVA CASHEA × ZR MECADEMY
         ===================================================================== */}
      {pestana === 'cashea' && (
        <div className="space-y-4">
          {errorForm && (
            <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {errorForm}
            </div>
          )}
          <ExperienciaCashea
            nombreEstudiante={nombreEstudiante}
            nivelActual={nivelPuntualidad}
            pagosPuntuales={pagosPuntuales}
            cuotaMensualUsd={cuotaMensualUsd}
            tasaHoy={tasaHoy}
            periodoActual={periodoActual}
            cuotasRealesMes={cuotasCasheaMes}
            activandoPlan={activandoCashea}
            onActivarPlanMes={activarPlanCasheaMes}
            onPagarMonto={(montoUsd, cargoId) => iniciarReporteConMonto(montoUsd, cargoId)}
          />
        </div>
      )}

      {/* Modal para ver el capture subido */}
      {captureUrlVista && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCaptureUrlVista(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md space-y-3 overflow-auto rounded-2xl border border-white/15 bg-zr-surface p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-zr-text">Comprobante adjunto</p>
              <button
                type="button"
                onClick={() => setCaptureUrlVista(null)}
                className="rounded-lg border border-zr-border px-3 py-1 text-xs font-bold text-zr-text"
              >
                Cerrar
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={captureUrlVista} alt="Capture de pago" className="w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
      <ReciboDigitalModal datos={reciboAbierto} onClose={() => setReciboAbierto(null)} />
    </div>
  )
}
