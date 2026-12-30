import { NextRequest } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { hoyCaracasISO } from '@/lib/bcv'

/**
 * Endpoint oficial de Tasa BCV para Finanzas y Mis Pagos (/api/bcv?fecha=YYYY-MM-DD).
 *
 * Orden de resolución para máxima resiliencia en Venezuela:
 * 1. Si existe una tasa guardada en `exchange_rates` para esa fecha exacta
 *    (p. ej. fijada manualmente por Administración o ya cacheada), la usa.
 * 2. Consulta Al Cambio GraphQL (misma fuente verificada que usa ZR Coffee)
 *    con la ventana exacta de `dateBcvFees` para esa fecha:
 *    - Si la fecha cae sábado o domingo, retrocede automáticamente al viernes
 *      (regla legal BCV: viernes rige fin de semana y lunes).
 *    - Si se pide "modo lunes desde viernes" (`?modo=lunes` o viernes tarde),
 *      busca primero la tasa con fecha valor lunes si el BCV ya la publicó;
 *      si aún no ha salido (viernes en la mañana), devuelve la vigente del viernes.
 * 3. Respaldo secundario: DolarAPI (`ve.dolarapi.com/v1/dolares/oficial`) si
 *    Al Cambio no responde y la fecha es hoy.
 * 4. Último respaldo offline: la tasa más reciente en `exchange_rates` <= fecha.
 */

const ALCAMBIO_GRAPHQL = 'https://api.alcambio.app/graphql'
const OFFSET_CARACAS_MS = 14_400_000 // UTC-4

const QUERY = `query TasaVE($countryCode: String!, $dateSearch: DateSearchInput) {
  getCountryConversions(payload: { countryCode: $countryCode }, dateSearch: $dateSearch) {
    dateBcv
    conversionRates {
      baseValue
      official
      type
      rateCurrency { code }
    }
  }
}`

interface RespuestaAlCambio {
  data?: {
    getCountryConversions?: {
      dateBcv: number | null
      conversionRates: {
        baseValue: number
        official: boolean
        type: string
        rateCurrency: { code: string }
      }[]
    }
  }
}

function ventanaParaFechaISO(fechaISO: string) {
  const [y, m, d] = fechaISO.split('-').map(Number)
  const baseUTC = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  const diaSemana = baseUTC.getUTCDay()
  // Sábado (6) -> Viernes (-1); Domingo (0) -> Viernes (-2)
  const retroceso = diaSemana === 6 ? 1 : diaSemana === 0 ? 2 : 0
  const inicio = Date.UTC(y, m - 1, d - retroceso) + OFFSET_CARACAS_MS
  const fin = inicio + 480 * 60 * 1000
  const fechaEfectiva = new Date(Date.UTC(y, m - 1, d - retroceso, 12, 0, 0)).toISOString().slice(0, 10)
  return { startDate: inicio, endDate: fin, filterByField: 'dateBcvFees', fechaEfectiva }
}

function siguienteLunesISO(fechaISO: string): string | null {
  const [y, m, d] = fechaISO.split('-').map(Number)
  const baseUTC = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  const dia = baseUTC.getUTCDay()
  if (dia !== 5 && dia !== 6 && dia !== 0) return null
  const sumar = dia === 5 ? 3 : dia === 6 ? 2 : 1
  return new Date(Date.UTC(y, m - 1, d + sumar, 12, 0, 0)).toISOString().slice(0, 10)
}

async function consultarAlCambio(fechaISO: string): Promise<number | null> {
  try {
    const ventana = ventanaParaFechaISO(fechaISO)
    const res = await fetch(ALCAMBIO_GRAPHQL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: QUERY,
        variables: {
          countryCode: 'VE',
          dateSearch: {
            startDate: ventana.startDate,
            endDate: ventana.endDate,
            filterByField: ventana.filterByField,
          },
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) return null
    const json: RespuestaAlCambio = await res.json()
    const fila = json.data?.getCountryConversions?.conversionRates.find(
      (r) => r.type === 'SECONDARY' && r.official && r.rateCurrency.code === 'USD',
    )
    return fila && fila.baseValue > 0 ? Number(fila.baseValue) : null
  } catch {
    return null
  }
}

async function consultarDolarApiHoy(): Promise<number | null> {
  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const json = (await res.json()) as { promedio?: number }
    return json.promedio && json.promedio > 0 ? Number(json.promedio) : null
  } catch {
    return null
  }
}

export async function GET(req: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'No autenticado' }, { status: 401 })

  const hoy = hoyCaracasISO()
  const paramFecha = req.nextUrl.searchParams.get('fecha')
  const fechaSolicitada = paramFecha && /^\d{4}-\d{2}-\d{2}$/.test(paramFecha) ? paramFecha : hoy
  const esConsultaHoy = fechaSolicitada === hoy

  // Regla especial pedida: "Si es un viernes (o fin de semana), a la tasa del lunes"
  // cuando el estudiante consulta cuánto debe pagar hoy, si el BCV ya publicó la
  // tasa con fecha valor lunes (o Administración ya la cargó para el lunes).
  const lunesSiguiente = esConsultaHoy ? siguienteLunesISO(fechaSolicitada) : null

  // 1) Revisar si ya está en base de datos (priorizando lunes si hoy es viernes/fin de semana)
  if (lunesSiguiente) {
    const { data: filaLunes } = await supabase
      .from('exchange_rates')
      .select('rate_date, usd_to_ves, source')
      .eq('rate_date', lunesSiguiente)
      .maybeSingle()
    if (filaLunes && Number(filaLunes.usd_to_ves) > 0) {
      return Response.json({
        tasa: Number(filaLunes.usd_to_ves),
        fecha: filaLunes.rate_date,
        fuente: filaLunes.source,
        esTasaLunes: true,
      })
    }
  }

  const { data: filaExacta } = await supabase
    .from('exchange_rates')
    .select('rate_date, usd_to_ves, source')
    .eq('rate_date', fechaSolicitada)
    .maybeSingle()

  if (filaExacta && filaExacta.source === 'manual' && Number(filaExacta.usd_to_ves) > 0) {
    return Response.json({
      tasa: Number(filaExacta.usd_to_ves),
      fecha: filaExacta.rate_date,
      fuente: 'manual',
      esTasaLunes: false,
    })
  }

  // 2) Si hoy es viernes/sábado/domingo, intentar traer primero la tasa con fecha valor lunes
  if (lunesSiguiente) {
    const tasaLunes = await consultarAlCambio(lunesSiguiente)
    if (tasaLunes && tasaLunes > 0) {
      await supabase.rpc('cachear_tasa_bcv' as never, {
        p_rate_date: lunesSiguiente,
        p_usd_to_ves: tasaLunes,
        p_source: 'bcv_lunes',
      } as never)
      return Response.json({
        tasa: tasaLunes,
        fecha: lunesSiguiente,
        fuente: 'bcv_lunes',
        esTasaLunes: true,
      })
    }
  }

  // 3) Si ya estaba cacheada automáticamente en DB para esa fecha, devolverla
  if (filaExacta && Number(filaExacta.usd_to_ves) > 0) {
    return Response.json({
      tasa: Number(filaExacta.usd_to_ves),
      fecha: filaExacta.rate_date,
      fuente: filaExacta.source,
      esTasaLunes: false,
    })
  }

  // 4) Consultar Al Cambio para la fecha exacta solicitada (ej. viernes pasado)
  let tasaRemota = await consultarAlCambio(fechaSolicitada)
  if (!tasaRemota && esConsultaHoy) {
    tasaRemota = await consultarDolarApiHoy()
  }

  if (tasaRemota && tasaRemota > 0) {
    await supabase.rpc('cachear_tasa_bcv' as never, {
      p_rate_date: fechaSolicitada,
      p_usd_to_ves: tasaRemota,
      p_source: 'bcv_oficial',
    } as never)
    return Response.json({
      tasa: tasaRemota,
      fecha: fechaSolicitada,
      fuente: 'bcv_oficial',
      esTasaLunes: Boolean(lunesSiguiente),
    })
  }

  // 5) Último respaldo: la última tasa conocida en base de datos <= fechaSolicitada
  const { data: ultima } = await supabase
    .from('exchange_rates')
    .select('rate_date, usd_to_ves, source')
    .lte('rate_date', fechaSolicitada)
    .order('rate_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (ultima && Number(ultima.usd_to_ves) > 0) {
    return Response.json({
      tasa: Number(ultima.usd_to_ves),
      fecha: ultima.rate_date,
      fuente: 'historial_db',
      esTasaLunes: false,
    })
  }

  return Response.json(
    { error: 'No se pudo obtener la tasa BCV automática para esa fecha. Puedes escribirla manualmente.' },
    { status: 502 },
  )
}
