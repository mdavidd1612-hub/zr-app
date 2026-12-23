'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { Select } from '@/components/ui/Select'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { SplashZRCash } from '@/components/ui/SplashZRCash'
import {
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
  etiquetaVigenciaTasa,
  fmtTasa,
  fmtUSD,
  fmtVES,
  hoyCaracasISO,
  periodoActualCaracas,
  type CanalPago,
  type TipoPago,
} from '@/lib/bcv'
import { BadgeNivelCashea } from '@/components/pagos/ExperienciaCashea'
import { ReciboDigitalModal, type DatosReciboZRCash } from '@/components/pagos/ReciboDigitalModal'
import { comprimirSiPesa } from '@/lib/comprimir'

type Estado = 'solvente' | 'solvente_pendiente' | 'no_solvente'
type VistaAdminFinanzas = 'validar' | 'estudiantes' | 'config'

interface FilaEstudiante {
  studentId: string
  nombre: string
  cedula: string
  cohorteNombre: string | null
  programa: string | null
  modulo: string | null
  estado: Estado
  hasta: string | null
  cuotaMensualUsd: number
  cargoMesId: string | null
  debeMesUsd: number
  abonadoMesUsd: number
  restaTotalUsd: number
  saldoFavorUsd: number
  nivelCashea: number
}

interface ReporteAdmin {
  id: string
  studentId: string
  nombreEstudiante: string
  cedulaEstudiante: string
  programaEstudiante: string | null
  periodMonth: string
  paymentType: TipoPago
  concept: string | null
  paymentChannel: CanalPago
  destinationAccountLabel: string | null
  originBank: string | null
  referenceNumber: string | null
  paymentDate: string
  bcvRateApplied: number
  originalCurrency: 'VES' | 'USD'
  reportedAmountVes: number
  reportedAmountUsd: number
  approvedAmountVes: number | null
  approvedAmountUsd: number | null
  receiptFolio: string | null
  receiptPath: string | null
  status: 'pendiente' | 'aprobado' | 'rechazado'
  rejectionReason: string | null
  createdAt: string
}

interface CuentaReceptora {
  id: string
  channel: CanalPago
  label: string
  bank_name: string | null
  account_holder: string | null
  rif_or_id: string | null
  phone_or_account: string | null
  instructions: string | null
  currency: 'VES' | 'USD'
  is_active: boolean
}

const ETIQUETA: Record<Estado, string> = {
  solvente: 'Solvente',
  solvente_pendiente: 'Solvente (PENDIENTE)',
  no_solvente: 'No Solvente',
}

const ESTILO: Record<Estado, string> = {
  solvente: 'bg-zr-success/15 text-zr-success',
  solvente_pendiente: 'bg-zr-warning/15 text-zr-warning',
  no_solvente: 'bg-zr-error/15 text-zr-error',
}

export default function FinanzasAdminPage() {
  const router = useRouter()
  const hoyISO = useMemo(() => hoyCaracasISO(), [])
  const periodoActual = useMemo(() => periodoActualCaracas(), [])

  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [cargando, setCargando] = useState(true)
  const [vista, setVista] = useState<VistaAdminFinanzas>('validar')
  const [error, setError] = useState<string | null>(null)
  const [avisoOk, setAvisoOk] = useState<string | null>(null)

  // Tasa BCV vigente
  const [tasaHoy, setTasaHoy] = useState<number>(0)
  const [fechaTasaHoy, setFechaTasaHoy] = useState<string>(hoyISO)
  const [esTasaLunes, setEsTasaLunes] = useState<boolean>(false)

  // Datos principales
  const [filas, setFilas] = useState<FilaEstudiante[]>([])
  const [reportes, setReportes] = useState<ReporteAdmin[]>([])
  const [cuentas, setCuentas] = useState<CuentaReceptora[]>([])
  const [programasPrecio, setProgramasPrecio] = useState<{ id: string; name: string; siglas: string | null; fee: string }[]>([])
  const [guardandoId, setGuardandoId] = useState<string | null>(null)
  const [generandoCargos, setGenerandoCargos] = useState(false)
  const [reciboAbierto, setReciboAbierto] = useState<DatosReciboZRCash | null>(null)

  // Filtros en Estudiantes y Saldos
  const [busqueda, setBusqueda] = useState('')
  const [filtroPrograma, setFiltroPrograma] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<'' | Estado | 'con_deuda'>('')

  // Filtros en Bandeja de Validación
  const [filtroReporteEstado, setFiltroReporteEstado] = useState<'pendiente' | 'aprobado' | 'rechazado' | 'todos'>('pendiente')
  const [busquedaReporte, setBusquedaReporte] = useState('')

  // Modal: plazo de Solvente (PENDIENTE)
  const [plazo, setPlazo] = useState<{ studentId: string; nombre: string; fecha: string } | null>(null)

  // Modal: Validar y aprobar un reporte (con visor de capture y calculadora Bs <-> USD a tasa de esa fecha)
  const [modalValidar, setModalValidar] = useState<{
    rep: ReporteAdmin
    monedaEntrada: 'VES' | 'USD'
    montoTexto: string
    tasaFecha: number
    cargandoTasa: boolean
    captureUrl: string | null
    motivoRechazo: string
    notasAdmin: string
  } | null>(null)

  // Modal: Configurar cuota mensual / cargo de un estudiante o registrar abono directo por Administración
  const [modalCargoEst, setModalCargoEst] = useState<{
    est: FilaEstudiante
    modo: 'mensualidad' | 'abono_directo'
    cuotaUsdTexto: string
    cargoAdicionalConcepto: string
    cargoAdicionalTipo: TipoPago
    cargoAdicionalUsd: string
    // Para abono directo cargado por la administradora (con capture opcional)
    tipoPago: TipoPago
    conceptoPago: string
    canal: CanalPago
    cuentaId: string
    banco: string
    bancoOtro: string
    referencia: string
    fechaPago: string
    tasaPago: number
    monedaAbono: 'VES' | 'USD'
    montoAbono: string
    archivoCapture: File | null
  } | null>(null)

  // Configuración: Tasa manual / Cuentas receptoras / Día de bloqueo automático
  const [fechaTasaManual, setFechaTasaManual] = useState<string>(hoyISO)
  const [valorTasaManual, setValorTasaManual] = useState<string>('')
  const [diaBloqueoAuto, setDiaBloqueoAuto] = useState<string>('0')
  const [nuevaCuenta, setNuevaCuenta] = useState({
    channel: 'pago_movil' as CanalPago,
    label: '',
    bank_name: BANCOS_VENEZUELA[1],
    account_holder: 'ZR Mecademy',
    rif_or_id: '',
    phone_or_account: '',
    currency: 'VES' as 'VES' | 'USD',
    instructions: '',
  })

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

  async function cargarTodo() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.replace('/login')
      return
    }

    const [{ data: perfil }, { data: rolesExtra }, infoTasa] = await Promise.all([
      supabase.from('profiles').select('role').eq('id', user.id).single(),
      supabase.from('profile_roles').select('role').eq('profile_id', user.id),
      pedirTasa(hoyISO),
    ])

    const tieneRolAdmin =
      perfil?.role === 'admin' ||
      perfil?.role === 'super_admin' ||
      (rolesExtra ?? []).some((r) => r.role === 'admin' || r.role === 'super_admin')

    if (!tieneRolAdmin) {
      setAutorizado(false)
      setCargando(false)
      return
    }
    setAutorizado(true)

    if (infoTasa.tasa > 0) {
      setTasaHoy(infoTasa.tasa)
      setFechaTasaHoy(infoTasa.fecha)
      setEsTasaLunes(infoTasa.esTasaLunes)
      if (!valorTasaManual) setValorTasaManual(String(infoTasa.tasa))
    }

    const [resStudents, resBilling, resCharges, resReports, resAccounts, resCfgBloqueo, resProgs] = await Promise.all([
      supabase
        .from('v_students')
        .select('id, full_name, cedula, payment_status, payment_pending_until, cohorts(name, modules(name, programs(name)))')
        .order('full_name'),
      supabase.from('student_billing_profiles').select('*'),
      supabase.from('student_charges').select('*').neq('status', 'anulado'),
      supabase.from('payment_reports').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('payment_accounts').select('*').order('sort_order', { ascending: true }),
      supabase.from('system_config').select('value').eq('key', 'finanzas.dia_bloqueo_automatico').maybeSingle(),
      supabase.from('programs').select('id, name, siglas, default_monthly_fee_usd').order('name'),
    ])

    if (resProgs.data) {
      setProgramasPrecio(
        (resProgs.data as { id: string; name: string; siglas: string | null; default_monthly_fee_usd?: number | null }[]).map((p) => ({
          id: p.id,
          name: p.name,
          siglas: p.siglas,
          fee: String(Number(p.default_monthly_fee_usd ?? 50)),
        })),
      )
    }

    if (resCfgBloqueo.data?.value !== undefined && resCfgBloqueo.data?.value !== null) {
      setDiaBloqueoAuto(String(resCfgBloqueo.data.value))
    }

    const billingMap = new Map<string, { fee: number; lvl: number; credit: number }>()
    for (const b of resBilling.data ?? []) {
      billingMap.set(String(b.student_id), {
        fee: Number(b.monthly_fee_usd ?? 100),
        lvl: Number(b.punctuality_level ?? 1),
        credit: Number((b as { credit_balance_usd?: number }).credit_balance_usd ?? 0),
      })
    }

    const chargesByStudent = new Map<
      string,
      { id: string; period_month: string; amount_usd: number; paid_usd: number; status: string; charge_type: string }[]
    >()
    for (const c of resCharges.data ?? []) {
      const sid = String(c.student_id)
      const arr = chargesByStudent.get(sid) ?? []
      arr.push({
        id: String(c.id),
        period_month: String(c.period_month),
        amount_usd: Number(c.amount_usd),
        paid_usd: Number(c.paid_usd),
        status: String(c.status),
        charge_type: String(c.charge_type),
      })
      chargesByStudent.set(sid, arr)
    }

    type Cruda = {
      id: string
      full_name: string
      cedula: string
      payment_status: Estado
      payment_pending_until: string | null
      cohorts: { name: string; modules: { name: string; programs: { name: string } | null } | null } | null
    }

    const estudiantesMapeados: FilaEstudiante[] = ((resStudents.data ?? []) as unknown as Cruda[]).map((e) => {
      const bill = billingMap.get(e.id)
      const cuota = bill?.fee ?? 100
      const listaCargos = chargesByStudent.get(e.id) ?? []
      const cargosMes = listaCargos.filter((c) => c.period_month === periodoActual)
      const cargoMensualidad = cargosMes.find((c) => c.charge_type === 'mensualidad')
      const debeMes = cargosMes.length > 0 ? cargosMes.reduce((s, c) => s + c.amount_usd, 0) : cuota
      const abonadoMes = cargosMes.reduce((s, c) => s + c.paid_usd, 0)
      const restaCargosAbiertos = listaCargos
        .filter((c) => c.status === 'pendiente' || c.status === 'abonado')
        .reduce((s, c) => s + Math.max(0, c.amount_usd - c.paid_usd), 0)
      const restaTotal = cargosMes.length > 0 ? restaCargosAbiertos : Math.max(0, cuota - abonadoMes) + restaCargosAbiertos

      return {
        studentId: e.id,
        nombre: e.full_name,
        cedula: e.cedula,
        cohorteNombre: e.cohorts?.name ?? null,
        programa: e.cohorts?.modules?.programs?.name ?? e.cohorts?.name ?? null,
        modulo: e.cohorts?.modules?.name ?? null,
        estado: e.payment_status,
        hasta: e.payment_pending_until,
        cuotaMensualUsd: cuota,
        cargoMesId: cargoMensualidad?.id ?? null,
        debeMesUsd: Math.round(debeMes * 100) / 100,
        abonadoMesUsd: Math.round(abonadoMes * 100) / 100,
        restaTotalUsd: Math.round(restaTotal * 100) / 100,
        saldoFavorUsd: Math.round((bill?.credit ?? 0) * 100) / 100,
        nivelCashea: bill?.lvl ?? 1,
      }
    })
    setFilas(estudiantesMapeados)

    const estudiantePorId = new Map(estudiantesMapeados.map((f) => [f.studentId, f]))

    const reportesMapeados: ReporteAdmin[] = (resReports.data ?? []).map((r) => {
      const est = estudiantePorId.get(String(r.student_id))
      return {
        id: String(r.id),
        studentId: String(r.student_id),
        nombreEstudiante: est?.nombre ?? 'Estudiante',
        cedulaEstudiante: est?.cedula ?? '—',
        programaEstudiante: est?.programa ?? est?.cohorteNombre ?? null,
        periodMonth: String(r.period_month),
        paymentType: r.payment_type as TipoPago,
        concept: r.concept ? String(r.concept) : null,
        paymentChannel: r.payment_channel as CanalPago,
        destinationAccountLabel: r.destination_account_label ? String(r.destination_account_label) : null,
        originBank: r.origin_bank ? String(r.origin_bank) : null,
        referenceNumber: r.reference_number ? String(r.reference_number) : null,
        paymentDate: String(r.payment_date),
        bcvRateApplied: Number(r.bcv_rate_applied ?? 0),
        originalCurrency: (r.original_currency as 'VES' | 'USD') ?? 'VES',
        reportedAmountVes: Number(r.reported_amount_ves ?? 0),
        reportedAmountUsd: Number(r.reported_amount_usd ?? 0),
        approvedAmountVes: r.approved_amount_ves !== null ? Number(r.approved_amount_ves) : null,
        approvedAmountUsd: r.approved_amount_usd !== null ? Number(r.approved_amount_usd) : null,
        receiptFolio: (r as { receipt_folio?: string | null }).receipt_folio ?? null,
        receiptPath: r.receipt_path ? String(r.receipt_path) : null,
        status: r.status as 'pendiente' | 'aprobado' | 'rechazado',
        rejectionReason: r.rejection_reason ? String(r.rejection_reason) : null,
        createdAt: String(r.created_at),
      }
    })
    setReportes(reportesMapeados)

    if (resAccounts.data) {
      setCuentas(resAccounts.data as unknown as CuentaReceptora[])
    }

    // Si no hay pendientes por validar, abrimos directo la tabla de Estudiantes y Saldos
    if (reportesMapeados.filter((r) => r.status === 'pendiente').length === 0 && cargando) {
      setVista('estudiantes')
    }

    setCargando(false)
  }

  useEffect(() => {
    void cargarTodo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function proximoSabadoISO(): string {
    const d = new Date()
    const dias = d.getDay() === 6 ? 7 : 6 - d.getDay()
    d.setDate(d.getDate() + dias)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  function textoFecha(iso: string): string {
    return new Date(`${iso}T12:00:00`).toLocaleDateString('es-VE', { weekday: 'short', day: 'numeric', month: 'short' })
  }

  function elegirEstado(f: FilaEstudiante, estado: Estado) {
    if (estado === 'solvente_pendiente') {
      setPlazo({ studentId: f.studentId, nombre: f.nombre, fecha: f.hasta ?? proximoSabadoISO() })
    } else {
      void cambiarEstado(f.studentId, estado)
    }
  }

  async function cambiarEstado(studentId: string, estado: Estado, hasta?: string) {
    setGuardandoId(studentId)
    setError(null)
    const supabase = createClient()
    const { error: fallo } = await supabase
      .from('students')
      .update(estado === 'solvente_pendiente' ? { payment_status: estado, payment_pending_until: hasta ?? null } : { payment_status: estado })
      .eq('id', studentId)

    if (fallo) {
      setError(fallo.message)
      setGuardandoId(null)
      return
    }
    setFilas((fs) =>
      fs.map((f) =>
        f.studentId === studentId ? { ...f, estado, hasta: estado === 'solvente_pendiente' ? (hasta ?? null) : null } : f,
      ),
    )
    setGuardandoId(null)
  }

  // Abrir modal de validación con el capture firmado y la tasa BCV histórica del día del pago
  async function abrirModalValidacion(rep: ReporteAdmin) {
    setError(null)
    setAvisoOk(null)
    const monedaInicial = rep.originalCurrency
    const montoInicial =
      monedaInicial === 'VES'
        ? rep.reportedAmountVes.toFixed(2)
        : rep.reportedAmountUsd.toFixed(2)

    setModalValidar({
      rep,
      monedaEntrada: monedaInicial,
      montoTexto: montoInicial,
      tasaFecha: rep.bcvRateApplied > 0 ? rep.bcvRateApplied : tasaHoy,
      cargandoTasa: true,
      captureUrl: null,
      motivoRechazo: '',
      notasAdmin: '',
    })

    const supabase = createClient()
    const [urlFirmada, tasaHistorica] = await Promise.all([
      rep.receiptPath
        ? supabase.storage.from('comprobantes-pago').createSignedUrl(rep.receiptPath, 600)
        : Promise.resolve({ data: null }),
      pedirTasa(rep.paymentDate),
    ])

    setModalValidar((prev) => {
      if (!prev || prev.rep.id !== rep.id) return prev
      return {
        ...prev,
        tasaFecha: tasaHistorica.tasa > 0 ? tasaHistorica.tasa : prev.tasaFecha,
        cargandoTasa: false,
        captureUrl: urlFirmada.data?.signedUrl ?? null,
      }
    })
  }

  async function aprobarPagoConfirmado() {
    if (!modalValidar) return
    const num = parseFloat(modalValidar.montoTexto.replace(',', '.')) || 0
    const tasa = modalValidar.tasaFecha > 0 ? modalValidar.tasaFecha : tasaHoy
    if (num <= 0 || tasa <= 0) {
      setError('Verifica que el monto y la tasa BCV sean mayores a cero.')
      return
    }

    const usdFinal =
      modalValidar.monedaEntrada === 'USD'
        ? Math.round(num * 100) / 100
        : Math.round((num / tasa) * 100) / 100
    const vesFinal =
      modalValidar.monedaEntrada === 'VES'
        ? Math.round(num * 100) / 100
        : Math.round(num * tasa * 100) / 100

    setGuardandoId(modalValidar.rep.id)
    setError(null)
    const supabase = createClient()
    const { error: errRpc } = await supabase.rpc('aprobar_reporte_pago', {
      p_report_id: modalValidar.rep.id,
      p_approved_usd: usdFinal,
      p_approved_ves: vesFinal,
      p_bcv_rate: tasa,
      p_admin_notes: modalValidar.notasAdmin.trim() || null,
    })

    setGuardandoId(null)
    if (errRpc) {
      setError(errRpc.message)
      return
    }

    setAvisoOk(`Pago aprobado (${fmtUSD(usdFinal)} / ${fmtVES(vesFinal)}) y descontado a ${modalValidar.rep.nombreEstudiante}.`)
    setModalValidar(null)
    await cargarTodo()
  }

  async function rechazarPagoConfirmado() {
    if (!modalValidar) return
    if (!modalValidar.motivoRechazo.trim()) {
      setError('Escribe brevemente el motivo para que el estudiante corrija su reporte.')
      return
    }
    setGuardandoId(modalValidar.rep.id)
    const supabase = createClient()
    const { error: errRpc } = await supabase.rpc('rechazar_reporte_pago' as never, {
      p_report_id: modalValidar.rep.id,
      p_reason: modalValidar.motivoRechazo.trim(),
    } as never)

    setGuardandoId(null)
    if (errRpc) {
      setError(errRpc.message)
      return
    }
    setAvisoOk(`Reporte de ${modalValidar.rep.nombreEstudiante} marcado como observado y notificado.`)
    setModalValidar(null)
    await cargarTodo()
  }

  async function activarCasheaDesdeAdmin(est: FilaEstudiante) {
    setGuardandoId(est.studentId)
    setError(null)
    const supabase = createClient()
    const { error: errRpc } = await supabase.rpc('activar_plan_cashea_mes' as never, {
      p_student_id: est.studentId,
      p_period_month: periodoActual,
      p_mas_cuotas: est.nivelCashea >= 4,
    } as never)
    setGuardandoId(null)
    if (errRpc) {
      setError(errRpc.message)
      return
    }
    setAvisoOk(`Plan de cuotas Cashea (${periodoActual}) activado para ${est.nombre}.`)
    setModalCargoEst(null)
    await cargarTodo()
  }

  function abrirModalEstudiante(est: FilaEstudiante, modo: 'mensualidad' | 'abono_directo') {
    setError(null)
    setAvisoOk(null)
    setModalCargoEst({
      est,
      modo,
      cuotaUsdTexto: String(est.cuotaMensualUsd),
      cargoAdicionalConcepto: '',
      cargoAdicionalTipo: 'herramientas',
      cargoAdicionalUsd: '',
      tipoPago: 'mensualidad',
      conceptoPago: `Abono mensualidad ${periodoActual}`,
      canal: 'pago_movil',
      cuentaId: cuentas[0]?.id ?? '',
      banco: BANCOS_VENEZUELA[1],
      bancoOtro: '',
      referencia: '',
      fechaPago: hoyISO,
      tasaPago: tasaHoy,
      monedaAbono: 'USD',
      montoAbono: est.restaTotalUsd > 0 ? String(est.restaTotalUsd) : '',
      archivoCapture: null,
    })
  }

  // Actualizar tasa histórica cuando Administración cambia la fecha en "Abono directo"
  async function cambiarFechaAbonoAdmin(nuevaFecha: string) {
    setModalCargoEst((prev) => (prev ? { ...prev, fechaPago: nuevaFecha } : prev))
    const info = await pedirTasa(nuevaFecha)
    if (info.tasa > 0) {
      setModalCargoEst((prev) => (prev && prev.fechaPago === nuevaFecha ? { ...prev, tasaPago: info.tasa } : prev))
    }
  }

  async function guardarMensualidadOCargo() {
    if (!modalCargoEst) return
    const cuota = parseFloat(modalCargoEst.cuotaUsdTexto.replace(',', '.'))
    if (Number.isNaN(cuota) || cuota < 0) {
      setError('Ingresa un monto mensual válido en USD.')
      return
    }

    setGuardandoId(modalCargoEst.est.studentId)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // 1. Guardar cuota mensual base del estudiante
    const { error: errBill } = await supabase.from('student_billing_profiles').upsert({
      student_id: modalCargoEst.est.studentId,
      monthly_fee_usd: cuota,
      updated_at: new Date().toISOString(),
    })
    if (errBill) {
      setGuardandoId(null)
      setError(`${errBill.message} (asegúrate de haber ejecutado la migración 254).`)
      return
    }

    // 2. Crear o actualizar el cargo de mensualidad del mes actual
    if (modalCargoEst.est.cargoMesId) {
      await supabase
        .from('student_charges')
        .update({
          amount_usd: cuota,
          status: cuota <= modalCargoEst.est.abonadoMesUsd ? 'pagado' : modalCargoEst.est.abonadoMesUsd > 0 ? 'abonado' : 'pendiente',
          updated_at: new Date().toISOString(),
        })
        .eq('id', modalCargoEst.est.cargoMesId)
    } else {
      await supabase.from('student_charges').insert({
        student_id: modalCargoEst.est.studentId,
        period_month: periodoActual,
        charge_type: 'mensualidad',
        concept: `Mensualidad ${periodoActual}`,
        amount_usd: cuota,
        due_date: `${periodoActual}-15`,
        created_by: user?.id ?? null,
      })
    }

    // 3. Si llenó un cargo extra (inscripción, herramientas, otro), agregarlo también
    const extraUsd = parseFloat(modalCargoEst.cargoAdicionalUsd.replace(',', '.')) || 0
    if (extraUsd > 0) {
      await supabase.from('student_charges').insert({
        student_id: modalCargoEst.est.studentId,
        period_month: periodoActual,
        charge_type: modalCargoEst.cargoAdicionalTipo,
        concept:
          modalCargoEst.cargoAdicionalConcepto.trim() ||
          TIPOS_PAGO.find((t) => t.id === modalCargoEst.cargoAdicionalTipo)?.label ||
          'Cargo adicional',
        amount_usd: extraUsd,
        due_date: `${periodoActual}-25`,
        created_by: user?.id ?? null,
      })
    }

    setGuardandoId(null)
    setAvisoOk(`Mensualidad de ${modalCargoEst.est.nombre} actualizada a ${fmtUSD(cuota)}.`)
    setModalCargoEst(null)
    await cargarTodo()
  }

  async function registrarYAprobarAbonoDirecto() {
    if (!modalCargoEst) return
    const num = parseFloat(modalCargoEst.montoAbono.replace(',', '.')) || 0
    const tasa = modalCargoEst.tasaPago > 0 ? modalCargoEst.tasaPago : tasaHoy
    if (num <= 0 || tasa <= 0) {
      setError('Ingresa un monto válido y verifica la tasa BCV.')
      return
    }

    const usd =
      modalCargoEst.monedaAbono === 'USD'
        ? Math.round(num * 100) / 100
        : Math.round((num / tasa) * 100) / 100
    const ves =
      modalCargoEst.monedaAbono === 'VES'
        ? Math.round(num * 100) / 100
        : Math.round(num * tasa * 100) / 100

    setGuardandoId(modalCargoEst.est.studentId)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    let rutaCapture: string | null = null
    if (modalCargoEst.archivoCapture) {
      const { archivo: archivoListo } = await comprimirSiPesa(modalCargoEst.archivoCapture, 300 * 1024)
      const ext = (archivoListo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
      const ruta = `${modalCargoEst.est.studentId}/admin-${Date.now()}.${ext || 'jpg'}`
      const { error: errUp } = await supabase.storage
        .from('comprobantes-pago')
        .upload(ruta, archivoListo, { upsert: false })
      if (errUp) {
        setGuardandoId(null)
        setError(`Error al subir el capture: ${errUp.message}`)
        return
      }
      rutaCapture = ruta
    }

    const cuentaElegida = cuentas.find((c) => c.id === modalCargoEst.cuentaId)
    const bancoOrigen =
      modalCargoEst.canal === 'pago_movil' || modalCargoEst.canal === 'transferencia'
        ? modalCargoEst.banco === 'OTRO'
          ? modalCargoEst.bancoOtro.trim()
          : modalCargoEst.banco
        : modalCargoEst.bancoOtro.trim() || CANALES_PAGO.find((c) => c.id === modalCargoEst.canal)?.label || null

    const { data: nuevoRep, error: errIns } = await supabase
      .from('payment_reports')
      .insert({
        student_id: modalCargoEst.est.studentId,
        period_month: modalCargoEst.fechaPago.slice(0, 7) || periodoActual,
        payment_type: modalCargoEst.tipoPago,
        concept: modalCargoEst.conceptoPago.trim() || 'Abono registrado por Administración',
        payment_channel: modalCargoEst.canal,
        destination_account_id: cuentaElegida?.id ?? null,
        destination_account_label: cuentaElegida?.label ?? null,
        origin_bank: bancoOrigen,
        reference_number: modalCargoEst.referencia.trim() || null,
        payment_date: modalCargoEst.fechaPago,
        bcv_rate_applied: tasa,
        original_currency: modalCargoEst.monedaAbono,
        reported_amount_ves: ves,
        reported_amount_usd: usd,
        receipt_path: rutaCapture,
        status: 'pendiente',
        created_by: user?.id ?? null,
      })
      .select('id')
      .single()

    if (errIns || !nuevoRep) {
      setGuardandoId(null)
      setError(errIns?.message ?? 'No se pudo crear el abono.')
      return
    }

    const { error: errRpc } = await supabase.rpc('aprobar_reporte_pago', {
      p_report_id: nuevoRep.id,
      p_approved_usd: usd,
      p_approved_ves: ves,
      p_bcv_rate: tasa,
      p_admin_notes: 'Cargado y validado directamente por Administración',
    })

    setGuardandoId(null)
    if (errRpc) {
      setError(errRpc.message)
      return
    }

    setAvisoOk(`Abono de ${fmtUSD(usd)} (${fmtVES(ves)}) registrado y descontado a ${modalCargoEst.est.nombre}.`)
    setModalCargoEst(null)
    await cargarTodo()
  }

  async function guardarTasaManual() {
    const val = parseFloat(valorTasaManual.replace(',', '.')) || 0
    if (!fechaTasaManual || val <= 0) {
      setError('Escribe una fecha y una tasa BCV válida.')
      return
    }
    const supabase = createClient()
    const { error: errTasa } = await supabase.from('exchange_rates').upsert({
      rate_date: fechaTasaManual,
      usd_to_ves: val,
      source: 'manual',
      updated_at: new Date().toISOString(),
    })
    if (errTasa) {
      setError(errTasa.message)
      return
    }
    setAvisoOk(`Tasa BCV fijada para ${fechaTasaManual}: ${fmtTasa(val)} / $.`)
    await cargarTodo()
  }

  async function guardarReglaBloqueo() {
    const dia = Math.max(0, Math.min(28, parseInt(diaBloqueoAuto, 10) || 0))
    const supabase = createClient()
    const { error: errCfg } = await supabase.from('system_config').upsert({
      key: 'finanzas.dia_bloqueo_automatico',
      value: dia,
      description: 'Día del mes siguiente para bloquear automáticamente a no_solvente (0 = manual).',
      is_public: true,
    })
    if (errCfg) {
      setError(errCfg.message)
      return
    }
    setDiaBloqueoAuto(String(dia))
    setAvisoOk(
      dia === 0
        ? 'Configurado: el bloqueo queda manual (con alertas automáticas los días 15, 20-25 y fin de mes).'
        : `Configurado: bloqueo automático el día ${dia} del mes siguiente para saldos vencidos.`,
    )
  }

  async function crearCuentaReceptora(e: React.FormEvent) {
    e.preventDefault()
    if (!nuevaCuenta.label.trim() || !nuevaCuenta.phone_or_account.trim()) {
      setError('Completa al menos el nombre de la cuenta y el teléfono/número de cuenta.')
      return
    }
    const supabase = createClient()
    const { error: errCta } = await supabase.from('payment_accounts').insert({
      channel: nuevaCuenta.channel,
      label: nuevaCuenta.label.trim(),
      bank_name: nuevaCuenta.bank_name.trim() || null,
      account_holder: nuevaCuenta.account_holder.trim() || null,
      rif_or_id: nuevaCuenta.rif_or_id.trim() || null,
      phone_or_account: nuevaCuenta.phone_or_account.trim(),
      currency: nuevaCuenta.currency,
      instructions: nuevaCuenta.instructions.trim() || null,
      is_active: true,
      sort_order: cuentas.length + 1,
    })
    if (errCta) {
      setError(errCta.message)
      return
    }
    setNuevaCuenta({
      ...nuevaCuenta,
      label: '',
      rif_or_id: '',
      phone_or_account: '',
      instructions: '',
    })
    setAvisoOk('Cuenta receptora agregada para los estudiantes.')
    await cargarTodo()
  }

  async function alternarCuentaActiva(c: CuentaReceptora) {
    const supabase = createClient()
    await supabase.from('payment_accounts').update({ is_active: !c.is_active }).eq('id', c.id)
    await cargarTodo()
  }

  async function generarCargosDelMes() {
    setGenerandoCargos(true)
    setError(null)
    setAvisoOk(null)
    const { data, error: err } = await createClient().rpc('generar_cargos_mes', {
      p_period_month: periodoActual,
    })
    setGenerandoCargos(false)
    if (err) {
      setError(err.message)
      return
    }
    const res = data as { cargos_creados?: number; creditos_aplicados?: number } | null
    setAvisoOk(
      `Mensualidades de ${periodoActual} generadas: ${res?.cargos_creados ?? 0} nuevos cargos creados` +
        (res?.creditos_aplicados ? ` (${res.creditos_aplicados} saldos a favor aplicados automáticamente).` : '.'),
    )
    await cargarTodo()
  }

  async function guardarPrecioPrograma(progId: string, feeStr: string) {
    const val = parseFloat(feeStr.replace(',', '.'))
    if (Number.isNaN(val) || val < 0) {
      setError('Ingresa una mensualidad base válida en USD.')
      return
    }
    setGuardandoId(progId)
    setError(null)
    const { error: err } = await createClient()
      .from('programs')
      .update({ default_monthly_fee_usd: val } as never)
      .eq('id', progId)
    setGuardandoId(null)
    if (err) {
      setError(err.message)
      return
    }
    setAvisoOk('Mensualidad base del programa actualizada.')
    await cargarTodo()
  }

  if (autorizado === false) {
    return (
      <div className="zrcash-scope flex min-h-dvh items-center justify-center bg-[#F5F5F0] px-5 text-center">
        <p className="text-sm font-medium text-[#52525B]">Esta pantalla es solo para Administración.</p>
      </div>
    )
  }

  if (cargando || autorizado === null) {
    return (
      <div className="zrcash-scope min-h-dvh bg-[#F5F5F0]">
        <SplashZRCash />
        <PantallaEsqueleto />
      </div>
    )
  }

  const pendientesCount = reportes.filter((r) => r.status === 'pendiente').length
  const solventesCount = filas.filter((f) => f.estado === 'solvente').length
  const noSolventesCount = filas.filter((f) => f.estado === 'no_solvente').length
  const porCobrarMesUsd = filas.reduce((acc, f) => acc + f.restaTotalUsd, 0)

  const q = busqueda.trim().toLowerCase()
  const programas = [...new Set(filas.map((f) => f.programa).filter((x): x is string => !!x))].sort()
  const visibles = filas.filter(
    (f) =>
      (!q || `${f.nombre} ${f.cedula}`.toLowerCase().includes(q)) &&
      (!filtroPrograma || f.programa === filtroPrograma) &&
      (!filtroEstado ||
        (filtroEstado === 'con_deuda' ? f.restaTotalUsd > 0.01 : f.estado === filtroEstado)),
  )

  // Mapa de referencias repetidas (mismo canal + número de referencia normalizado, excluyendo rechazados)
  const conteoReferencias = new Map<string, number>()
  for (const r of reportes) {
    if (r.status === 'rechazado') continue
    const refLimpia = (r.referenceNumber ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
    if (refLimpia.length >= 4) {
      const k = `${r.paymentChannel}|${refLimpia}`
      conteoReferencias.set(k, (conteoReferencias.get(k) ?? 0) + 1)
    }
  }
  const esReferenciaRepetida = (r: ReporteAdmin) => {
    const refLimpia = (r.referenceNumber ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
    if (refLimpia.length < 4) return false
    return (conteoReferencias.get(`${r.paymentChannel}|${refLimpia}`) ?? 0) > 1
  }

  const qRep = busquedaReporte.trim().toLowerCase()
  const reportesVisibles = reportes.filter(
    (r) =>
      (filtroReporteEstado === 'todos' || r.status === filtroReporteEstado) &&
      (!qRep ||
        `${r.nombreEstudiante} ${r.cedulaEstudiante} ${r.referenceNumber ?? ''} ${r.concept ?? ''}`
          .toLowerCase()
          .includes(qRep)),
  )

  return (
    <div className="zrcash-scope min-h-dvh space-y-6 bg-[#F5F5F0] px-5 pb-14 pt-[calc(3.5rem+env(safe-area-inset-top))] text-[#111111]">
      <SplashZRCash />
      <BotonVolver href="/panel" />

      {/* Header Hero oficial ZR Cash (Amarillo #FFE600, Negro #111111 y Blanco) */}
      <header className="overflow-hidden rounded-[26px] border border-[#111111]/12 bg-[#FFE600] p-5 text-[#111111] shadow-[0_12px_32px_-12px_rgba(17,17,17,0.18)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-zr-cash-192.png"
              alt="ZR Cash"
              width={52}
              height={52}
              className="h-13 w-13 shrink-0 rounded-2xl ring-2 ring-[#111111]/15 shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="zr-display text-2xl font-black tracking-[-0.03em] text-[#111111] sm:text-3xl">
                  ZR <span className="rounded-xl bg-[#111111] px-2.5 py-0.5 text-xl text-[#FFE600] sm:text-2xl">Cash</span>
                </h1>
                <span className="rounded-full bg-[#111111]/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#111111]">
                  Administración
                </span>
              </div>
              <p className="mt-1.5 max-w-xl text-xs font-semibold leading-relaxed text-[#111111]/80 sm:text-sm">
                Valida captures con conversión automática a tasa BCV de la fecha exacta del pago, asigna mensualidades, abonos y controla solvencia.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-4 py-2 text-xs font-bold text-[#FFE600] shadow-sm">
            <IconoReloj size={15} className="text-[#FFE600]" />
            <span className="tabular-nums">
              {tasaHoy > 0 ? (
                <>
                  <strong>{esTasaLunes ? 'Tasa BCV lunes' : etiquetaVigenciaTasa(fechaTasaHoy, true)}:</strong>{' '}
                  <span className="text-white">{fmtTasa(tasaHoy)} / $</span>
                </>
              ) : (
                'Tasa BCV no disponible'
              )}
            </span>
          </div>
        </div>
      </header>

      {/* Resumen ejecutivo en 4 tarjetas estilo Cashea (Negro / Blanco / Amarillo) */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div
          className={`rounded-[20px] border p-4 shadow-xs ${
            pendientesCount > 0
              ? 'border-[#111111] bg-[#111111] text-white'
              : 'border-[#E4E4E7] bg-white text-[#111111]'
          }`}
        >
          <p className={`text-[11px] font-extrabold uppercase tracking-wide ${pendientesCount > 0 ? 'text-zinc-400' : 'text-[#52525B]'}`}>
            Captures por validar
          </p>
          <p className={`mt-1 text-2xl font-black tabular-nums ${pendientesCount > 0 ? 'text-[#FFE600]' : 'text-[#111111]'}`}>
            {pendientesCount}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#E4E4E7] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#52525B]">Solventes</p>
          <p className="mt-1 text-2xl font-black tabular-nums text-[#16A34A]">{solventesCount}</p>
        </div>
        <div className="rounded-[20px] border border-[#E4E4E7] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#52525B]">No solventes</p>
          <p className="mt-1 text-2xl font-black tabular-nums text-[#DC2626]">{noSolventesCount}</p>
        </div>
        <div className="rounded-[20px] border border-[#E4E4E7] bg-white p-4 shadow-xs">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#52525B]">Por cobrar ({periodoActual})</p>
          <p className="mt-1 text-2xl font-black tabular-nums text-[#111111]">{fmtUSD(porCobrarMesUsd)}</p>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      {avisoOk && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <IconoCheck size={18} className="shrink-0 text-emerald-600" />
          <p>{avisoOk}</p>
        </div>
      )}

      <ToggleSwitch
        variante="zrcash"
        valor={vista}
        onChange={setVista}
        opciones={[
          { id: 'validar', label: 'Validar pagos', badge: pendientesCount > 0 ? pendientesCount : undefined },
          { id: 'estudiantes', label: 'Saldos y solvencia' },
          { id: 'config', label: 'Cuentas y reglas' },
        ]}
      />

      {/* =====================================================================
          VISTA 1: BANDEJA DE TRANSACCIONES Y VALIDACIÓN DE CAPTURES
         ===================================================================== */}
      {vista === 'validar' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              value={busquedaReporte}
              onChange={(e) => setBusquedaReporte(e.target.value)}
              placeholder="Buscar por nombre, cédula o referencia…"
              className="rounded-xl border border-zr-border bg-zr-surface px-4 py-2.5 text-sm text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none sm:col-span-2"
            />
            <Select
              value={filtroReporteEstado}
              onChange={(e) => setFiltroReporteEstado(e.target.value as 'pendiente' | 'aprobado' | 'rechazado' | 'todos')}
              className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text"
            >
              <option value="pendiente">Pendientes por validar ({pendientesCount})</option>
              <option value="aprobado">Aprobados</option>
              <option value="rechazado">Observados / Rechazados</option>
              <option value="todos">Todas las transacciones</option>
            </Select>
          </div>

          {reportesVisibles.length === 0 ? (
            <EstadoVacio
              titulo={filtroReporteEstado === 'pendiente' ? 'Sin pagos pendientes' : 'Sin transacciones'}
              explicacion="Cuando un estudiante suba un capture o registres un abono desde Saldos y solvencia, aparecerá aquí con todos sus datos."
            />
          ) : (
            <div className="space-y-3">
              {reportesVisibles.map((r) => (
                <div key={r.id} className="zr-card flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-zr-text">{r.nombreEstudiante}</p>
                      <span className="text-xs font-semibold tabular-nums text-zr-text-muted">{r.cedulaEstudiante}</span>
                      {r.programaEstudiante && (
                        <span className="rounded-full border border-[#E4E4E7] bg-[#F5F5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
                          {r.programaEstudiante}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          r.status === 'aprobado'
                            ? 'bg-zr-success/15 text-zr-success'
                            : r.status === 'rechazado'
                            ? 'bg-zr-error/15 text-zr-error'
                            : 'bg-zr-warning/15 text-zr-warning'
                        }`}
                      >
                        {r.status === 'aprobado' ? 'Aprobado' : r.status === 'rechazado' ? 'Observado' : 'Por validar'}
                      </span>
                      {esReferenciaRepetida(r) && (
                        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-black text-white">
                          Referencia repetida
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-zr-text">
                      <strong>{TIPOS_PAGO.find((t) => t.id === r.paymentType)?.corta ?? r.paymentType}:</strong>{' '}
                      {r.concept || 'Sin detalle'} ·{' '}
                      <span className="font-semibold text-zr-blue-light">
                        {CANALES_PAGO.find((c) => c.id === r.paymentChannel)?.label}
                      </span>
                      {r.originBank ? ` (${r.originBank})` : ''}
                      {r.destinationAccountLabel ? ` → ${r.destinationAccountLabel}` : ''}
                    </p>

                    <p className="text-xs tabular-nums text-zr-text-muted">
                      Fecha pago: <strong className="text-zr-text">{r.paymentDate}</strong> · Ref:{' '}
                      <strong className="text-zr-text">{r.referenceNumber || '—'}</strong> · Tasa BCV aplicada:{' '}
                      <strong className="text-zr-text">{fmtTasa(r.bcvRateApplied)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zr-border pt-3 lg:border-t-0 lg:pt-0">
                    <div className="text-left lg:text-right">
                      <p className="text-lg font-extrabold tabular-nums text-zr-text">
                        {fmtUSD(r.approvedAmountUsd ?? r.reportedAmountUsd)}
                      </p>
                      <p className="text-xs tabular-nums text-zr-text-muted">
                        {fmtVES(r.approvedAmountVes ?? r.reportedAmountVes)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {r.status === 'aprobado' && (
                        <button
                          type="button"
                          onClick={() =>
                            setReciboAbierto({
                              folio: r.receiptFolio || `ZRC-${r.periodMonth.replace('-', '')}-${r.id.slice(0, 6).toUpperCase()}`,
                              nombreEstudiante: r.nombreEstudiante,
                              cedulaEstudiante: r.cedulaEstudiante,
                              programa: r.programaEstudiante,
                              fechaPago: r.paymentDate,
                              periodo: r.periodMonth,
                              tipoPago: r.paymentType,
                              concepto: r.concept,
                              canal: r.paymentChannel,
                              bancoOrigen: r.originBank,
                              referencia: r.referenceNumber,
                              montoUsd: r.approvedAmountUsd ?? r.reportedAmountUsd,
                              montoVes: r.approvedAmountVes ?? r.reportedAmountVes,
                              tasaBcv: r.bcvRateApplied,
                            })
                          }
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-xs font-black text-[#FFE600]"
                        >
                          <IconoCheck size={14} />
                          <span>Recibo</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void abrirModalValidacion(r)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-black transition-colors ${
                          r.status === 'pendiente'
                            ? 'bg-[#FFE600] text-[#111111] shadow-xs hover:bg-[#FFD600]'
                            : 'border border-[#E4E4E7] bg-[#F5F5F0] text-[#111111] hover:border-[#111111]'
                        }`}
                      >
                        <IconoOjo size={16} />
                        <span>{r.status === 'pendiente' ? 'Revisar capture y aprobar' : 'Ver detalle'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          VISTA 2: ESTUDIANTES, CUOTA MENSUAL, ABONOS Y ESTADO DE SOLVENCIA
         ===================================================================== */}
      {vista === 'estudiantes' && (
        <>
          {filas.length === 0 ? (
            <EstadoVacio titulo="Sin estudiantes" explicacion="Todavía no hay estudiantes registrados." />
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar estudiante por nombre o cédula…"
                  className="w-full rounded-xl border border-zr-border bg-zr-surface px-4 py-3 text-sm text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Select
                    value={filtroPrograma}
                    onChange={(e) => setFiltroPrograma(e.target.value)}
                    className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text"
                  >
                    <option value="">Todos los programas</option>
                    {programas.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value as '' | Estado | 'con_deuda')}
                    className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text"
                  >
                    <option value="">Todos los estados</option>
                    <option value="con_deuda">Con saldo pendiente (&gt; $0)</option>
                    {(Object.keys(ETIQUETA) as Estado[]).map((e) => (
                      <option key={e} value={e}>
                        {ETIQUETA[e]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zr-text-muted">
                    Mostrando {visibles.length} de {filas.length} estudiantes · Período {periodoActual}
                  </p>
                  <button
                    type="button"
                    disabled={generandoCargos}
                    onClick={() => void generarCargosDelMes()}
                    className="min-h-10 rounded-full bg-[#111111] px-4 text-xs font-black text-[#FFE600] shadow-xs hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {generandoCargos ? 'Generando cargos…' : `Generar mensualidades ${periodoActual}`}
                  </button>
                </div>
              </div>

              {/* Computadora: Tabla tipo Excel con Cuota, Abonado, Resta (USD + Bs), Acciones y Solvencia */}
              <div className="hidden max-h-[68dvh] overflow-auto rounded-xl border border-zr-border lg:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-zr-surface text-xs uppercase tracking-wider text-zr-text-muted">
                      <th className="sticky left-0 top-0 z-20 w-[220px] min-w-[200px] max-w-[230px] border-b border-r border-zr-border bg-zr-surface px-4 py-3 text-left font-bold text-zr-text">
                        Estudiante
                      </th>
                      <th className="sticky top-0 z-10 border-b border-zr-border bg-zr-surface px-3 py-3 text-right font-bold">
                        Mensualidad
                      </th>
                      <th className="sticky top-0 z-10 border-b border-zr-border bg-zr-surface px-3 py-3 text-right font-bold">
                        Abonado
                      </th>
                      <th className="sticky top-0 z-10 border-b border-zr-border bg-zr-surface px-3 py-3 text-right font-bold">
                        Resta por pagar
                      </th>
                      <th className="sticky top-0 z-10 border-b border-zr-border bg-zr-surface px-3 py-3 text-left font-bold">
                        Gestión rápida
                      </th>
                      <th className="sticky top-0 z-10 min-w-[280px] border-b border-zr-border bg-zr-surface px-3 py-3 text-left font-bold">
                        Estado de solvencia
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((f) => (
                      <tr key={f.studentId} className="border-b border-zr-border last:border-b-0 hover:bg-zr-surface/40">
                        <td className="sticky left-0 z-10 w-[220px] min-w-[200px] max-w-[230px] border-r border-zr-border bg-zr-surface px-4 py-2.5 shadow-[2px_0_8px_rgba(0,0,0,0.25)]">
                          <div className="flex items-start justify-between gap-1.5">
                            <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-zr-text" title={f.nombre}>
                              {f.nombre}
                            </p>
                            <BadgeNivelCashea nivel={f.nivelCashea} />
                          </div>
                          <p className="mt-0.5 truncate text-xs tabular-nums text-zr-text-muted">
                            {f.cedula} · {f.programa ?? f.cohorteNombre ?? 'sin programa'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zr-text">
                          {fmtUSD(f.debeMesUsd)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zr-success">
                          {fmtUSD(f.abonadoMesUsd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          <p className={`font-extrabold ${f.restaTotalUsd > 0.01 ? 'text-zr-warning' : 'text-zr-success'}`}>
                            {fmtUSD(f.restaTotalUsd)}
                          </p>
                          {tasaHoy > 0 && f.restaTotalUsd > 0.01 && (
                            <p className="text-[11px] text-zr-text-muted">{fmtVES(f.restaTotalUsd * tasaHoy)}</p>
                          )}
                          {f.saldoFavorUsd > 0.01 && (
                            <p className="text-[11px] font-bold text-zr-success">A favor: {fmtUSD(f.saldoFavorUsd)}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => abrirModalEstudiante(f, 'mensualidad')}
                              className="rounded-lg border border-zr-border bg-zr-bg px-2.5 py-1.5 text-xs font-bold text-zr-text hover:border-zr-blue"
                            >
                              Fijar cuota
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirModalEstudiante(f, 'abono_directo')}
                              className="rounded-lg bg-[#FFE600] px-2.5 py-1.5 text-xs font-extrabold text-[#111111] hover:bg-[#FFD600]"
                            >
                              + Abonar / Capture
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex gap-1.5">
                            {(Object.keys(ETIQUETA) as Estado[]).map((estado) => (
                              <button
                                key={estado}
                                onClick={() => elegirEstado(f, estado)}
                                disabled={guardandoId === f.studentId}
                                className={`rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
                                  f.estado === estado ? ESTILO[estado] : 'bg-zr-bg text-zr-text-muted'
                                }`}
                              >
                                {ETIQUETA[estado]}
                              </button>
                            ))}
                          </div>
                          {f.estado === 'solvente_pendiente' && f.hasta && (
                            <p className="mt-1 text-xs font-semibold text-zr-warning">Hasta el {textoFecha(f.hasta)}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Móvil: Tarjetas claras con saldo, abono y solvencia */}
              <div className="space-y-2.5 lg:hidden">
                {visibles.map((f) => (
                  <div key={f.studentId} className="zr-card space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="line-clamp-2 break-words text-sm font-bold text-zr-text">{f.nombre}</p>
                          <BadgeNivelCashea nivel={f.nivelCashea} />
                        </div>
                        <p className="mt-0.5 text-xs tabular-nums text-zr-text-muted">
                          {f.cedula} · {f.programa ?? f.cohorteNombre ?? 'sin programa'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase text-zr-text-muted">Debe</p>
                        <p className={`text-base font-extrabold tabular-nums ${f.restaTotalUsd > 0.01 ? 'text-zr-warning' : 'text-zr-success'}`}>
                          {fmtUSD(f.restaTotalUsd)}
                        </p>
                        {tasaHoy > 0 && f.restaTotalUsd > 0.01 && (
                          <p className="text-[11px] tabular-nums text-zr-text-muted">{fmtVES(f.restaTotalUsd * tasaHoy)}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-zr-bg/70 px-3 py-2 text-xs">
                      <span className="text-zr-text-muted">
                        Cuota: <strong className="text-zr-text">{fmtUSD(f.debeMesUsd)}</strong>
                      </span>
                      <span className="font-semibold text-zr-success">Abonado: {fmtUSD(f.abonadoMesUsd)}</span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => abrirModalEstudiante(f, 'mensualidad')}
                        className="min-h-11 flex-1 rounded-lg border border-zr-border bg-zr-bg text-xs font-bold text-zr-text"
                      >
                        Fijar cuota
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirModalEstudiante(f, 'abono_directo')}
                        className="min-h-11 flex-1 rounded-lg bg-[#FFE600] text-xs font-black text-[#111111]"
                      >
                        + Abonar / Capture
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(Object.keys(ETIQUETA) as Estado[]).map((estado) => (
                        <button
                          key={estado}
                          onClick={() => elegirEstado(f, estado)}
                          disabled={guardandoId === f.studentId}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
                            f.estado === estado ? ESTILO[estado] : 'bg-zr-bg text-zr-text-muted'
                          }`}
                        >
                          {ETIQUETA[estado]}
                        </button>
                      ))}
                    </div>
                    {f.estado === 'solvente_pendiente' && f.hasta && (
                      <p className="text-xs font-semibold text-zr-warning">Plazo hasta el {textoFecha(f.hasta)}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          VISTA 3: CONFIGURACIÓN DE TASA BCV, ALERTAS/BLOQUEO Y CUENTAS RECEPTORAS
         ===================================================================== */}
      {vista === 'config' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Tasa BCV y Calendario de Bloqueo */}
          <div className="space-y-5">
            <div className="zr-card space-y-3.5 p-5">
              <div className="flex items-center gap-2">
                <IconoFinanzas size={20} className="text-zr-blue-light" />
                <h3 className="text-base font-bold text-zr-text">Tasa oficial BCV (automática y respaldo manual)</h3>
              </div>
              <p className="text-xs leading-relaxed text-zr-text-muted">
                El sistema consulta automáticamente la tasa oficial BCV de cada día (y los viernes aplica la tasa con fecha valor lunes). Si deseas fijar manualmente la tasa del lunes o de un día pasado, guárdala aquí:
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">Fecha</label>
                  <input
                    type="date"
                    value={fechaTasaManual}
                    onChange={(e) => setFechaTasaManual(e.target.value)}
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">Bs. por cada $1 USD</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={valorTasaManual}
                    onChange={(e) => setValorTasaManual(e.target.value)}
                    placeholder="Ej. 54.2500"
                    className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm tabular-nums text-zr-text"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => void guardarTasaManual()}
                className="min-h-11 w-full rounded-xl bg-zr-blue text-xs font-bold text-white"
              >
                Guardar tasa BCV para esa fecha
              </button>
            </div>

            <div className="zr-card space-y-3.5 p-5">
              <h3 className="text-base font-bold text-zr-text">Calendario de recordatorios y bloqueo</h3>
              <ul className="space-y-1.5 text-xs text-zr-text-muted">
                <li>• <strong className="text-zr-text">Día 15 (Quincena):</strong> Recordatorio automático del monto pendiente.</li>
                <li>• <strong className="text-zr-text">Días 20 y 25:</strong> Advertencia preventiva de posible bloqueo.</li>
                <li>• <strong className="text-zr-text">Fin de mes:</strong> Segunda advertencia roja por mes vencido.</li>
              </ul>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">
                  ¿Cuándo bloquear automáticamente a No Solvente?
                </label>
                <Select
                  value={diaBloqueoAuto}
                  onChange={(e) => setDiaBloqueoAuto(e.target.value)}
                  className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-sm text-zr-text"
                >
                  <option value="0">Manual (Administración decide a quién bloquear con 1 clic)</option>
                  <option value="1">Automático el día 1 del mes siguiente</option>
                  <option value="5">Automático el día 5 del mes siguiente</option>
                  <option value="10">Automático el día 10 del mes siguiente</option>
                </Select>
              </div>
              <button
                type="button"
                onClick={() => void guardarReglaBloqueo()}
                className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg text-xs font-bold text-zr-text hover:border-zr-blue"
              >
                Guardar regla de bloqueo
              </button>
            </div>

            {programasPrecio.length > 0 && (
              <div className="zr-card space-y-3 p-5">
                <h3 className="text-base font-bold text-zr-text">Mensualidad base por programa (USD)</h3>
                <p className="text-xs text-zr-text-muted">
                  Se aplica por defecto a los estudiantes nuevos o sin tarifa personalizada al generar las mensualidades del mes.
                </p>
                <div className="space-y-2">
                  {programasPrecio.map((p, idx) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-zr-border bg-zr-bg p-2.5">
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-zr-text">
                        {p.siglas ? `${p.siglas} · ` : ''}{p.name}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={p.fee}
                        onChange={(e) => {
                          const copia = [...programasPrecio]
                          copia[idx] = { ...p, fee: e.target.value }
                          setProgramasPrecio(copia)
                        }}
                        className="w-24 rounded-lg border border-zr-border bg-white px-2.5 py-1.5 text-right text-xs font-bold tabular-nums text-[#111111]"
                      />
                      <button
                        type="button"
                        disabled={guardandoId === p.id}
                        onClick={() => void guardarPrecioPrograma(p.id, p.fee)}
                        className="min-h-8 rounded-lg bg-[#FFE600] px-3 text-xs font-black text-[#111111] disabled:opacity-50"
                      >
                        Guardar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Cuentas receptoras donde pagan los estudiantes */}
          <div className="zr-card space-y-4 p-5">
            <h3 className="text-base font-bold text-zr-text">Cuentas y métodos donde reciben pagos</h3>
            <div className="space-y-2">
              {cuentas.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-zr-border bg-zr-bg p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-zr-text">
                      {c.label} ({c.currency})
                    </p>
                    <p className="truncate text-[11px] text-zr-text-muted">
                      {c.bank_name} · {c.phone_or_account}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void alternarCuentaActiva(c)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      c.is_active ? 'bg-zr-success/15 text-zr-success' : 'bg-zr-surface text-zr-text-muted'
                    }`}
                  >
                    {c.is_active ? 'Visible' : 'Oculta'}
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={crearCuentaReceptora} className="space-y-2.5 border-t border-zr-border pt-4">
              <p className="text-xs font-bold uppercase text-zr-blue-light">+ Agregar cuenta receptora</p>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={nuevaCuenta.channel}
                  onChange={(e) => {
                    const ch = e.target.value as CanalPago
                    const sugerida = CANALES_PAGO.find((x) => x.id === ch)?.monedaSugerida ?? 'VES'
                    setNuevaCuenta({ ...nuevaCuenta, channel: ch, currency: sugerida })
                  }}
                  className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                >
                  {CANALES_PAGO.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
                <Select
                  value={nuevaCuenta.currency}
                  onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, currency: e.target.value as 'VES' | 'USD' })}
                  className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                >
                  <option value="VES">Recibe en Bolívares (Bs.)</option>
                  <option value="USD">Recibe en USD / USDT</option>
                </Select>
              </div>
              <input
                value={nuevaCuenta.label}
                onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, label: e.target.value })}
                placeholder="Nombre visible (ej. Pago Móvil Banesco ZR)"
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
              />
              <input
                value={nuevaCuenta.bank_name}
                onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, bank_name: e.target.value })}
                placeholder="Banco o plataforma (ej. 0134 - Banesco o Binance)"
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={nuevaCuenta.rif_or_id}
                  onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, rif_or_id: e.target.value })}
                  placeholder="RIF o Cédula (ej. J-500...)"
                  className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                />
                <input
                  value={nuevaCuenta.phone_or_account}
                  onChange={(e) => setNuevaCuenta({ ...nuevaCuenta, phone_or_account: e.target.value })}
                  placeholder="Teléfono, N° cuenta o correo"
                  className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                />
              </div>
              <button
                type="submit"
                className="min-h-11 w-full rounded-xl bg-zr-blue text-xs font-bold text-white"
              >
                Agregar cuenta
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: REVISAR CAPTURE Y VALIDAR PAGO (BS <-> USD A TASA DE ESA FECHA)
         ===================================================================== */}
      {modalValidar && (() => {
        const val = parseFloat(modalValidar.montoTexto.replace(',', '.')) || 0
        const tasa = modalValidar.tasaFecha > 0 ? modalValidar.tasaFecha : tasaHoy
        const calcUsd =
          modalValidar.monedaEntrada === 'USD'
            ? val
            : tasa > 0
            ? Math.round((val / tasa) * 100) / 100
            : 0
        const calcVes =
          modalValidar.monedaEntrada === 'VES'
            ? val
            : tasa > 0
            ? Math.round(val * tasa * 100) / 100
            : 0

        return (
          <div
            className="fixed inset-0 z-[85] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-5"
            onClick={() => setModalValidar(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92dvh] w-full max-w-2xl space-y-4 overflow-auto rounded-t-3xl border border-[#E4E4E7] bg-white p-5 pb-8 text-[#111111] shadow-2xl sm:rounded-3xl sm:pb-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-zr-blue-light">
                    Validación de transacción
                  </p>
                  <h3 className="zr-display text-xl text-zr-text">{modalValidar.rep.nombreEstudiante}</h3>
                  <p className="text-xs text-zr-text-muted">
                    Cédula: {modalValidar.rep.cedulaEstudiante}
                    {modalValidar.rep.programaEstudiante ? ` · ${modalValidar.rep.programaEstudiante}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalValidar(null)}
                  className="rounded-lg border border-zr-border px-3 py-1.5 text-xs font-bold text-zr-text"
                >
                  Cerrar
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Columna izquierda: Capture */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-zr-text-muted">Capture adjunto</p>
                  {modalValidar.captureUrl ? (
                    <a
                      href={modalValidar.captureUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-zr-border bg-zr-bg"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={modalValidar.captureUrl}
                        alt="Comprobante de pago"
                        className="max-h-80 w-full object-contain"
                      />
                    </a>
                  ) : (
                    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-zr-border bg-zr-bg p-4 text-center text-xs text-zr-text-muted">
                      {modalValidar.rep.receiptPath ? 'Cargando capture…' : 'Sin imagen adjunta (pago en taquilla/efectivo)'}
                    </div>
                  )}

                  <div className="rounded-xl border border-zr-border bg-zr-bg p-3 text-xs space-y-1">
                    <p><strong>Tipo:</strong> {TIPOS_PAGO.find((t) => t.id === modalValidar.rep.paymentType)?.label}</p>
                    <p><strong>Concepto:</strong> {modalValidar.rep.concept || '—'}</p>
                    <p><strong>Método:</strong> {CANALES_PAGO.find((c) => c.id === modalValidar.rep.paymentChannel)?.label}</p>
                    <p><strong>Banco origen:</strong> {modalValidar.rep.originBank || '—'}</p>
                    <p><strong>Cuenta destino:</strong> {modalValidar.rep.destinationAccountLabel || '—'}</p>
                    <p><strong>Referencia:</strong> <span className="font-bold tabular-nums">{modalValidar.rep.referenceNumber || '—'}</span></p>
                    <p><strong>Fecha del pago:</strong> <span className="font-bold">{modalValidar.rep.paymentDate}</span></p>
                  </div>
                  {esReferenciaRepetida(modalValidar.rep) && (
                    <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-700">
                      Atención: Este número de referencia aparece repetido en otro reporte del mismo método de pago. Verifica bien el banco antes de aprobar.
                    </p>
                  )}
                </div>

                {/* Columna derecha: Calculadora Bs <-> USD a la tasa de esa fecha y Aprobación */}
                <div className="space-y-3.5">
                  <div className="rounded-xl border border-zr-blue/35 bg-zr-blue/10 p-3 text-xs">
                    <p className="font-bold text-zr-blue-light">
                      Tasa BCV del {modalValidar.rep.paymentDate}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-zr-text-muted">Bs/$:</span>
                      <input
                        type="number"
                        step="0.0001"
                        value={modalValidar.tasaFecha || ''}
                        onChange={(e) =>
                          setModalValidar({ ...modalValidar, tasaFecha: parseFloat(e.target.value) || 0 })
                        }
                        className="w-32 rounded-lg border border-zr-border bg-zr-bg px-2.5 py-1.5 text-sm font-bold tabular-nums text-zr-text"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-zr-text-muted">
                      {modalValidar.cargandoTasa
                        ? 'Verificando tasa histórica de esa fecha…'
                        : 'Si pagó el viernes pasado u otro día, toma automáticamente la tasa de ese día.'}
                    </p>
                  </div>

                  <ToggleSwitch
                    variante="zrcash"
                    valor={modalValidar.monedaEntrada}
                    onChange={(v) => setModalValidar({ ...modalValidar, monedaEntrada: v })}
                    opciones={[
                      { id: 'VES', label: 'Validar en Bs.' },
                      { id: 'USD', label: 'Validar en USD ($)' },
                    ]}
                  />

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                      Monto real verificado en el banco ({modalValidar.monedaEntrada === 'VES' ? 'Bolívares' : 'Dólares'})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={modalValidar.montoTexto}
                      onChange={(e) => setModalValidar({ ...modalValidar, montoTexto: e.target.value })}
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-3 text-lg font-extrabold tabular-nums text-zr-text"
                    />
                    <div className="mt-2 rounded-lg bg-zr-bg px-3 py-2 text-xs">
                      <p className="text-zr-text-muted">
                        Se descontará al estudiante:{' '}
                        <strong className="text-sm text-zr-success">{fmtUSD(calcUsd)}</strong>{' '}
                        <span className="tabular-nums">({fmtVES(calcVes)})</span>
                      </p>
                    </div>
                  </div>

                  {modalValidar.rep.status === 'pendiente' && (
                    <>
                      <button
                        type="button"
                        disabled={guardandoId === modalValidar.rep.id}
                        onClick={() => void aprobarPagoConfirmado()}
                        className="min-h-12 w-full rounded-xl bg-zr-success text-sm font-bold text-white disabled:opacity-50"
                      >
                        {guardandoId === modalValidar.rep.id ? 'Procesando…' : `Aprobar y descontar ${fmtUSD(calcUsd)}`}
                      </button>

                      <div className="space-y-2 border-t border-zr-border pt-3">
                        <input
                          value={modalValidar.motivoRechazo}
                          onChange={(e) => setModalValidar({ ...modalValidar, motivoRechazo: e.target.value })}
                          placeholder="Si no coincide, escribe el motivo para observarlo…"
                          className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                        />
                        <button
                          type="button"
                          disabled={guardandoId === modalValidar.rep.id}
                          onClick={() => void rechazarPagoConfirmado()}
                          className="min-h-10 w-full rounded-xl border border-zr-error/40 bg-zr-error/12 text-xs font-bold text-zr-error"
                        >
                          Observar / Rechazar comprobante
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* =====================================================================
          MODAL 2: FIJAR MENSUALIDAD O CARGAR ABONO + CAPTURE DESDE ADMINISTRACIÓN
         ===================================================================== */}
      {modalCargoEst && (() => {
        const val = parseFloat(modalCargoEst.montoAbono.replace(',', '.')) || 0
        const tasa = modalCargoEst.tasaPago > 0 ? modalCargoEst.tasaPago : tasaHoy
        const eqUsd = modalCargoEst.monedaAbono === 'USD' ? val : tasa > 0 ? Math.round((val / tasa) * 100) / 100 : 0
        const eqVes = modalCargoEst.monedaAbono === 'VES' ? val : tasa > 0 ? Math.round(val * tasa * 100) / 100 : 0

        return (
          <div
            className="fixed inset-0 z-[85] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-5"
            onClick={() => setModalCargoEst(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-auto rounded-t-3xl border border-[#E4E4E7] bg-white p-5 pb-8 text-[#111111] shadow-2xl sm:rounded-3xl sm:pb-6"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="zr-display text-xl text-zr-text">{modalCargoEst.est.nombre}</h3>
                  <p className="text-xs text-zr-text-muted">
                    {modalCargoEst.est.cedula} · Saldo pendiente actual: <strong>{fmtUSD(modalCargoEst.est.restaTotalUsd)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalCargoEst(null)}
                  className="rounded-lg border border-zr-border px-3 py-1 text-xs font-bold text-zr-text"
                >
                  Cerrar
                </button>
              </div>

              <ToggleSwitch
                valor={modalCargoEst.modo}
                onChange={(v) => setModalCargoEst({ ...modalCargoEst, modo: v })}
                opciones={[
                  { id: 'mensualidad', label: 'Fijar mensualidad / cargo' },
                  { id: 'abono_directo', label: 'Abonar / Subir capture' },
                ]}
              />

              {modalCargoEst.modo === 'mensualidad' ? (
                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zr-text-muted">
                      Mensualidad del estudiante en USD ({periodoActual})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={modalCargoEst.cuotaUsdTexto}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, cuotaUsdTexto: e.target.value })}
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-lg font-bold tabular-nums text-zr-text"
                    />
                    {tasaHoy > 0 && (
                      <p className="mt-1 text-xs text-zr-text-muted">
                        Equivale hoy a {fmtVES((parseFloat(modalCargoEst.cuotaUsdTexto) || 0) * tasaHoy)} (Tasa BCV)
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 rounded-xl border border-zr-border bg-zr-bg p-3.5">
                    <p className="text-xs font-bold text-zr-blue-light">+ Agregar cargo extra opcional (Inscripción / Herramientas)</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={modalCargoEst.cargoAdicionalTipo}
                        onChange={(e) => setModalCargoEst({ ...modalCargoEst, cargoAdicionalTipo: e.target.value as TipoPago })}
                        className="rounded-lg border border-zr-border bg-zr-surface px-2.5 py-2 text-xs text-zr-text"
                      >
                        <option value="inscripcion">Inscripción</option>
                        <option value="herramientas">Herramientas</option>
                        <option value="otro">Pago extra / Otro</option>
                      </Select>
                      <input
                        type="number"
                        step="0.01"
                        value={modalCargoEst.cargoAdicionalUsd}
                        onChange={(e) => setModalCargoEst({ ...modalCargoEst, cargoAdicionalUsd: e.target.value })}
                        placeholder="Monto USD (ej. 25)"
                        className="rounded-lg border border-zr-border bg-zr-surface px-3 py-2 text-xs tabular-nums text-zr-text"
                      />
                    </div>
                    <input
                      value={modalCargoEst.cargoAdicionalConcepto}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, cargoAdicionalConcepto: e.target.value })}
                      placeholder="Concepto del cargo extra (opcional)"
                      className="w-full rounded-lg border border-zr-border bg-zr-surface px-3 py-2 text-xs text-zr-text"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={guardandoId === modalCargoEst.est.studentId}
                    onClick={() => void guardarMensualidadOCargo()}
                    className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white disabled:opacity-50"
                  >
                    Guardar monto a pagar
                  </button>

                  <button
                    type="button"
                    disabled={guardandoId === modalCargoEst.est.studentId}
                    onClick={() => void activarCasheaDesdeAdmin(modalCargoEst.est)}
                    className="min-h-11 w-full rounded-xl bg-[#FFE600] font-['Plus_Jakarta_Sans','Montserrat',var(--font-raleway),sans-serif] text-xs font-black tracking-tight text-[#111111] transition-colors hover:bg-[#FFD600] disabled:opacity-50"
                  >
                    Fraccionar mes actual con cashea (Nivel {modalCargoEst.est.nivelCashea} · 0% interés)
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={modalCargoEst.tipoPago}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, tipoPago: e.target.value as TipoPago })}
                      className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-xs text-zr-text"
                    >
                      {TIPOS_PAGO.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={modalCargoEst.canal}
                      onChange={(e) => {
                        const ch = e.target.value as CanalPago
                        const mon = CANALES_PAGO.find((c) => c.id === ch)?.monedaSugerida ?? 'VES'
                        setModalCargoEst({ ...modalCargoEst, canal: ch, monedaAbono: mon })
                      }}
                      className="rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-xs text-zr-text"
                    >
                      {CANALES_PAGO.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {cuentas.length > 0 && (
                    <Select
                      value={modalCargoEst.cuentaId}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, cuentaId: e.target.value })}
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-xs text-zr-text"
                    >
                      {cuentas.map((c) => (
                        <option key={c.id} value={c.id}>
                          Cuenta destino: {c.label}
                        </option>
                      ))}
                    </Select>
                  )}

                  {modalCargoEst.canal === 'pago_movil' || modalCargoEst.canal === 'transferencia' ? (
                    <Select
                      value={modalCargoEst.banco}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, banco: e.target.value })}
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-xs text-zr-text"
                    >
                      {BANCOS_VENEZUELA.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="OTRO">Otro banco…</option>
                    </Select>
                  ) : (
                    <input
                      value={modalCargoEst.bancoOtro}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, bancoOtro: e.target.value })}
                      placeholder="Detalle de plataforma / correo (Binance, Zelle, etc.)"
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2.5 text-xs text-zr-text"
                    />
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-zr-text-muted">Fecha del pago</label>
                      <input
                        type="date"
                        max={hoyISO}
                        value={modalCargoEst.fechaPago}
                        onChange={(e) => void cambiarFechaAbonoAdmin(e.target.value)}
                        className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs text-zr-text"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-zr-text-muted">Referencia</label>
                      <input
                        value={modalCargoEst.referencia}
                        onChange={(e) => setModalCargoEst({ ...modalCargoEst, referencia: e.target.value })}
                        placeholder="N° referencia"
                        className="w-full rounded-xl border border-zr-border bg-zr-bg px-3 py-2 text-xs tabular-nums text-zr-text"
                      />
                    </div>
                  </div>

                  <ToggleSwitch
                    variante="zrcash"
                    valor={modalCargoEst.monedaAbono}
                    onChange={(v) => setModalCargoEst({ ...modalCargoEst, monedaAbono: v })}
                    opciones={[
                      { id: 'VES', label: 'Monto en Bs.' },
                      { id: 'USD', label: 'Monto en USD ($)' },
                    ]}
                  />

                  <div>
                    <input
                      type="number"
                      step="0.01"
                      value={modalCargoEst.montoAbono}
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, montoAbono: e.target.value })}
                      placeholder={modalCargoEst.monedaAbono === 'VES' ? 'Monto en Bolívares' : 'Monto en Dólares'}
                      className="w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-base font-bold tabular-nums text-zr-text"
                    />
                    <p className="mt-1 text-xs text-zr-blue-light">
                      Tasa BCV ({modalCargoEst.fechaPago}): {fmtTasa(tasa)} → Descuenta <strong>{fmtUSD(eqUsd)}</strong> ({fmtVES(eqVes)})
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zr-border bg-zr-bg p-3 text-xs font-semibold text-zr-text hover:border-zr-blue">
                    <IconoCamara size={18} className="text-zr-blue-light" />
                    <span>{modalCargoEst.archivoCapture ? modalCargoEst.archivoCapture.name : 'Adjuntar capture (opcional para Admin)'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => setModalCargoEst({ ...modalCargoEst, archivoCapture: e.target.files?.[0] ?? null })}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={guardandoId === modalCargoEst.est.studentId}
                    onClick={() => void registrarYAprobarAbonoDirecto()}
                    className="min-h-12 w-full rounded-xl bg-zr-success text-sm font-bold text-white disabled:opacity-50"
                  >
                    Registrar y descontar {fmtUSD(eqUsd)}
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {/* MODAL 3: Plazo manual de Solvente (PENDIENTE) */}
      {plazo && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          onClick={() => setPlazo(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-t-3xl border border-[#E4E4E7] bg-white p-6 pb-8 text-[#111111] shadow-2xl sm:rounded-3xl sm:pb-6"
          >
            <div>
              <p className="zr-display text-xl text-zr-text">Solvente (PENDIENTE)</p>
              <p className="mt-1 text-sm text-zr-text-muted">{plazo.nombre}</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-zr-text-muted">¿Hasta cuándo tiene chance?</label>
              <input
                type="date"
                value={plazo.fecha}
                min={hoyISO}
                onChange={(e) => setPlazo({ ...plazo, fecha: e.target.value })}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-3 py-3 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              />
              <p className="mt-2 text-xs text-zr-text-muted">
                Si pasa ese día y no se confirma el pago, pasa solo a &ldquo;No Solvente&rdquo; y queda bloqueado.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPlazo(null)}
                className="min-h-12 flex-1 rounded-lg border border-zr-border text-sm font-bold text-zr-text"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  const { studentId, fecha } = plazo
                  setPlazo(null)
                  void cambiarEstado(studentId, 'solvente_pendiente', fecha)
                }}
                disabled={!plazo.fecha}
                className="min-h-12 flex-1 rounded-lg bg-zr-warning text-sm font-bold text-zr-bg disabled:opacity-50"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
      <ReciboDigitalModal datos={reciboAbierto} onClose={() => setReciboAbierto(null)} />
    </div>
  )
}
