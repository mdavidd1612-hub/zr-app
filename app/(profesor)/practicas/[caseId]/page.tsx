'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Etiqueta, Regla, Seccion } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoAviso, IconoCheck } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'

interface CasoDetalle {
  id: string
  kind: 'sintetico' | 'real'
  practice_date: string
  title: string
  vehicle_context: string | null
  scenario: string
  symptoms: string[]
}

interface RespuestaIntento {
  attempt_id: string
  calibration_flag: 'pendiente' | 'sobreconfianza' | 'calibrado_acierto' | 'calibrado_error'
  calibration_message: string
  reference_hypothesis: string
  reference_measurements: string
  reference_reasoning: string
  correct_diagnosis: string
}

type Confianza = 'baja' | 'media' | 'alta'

export default function EnsayoCasoPage() {
  const params = useParams()
  const router = useRouter()
  const caseId = params.caseId as string

  const [caso, setCaso] = useState<CasoDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [hipotesis, setHipotesis] = useState('')
  const [mediciones, setMediciones] = useState('')
  const [razonamiento, setRazonamiento] = useState('')
  const [confianza, setConfianza] = useState<Confianza>('media')
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<RespuestaIntento | null>(null)
  const [calibrando, setCalibrando] = useState(false)

  const cargar = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.replace('/login')
      return
    }

    const { data, error: errCaso } = await supabase
      .from('practice_cases' as never)
      .select('id, kind, practice_date, title, vehicle_context, scenario, symptoms')
      .eq('id', caseId)
      .maybeSingle()

    if (errCaso || !data) {
      setError('No se encontró el caso solicitado o no tienes permiso para verlo.')
      setCargando(false)
      return
    }

    const fila = data as unknown as CasoDetalle
    setCaso({
      ...fila,
      symptoms: Array.isArray(fila.symptoms) ? fila.symptoms.map(String) : [],
    })
    setCargando(false)
  }, [caseId, router])

  useEffect(() => {
    let cancelado = false
    Promise.resolve().then(() => {
      if (!cancelado) void cargar()
    })
    return () => { cancelado = true }
  }, [cargar])

  async function enviarCuatroPasos(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)

    const { data, error: errRpc } = await createClient().rpc('fn_enviar_intento_caso' as never, {
      p_case_id: caseId,
      p_hypothesis: hipotesis.trim(),
      p_measurements: mediciones.trim(),
      p_reasoning: razonamiento.trim(),
      p_confidence: confianza,
      p_self_matched: null,
    } as never)

    setEnviando(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }
    setResultado(data as unknown as RespuestaIntento)
  }

  async function registrarCalibracion(coincidio: boolean) {
    setCalibrando(true)
    setError(null)
    const { data, error: errRpc } = await createClient().rpc('fn_enviar_intento_caso' as never, {
      p_case_id: caseId,
      p_hypothesis: hipotesis.trim(),
      p_measurements: mediciones.trim(),
      p_reasoning: razonamiento.trim(),
      p_confidence: confianza,
      p_self_matched: coincidio,
    } as never)
    setCalibrando(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }
    setResultado(data as unknown as RespuestaIntento)
  }

  if (cargando) return <PantallaEsqueleto />

  if (!caso) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="mx-auto max-w-3xl space-y-6">
          <BotonVolver href="/practicas" />
          <div className="zr-card p-6 text-center">
            <p className="text-base font-bold text-zr-text">{error ?? 'Caso no disponible'}</p>
          </div>
        </div>
      </div>
    )
  }

  const completo = hipotesis.trim().length >= 3 && mediciones.trim().length >= 3 && razonamiento.trim().length >= 3

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="mx-auto max-w-3xl space-y-8">
        <BotonVolver href="/practicas" />

        <Encabezado
          sobretitulo={caso.kind === 'sintetico' ? 'Caso sintético · Prototipo 4 pasos' : `Caso real del taller · ${caso.practice_date}`}
          titulo={caso.title}
          descripcion={caso.vehicle_context ?? undefined}
        />

        <div className="zr-card space-y-3 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-zr-blue-mid">Escenario</p>
          <p className="text-sm leading-relaxed text-zr-text">{caso.scenario}</p>
          {caso.symptoms.length > 0 && (
            <div className="border-t border-zr-border/60 pt-3">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-zr-text-muted">Síntomas observados</p>
              <ul className="space-y-1 text-sm text-zr-text-muted">
                {caso.symptoms.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zr-blue-mid" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <p className="rounded-xl border border-zr-blue/30 bg-zr-blue/10 px-4 py-3 text-xs text-zr-text">
          <span className="font-bold text-zr-blue-mid">Regla pedagógica:</span> este ejercicio no produce nota. La referencia técnica se revela únicamente al completar los 4 pasos.
        </p>

        {error && (
          <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
            {error}
          </p>
        )}

        <Seccion numero={1} titulo="Resuelve en 4 pasos">
          <form onSubmit={enviarCuatroPasos} className="zr-card space-y-5 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                Paso 1 · ¿Cuál es tu hipótesis principal?
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={hipotesis}
                onChange={(e) => setHipotesis(e.target.value)}
                placeholder="Qué sistema o componente sospechas que origina la falla…"
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                Paso 2 · ¿Qué medirías primero y con qué instrumento?
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={mediciones}
                onChange={(e) => setMediciones(e.target.value)}
                placeholder="Secuencia exacta de pruebas (voltaje, caída de tensión, presión, escáner)…"
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                Paso 3 · Explica tu razonamiento técnico
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={razonamiento}
                onChange={(e) => setRazonamiento(e.target.value)}
                placeholder="Por qué esas mediciones confirman o descartan tu hipótesis…"
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-4 py-3 text-sm text-zr-text placeholder:text-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                Paso 4 · ¿Qué tan seguro estás de tu diagnóstico?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['baja', 'media', 'alta'] as const).map((nivel) => (
                  <button
                    key={nivel}
                    type="button"
                    onClick={() => setConfianza(nivel)}
                    aria-pressed={confianza === nivel}
                    className={`min-h-12 rounded-xl border text-sm font-bold capitalize transition-colors ${
                      confianza === nivel
                        ? 'border-zr-blue bg-zr-blue text-white'
                        : 'border-zr-border bg-zr-bg text-zr-text'
                    }`}
                  >
                    {nivel}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!completo || enviando}
              className="min-h-12 w-full rounded-xl bg-zr-blue px-5 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:opacity-40"
            >
              {enviando ? 'Revelando referencia…' : resultado ? 'Actualizar mi respuesta' : 'Enviar 4 pasos y ver referencia'}
            </button>
          </form>
        </Seccion>

        {resultado && (
          <>
            <Regla />
            <Seccion numero={2} titulo="Referencia técnica y calibración">
              <div className="zr-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-zr-text">Diagnóstico de referencia</p>
                  <Etiqueta
                    tono={
                      resultado.calibration_flag === 'sobreconfianza'
                        ? 'error'
                        : resultado.calibration_flag === 'calibrado_acierto'
                          ? 'exito'
                          : 'aviso'
                    }
                  >
                    {resultado.calibration_flag === 'sobreconfianza'
                      ? 'Alerta de sobreconfianza'
                      : resultado.calibration_flag === 'calibrado_acierto'
                        ? 'Calibrado · acierto'
                        : resultado.calibration_flag === 'calibrado_error'
                          ? 'Calibrado · a reforzar'
                          : 'Pendiente de autoverificación'}
                  </Etiqueta>
                </div>

                {resultado.correct_diagnosis && (
                  <p className="rounded-xl border border-zr-blue/30 bg-zr-blue/10 p-4 text-sm font-semibold text-zr-text">
                    {resultado.correct_diagnosis}
                  </p>
                )}

                <div className="space-y-3 text-sm">
                  {resultado.reference_hypothesis && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">Hipótesis esperada</p>
                      <p className="mt-1 whitespace-pre-wrap text-zr-text">{resultado.reference_hypothesis}</p>
                    </div>
                  )}
                  {resultado.reference_measurements && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">Mediciones recomendadas</p>
                      <p className="mt-1 whitespace-pre-wrap text-zr-text">{resultado.reference_measurements}</p>
                    </div>
                  )}
                  {resultado.reference_reasoning && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">Razonamiento técnico</p>
                      <p className="mt-1 whitespace-pre-wrap text-zr-text">{resultado.reference_reasoning}</p>
                    </div>
                  )}
                </div>

                <div className="border-t border-zr-border/60 pt-4">
                  <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                    Autoverificación · ¿Tu diagnóstico coincidió con la referencia?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={calibrando}
                      onClick={() => registrarCalibracion(true)}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-zr-success/45 bg-zr-success/12 text-sm font-bold text-zr-success disabled:opacity-50"
                    >
                      <IconoCheck size={16} />
                      Sí, coincidí
                    </button>
                    <button
                      type="button"
                      disabled={calibrando}
                      onClick={() => registrarCalibracion(false)}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-zr-warning/45 bg-zr-warning/12 text-sm font-bold text-zr-warning disabled:opacity-50"
                    >
                      <IconoAviso size={16} />
                      No coincidí
                    </button>
                  </div>
                </div>

                <div
                  className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
                    resultado.calibration_flag === 'sobreconfianza'
                      ? 'border-zr-error/45 bg-zr-error/12 font-semibold text-zr-error'
                      : 'border-zr-border bg-zr-bg text-zr-text'
                  }`}
                >
                  {resultado.calibration_flag === 'sobreconfianza' ? (
                    <IconoAviso size={18} className="mt-0.5 shrink-0" />
                  ) : (
                    <IconoCheck size={18} className="mt-0.5 shrink-0 text-zr-blue-mid" />
                  )}
                  <p>{resultado.calibration_message}</p>
                </div>
              </div>
            </Seccion>
          </>
        )}
      </div>
    </div>
  )
}
