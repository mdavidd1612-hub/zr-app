'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Etiqueta, Seccion } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoCheck, IconoAviso } from '@/components/ui/Iconos'
import { mensajeError } from '@/lib/errores'
import { IlustracionCasoSVG } from '@/components/casos/IlustracionCasoSVG'
import { calcularRangoTecnico, INSIGNIAS_OFICIO } from '@/lib/casos-storytelling'

interface Opcion {
  key: string
  text: string
}

interface CasoDetalle {
  id: string
  title: string
  vehicle_context: string | null
  scenario: string
  symptoms: string[]
  difficulty?: string
  xp_reward?: number
  mc_options?: Opcion[]
  measure_options?: Opcion[]
}

interface RespuestaGamificada {
  mc_correct: boolean
  mc_correct_key: string | null
  measure_correct: boolean
  measure_correct_key: string | null
  xp_earned: number
  total_xp: number
  current_streak: number
  badges: string[]
  correct_diagnosis: string
  solution_explanation: string
  reference_measurements: string
  reference_reasoning: string
}

const NOMBRE_BADGE: Record<string, string> = {
  primer_caso: 'Primer Reto',
  racha_3: 'Racha 3 días',
  racha_7: 'Racha 7 días',
  experto_5: '5 Casos Resueltos',
  experto_15: '15 Casos Resueltos',
  diagnostico_certero: 'Diagnóstico Certero',
}

export default function RetoCasoPage() {
  const params = useParams()
  const router = useRouter()
  const caseId = params.caseId as string

  const [caso, setCaso] = useState<CasoDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [mcChoice, setMcChoice] = useState('')
  const [measureChoice, setMeasureChoice] = useState('')
  const [razonCorta, setRazonCorta] = useState('')
  const [confianza, setConfianza] = useState<'baja' | 'media' | 'alta'>('media')
  const [enviando, setEnviando] = useState(false)
  const [res, setRes] = useState<RespuestaGamificada | null>(null)

  useEffect(() => {
    let cancelado = false
    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        if (!cancelado) router.replace('/login')
        return
      }

      const { data, error: err } = await supabase
        .from('v_practice_cases_student' as never)
        .select('id, title, vehicle_context, scenario, symptoms, difficulty, xp_reward, mc_options, measure_options')
        .eq('id', caseId)
        .maybeSingle()

      if (cancelado) return

      if (err || !data) {
        // Fallback para profesor/dirección probando un borrador
        const { data: staffData, error: errStaff } = await supabase
          .from('practice_cases' as never)
          .select('id, title, vehicle_context, scenario, symptoms, difficulty, xp_reward, mc_options, measure_options')
          .eq('id', caseId)
          .maybeSingle()
        if (cancelado) return
        if (errStaff || !staffData) {
          setError('No se encontró el caso o todavía no está disponible.')
          setCargando(false)
          return
        }
        const f = staffData as unknown as CasoDetalle
        setCaso({
          ...f,
          symptoms: Array.isArray(f.symptoms) ? f.symptoms.map(String) : [],
          mc_options: Array.isArray(f.mc_options) ? f.mc_options : [],
          measure_options: Array.isArray(f.measure_options) ? f.measure_options : [],
        })
        setCargando(false)
        return
      }

      const f = data as unknown as CasoDetalle
      setCaso({
        ...f,
        symptoms: Array.isArray(f.symptoms) ? f.symptoms.map(String) : [],
        mc_options: Array.isArray(f.mc_options) ? f.mc_options : [],
        measure_options: Array.isArray(f.measure_options) ? f.measure_options : [],
      })
      setCargando(false)
    }

    void cargar()
    return () => {
      cancelado = true
    }
  }, [caseId, router])

  async function enviarReto(e: React.FormEvent) {
    e.preventDefault()
    if (!caso) return
    setEnviando(true)
    setError(null)
    const { data, error: errRpc } = await createClient().rpc('fn_responder_caso_diario' as never, {
      p_case_id: caseId,
      p_mc_choice: mcChoice || 'A',
      p_measure_choice: measureChoice || null,
      p_short_reason: razonCorta.trim(),
      p_confidence: confianza,
    } as never)
    setEnviando(false)
    if (errRpc) {
      setError(mensajeError(errRpc.message))
      return
    }
    setRes(data as unknown as RespuestaGamificada)
  }

  if (cargando) return <PantallaEsqueleto />

  if (!caso) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-24 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="mx-auto max-w-2xl space-y-6">
          <BotonVolver href="/practicas" />
          <p className="zr-card p-6 text-center text-sm font-bold text-zr-text">{error ?? 'Caso no disponible'}</p>
        </div>
      </div>
    )
  }

  const tieneMC = Boolean(caso.mc_options && caso.mc_options.length > 0)
  const tieneMeas = Boolean(caso.measure_options && caso.measure_options.length > 0)
  const listo = (!tieneMC || Boolean(mcChoice)) && (!tieneMeas || Boolean(measureChoice))

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="mx-auto max-w-2xl space-y-6">
        <BotonVolver href="/practicas" />

        <IlustracionCasoSVG tituloCaso={caso.title} codigoOT="VISTA PREVIA OT" />

        <Encabezado
          sobretitulo={`Orden de trabajo · +${caso.xp_reward ?? 25} XP`}
          titulo={caso.title}
          descripcion={caso.vehicle_context ?? undefined}
        />

        {/* Escenario */}
        <div className="zr-card space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Etiqueta tono="info">Sin nota · Solo XP</Etiqueta>
            {caso.difficulty && (
              <span className="rounded-full bg-zr-surface px-2.5 py-0.5 text-[11px] font-bold capitalize text-zr-text-muted">
                Dificultad {caso.difficulty}
              </span>
            )}
          </div>
          <p className="text-sm leading-relaxed text-zr-text">{caso.scenario}</p>
          {caso.symptoms.length > 0 && (
            <ul className="space-y-1 border-t border-zr-border/60 pt-3 text-xs text-zr-text-muted">
              {caso.symptoms.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zr-blue-mid" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-zr-error/40 bg-zr-error/12 px-4 py-3 text-xs font-semibold text-zr-error">
            {error}
          </p>
        )}

        {!res ? (
          <form onSubmit={enviarReto} className="space-y-5">
            {tieneMC && (
              <Seccion numero={1} titulo="¿Cuál es la causa más probable?">
                <div className="space-y-2">
                  {caso.mc_options!.map((op) => {
                    const activo = mcChoice === op.key
                    return (
                      <button
                        key={op.key}
                        type="button"
                        onClick={() => setMcChoice(op.key)}
                        className={`flex min-h-12 w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${
                          activo
                            ? 'border-zr-blue bg-zr-blue/20 font-bold text-white'
                            : 'border-zr-border bg-zr-surface text-zr-text hover:border-zr-blue/40'
                        }`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${activo ? 'bg-zr-blue text-white' : 'bg-zr-bg text-zr-text-muted'}`}>
                          {op.key}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">{op.text}</span>
                      </button>
                    )
                  })}
                </div>
              </Seccion>
            )}

            {tieneMeas && (
              <Seccion numero={2} titulo="¿Qué medirías o revisarías primero?">
                <div className="space-y-2">
                  {caso.measure_options!.map((op) => {
                    const activo = measureChoice === op.key
                    return (
                      <button
                        key={op.key}
                        type="button"
                        onClick={() => setMeasureChoice(op.key)}
                        className={`flex min-h-12 w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${
                          activo
                            ? 'border-zr-blue bg-zr-blue/20 font-bold text-white'
                            : 'border-zr-border bg-zr-surface text-zr-text hover:border-zr-blue/40'
                        }`}
                      >
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${activo ? 'bg-zr-blue text-white' : 'bg-zr-bg text-zr-text-muted'}`}>
                          {op.key}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">{op.text}</span>
                      </button>
                    )
                  })}
                </div>
              </Seccion>
            )}

            <div className="zr-card space-y-3 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">
                ¿Qué tan seguro estás?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['baja', 'media', 'alta'] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setConfianza(n)}
                    className={`min-h-10 rounded-xl border text-xs font-bold capitalize ${
                      confianza === n ? 'border-zr-blue bg-zr-blue text-white' : 'border-zr-border bg-zr-bg text-zr-text-muted'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <input
                value={razonCorta}
                onChange={(e) => setRazonCorta(e.target.value)}
                placeholder="Explica brevemente por qué (opcional)"
                className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-xs text-zr-text placeholder:text-zr-text-muted"
              />
            </div>

            <button
              type="submit"
              disabled={!listo || enviando}
              className="min-h-13 w-full rounded-xl bg-zr-blue text-sm font-bold text-white shadow-lg shadow-zr-blue/25 disabled:opacity-40"
            >
              {enviando ? 'Verificando…' : 'Comprobar diagnóstico y ganar XP'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Tarjeta de recompensa gamificada */}
            <div className="rounded-2xl border border-zr-blue/50 bg-gradient-to-br from-zr-blue-deep to-zr-blue p-5 text-white shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                  {res.mc_correct ? 'Diagnóstico acertado' : 'Buen intento · Así se resolvía'}
                </p>
                {res.xp_earned > 0 && (
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-black">
                    +{res.xp_earned} XP
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-xs">
                <span><strong>Rango:</strong> {calcularRangoTecnico(res.total_xp).titulo}</span>
                <span><strong>Total XP:</strong> {res.total_xp}</span>
                <span><strong>Racha:</strong> {res.current_streak} {res.current_streak === 1 ? 'día' : 'días'}</span>
              </div>
              {res.badges && res.badges.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {res.badges.map((b) => (
                    <span key={b} className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                      {INSIGNIAS_OFICIO[b]?.titulo ?? NOMBRE_BADGE[b] ?? b}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Solución detallada */}
            <div className="zr-card space-y-3 p-5 text-sm">
              <div className="flex items-center gap-2">
                {res.mc_correct ? (
                  <IconoCheck size={18} className="text-emerald-400" />
                ) : (
                  <IconoAviso size={18} className="text-amber-400" />
                )}
                <p className="font-bold text-zr-text">
                  Causa raíz: {res.correct_diagnosis || `Opción ${res.mc_correct_key}`}
                </p>
              </div>
              {res.solution_explanation && (
                <p className="text-xs leading-relaxed text-zr-text-muted">
                  <strong className="text-zr-text">Cómo se resolvió en taller:</strong> {res.solution_explanation}
                </p>
              )}
              {res.reference_measurements && (
                <p className="text-xs leading-relaxed text-zr-text-muted">
                  <strong className="text-zr-text">Medición correcta primero:</strong> {res.reference_measurements}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
