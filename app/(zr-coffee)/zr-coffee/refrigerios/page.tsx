'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { Encabezado } from '@/components/ui/Editorial'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { IconoCheck } from '@/components/ui/Iconos'

interface FilaPrograma {
  cohort_id: string
  cohorte: string
  programa: string
  modulo: string
  turno: string
  persona_id: string
  persona_nombre: string
  es_profesor: boolean
  asistio: boolean
  entrego_refrigerio: boolean
  claimed_at: string | null
}

interface GrupoPrograma {
  cohortId: string
  cohorte: string
  programa: string
  modulo: string
  turno: string
  entregados: number
  total: number
  personas: FilaPrograma[]
}

interface FilaPersonal {
  profile_id: string
  full_name: string
  role: string
  entrego_refrigerio: boolean
  claimed_at: string | null
}

type SeccionTab = 'programas' | 'personal'
type FiltroPersonal = 'todos' | 'entregados' | 'faltan'

function horaCaracas(iso: string | null): string | null {
  if (!iso) return null
  return new Date(iso).toLocaleTimeString('es-VE', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export default function RefrigeriosZRCoffee() {
  const router = useRouter()
  const [tab, setTab] = useState<SeccionTab>('programas')
  const [filasProgramas, setFilasProgramas] = useState<FilaPrograma[]>([])
  const [filasPersonal, setFilasPersonal] = useState<FilaPersonal[]>([])
  const [filtroPrograma, setFiltroPrograma] = useState<string>('todos')
  const [filtroPersonal, setFiltroPersonal] = useState<FiltroPersonal>('todos')
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.replace('/login')
      return
    }

    const [resProg, resPers] = await Promise.all([
      supabase.rpc('detalle_refrigerios_programas_hoy' as never),
      supabase.rpc('detalle_refrigerios_personal_hoy' as never),
    ])

    if (resProg.error || resPers.error) {
      setError('No se pudo cargar la lista de refrigerios de hoy.')
    } else {
      setError(null)
      setFilasProgramas((resProg.data ?? []) as unknown as FilaPrograma[])
      setFilasPersonal((resPers.data ?? []) as unknown as FilaPersonal[])
    }
    setCargando(false)
  }, [router])

  useEffect(() => {
    const inicio = setTimeout(() => { void cargar() }, 0)
    const intervalo = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void cargar()
    }, 8000)
    return () => {
      clearTimeout(inicio)
      clearInterval(intervalo)
    }
  }, [cargar])

  const grupos = useMemo<GrupoPrograma[]>(() => {
    const mapa = new Map<string, GrupoPrograma>()
    for (const f of filasProgramas) {
      let g = mapa.get(f.cohort_id)
      if (!g) {
        g = {
          cohortId: f.cohort_id,
          cohorte: f.cohorte,
          programa: f.programa,
          modulo: f.modulo,
          turno: f.turno,
          entregados: 0,
          total: 0,
          personas: [],
        }
        mapa.set(f.cohort_id, g)
      }
      g.personas.push(f)
      g.total += 1
      if (f.entrego_refrigerio) g.entregados += 1
    }
    return Array.from(mapa.values())
  }, [filasProgramas])

  const programasUnicos = useMemo(
    () => Array.from(new Set(grupos.map((g) => g.programa))),
    [grupos],
  )

  const gruposFiltrados = useMemo(
    () => (filtroPrograma === 'todos' ? grupos : grupos.filter((g) => g.programa === filtroPrograma)),
    [grupos, filtroPrograma],
  )

  const totalEntregadosProgramas = useMemo(
    () => grupos.reduce((acc, g) => acc + g.entregados, 0),
    [grupos],
  )
  const totalPersonasProgramas = useMemo(
    () => grupos.reduce((acc, g) => acc + g.total, 0),
    [grupos],
  )

  const personalEntregados = useMemo(
    () => filasPersonal.filter((p) => p.entrego_refrigerio),
    [filasPersonal],
  )
  const personalFaltan = useMemo(
    () => filasPersonal.filter((p) => !p.entrego_refrigerio),
    [filasPersonal],
  )

  const personalVisible = useMemo(() => {
    if (filtroPersonal === 'entregados') return personalEntregados
    if (filtroPersonal === 'faltan') return personalFaltan
    return filasPersonal
  }, [filtroPersonal, filasPersonal, personalEntregados, personalFaltan])

  function toggleGrupo(cohortId: string) {
    setAbiertos((prev) => ({
      ...prev,
      [cohortId]: !(prev[cohortId] ?? true),
    }))
  }

  if (cargando) return <PantallaEsqueleto />

  return (
    <div className="space-y-6 px-5 pb-12 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <BotonVolver href="/zr-coffee" />

      <Encabezado
        sobretitulo="ZR Coffee · Control de hoy"
        titulo="Refrigerios"
        descripcion="Revisa las entregas de hoy separadas por programas con su módulo actual y por el personal de la academia."
      />

      {/* Selector principal de las 2 secciones */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-zr-border bg-zr-surface/70 p-1.5">
        <button
          type="button"
          onClick={() => setTab('programas')}
          className={`min-h-12 rounded-xl px-3 py-2 text-center text-xs font-bold transition-colors sm:text-sm ${
            tab === 'programas'
              ? 'bg-zr-blue text-white shadow-sm'
              : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          Refrigerios de programas
        </button>
        <button
          type="button"
          onClick={() => setTab('personal')}
          className={`min-h-12 rounded-xl px-3 py-2 text-center text-xs font-bold transition-colors sm:text-sm ${
            tab === 'personal'
              ? 'bg-zr-blue text-white shadow-sm'
              : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          Refrigerios de personal
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-zr-error/40 bg-zr-error/15 px-4 py-3 text-sm text-zr-error">
          {error}
        </div>
      )}

      {/* ==================== SECCIÓN 1: PROGRAMAS Y MÓDULOS ==================== */}
      {tab === 'programas' && (
        <section className="space-y-4">
          <div className="zr-card flex items-center justify-between gap-4 p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">
                Total programas hoy
              </p>
              <p className="mt-1 text-xs text-zr-text-muted">
                Profesor primero, seguido de todos los estudiantes
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="zr-metric text-3xl text-zr-text">{totalEntregadosProgramas}</span>
              <span className="text-sm text-zr-text-muted"> / {totalPersonasProgramas}</span>
            </div>
          </div>

          {programasUnicos.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFiltroPrograma('todos')}
                className={`min-h-11 rounded-full border px-3.5 text-xs font-bold ${
                  filtroPrograma === 'todos'
                    ? 'border-zr-blue bg-zr-blue text-white'
                    : 'border-zr-border bg-zr-surface text-zr-text-muted'
                }`}
              >
                Todos ({grupos.length})
              </button>
              {programasUnicos.map((prog) => (
                <button
                  key={prog}
                  type="button"
                  onClick={() => setFiltroPrograma(prog)}
                  className={`min-h-11 rounded-full border px-3.5 text-xs font-bold ${
                    filtroPrograma === prog
                      ? 'border-zr-blue bg-zr-blue text-white'
                      : 'border-zr-border bg-zr-surface text-zr-text-muted'
                  }`}
                >
                  {prog}
                </button>
              ))}
            </div>
          )}

          {gruposFiltrados.length === 0 ? (
            <EstadoVacio
              titulo="Hoy no hay programas con clase"
              explicacion="Cuando haya clases programadas hoy, aquí verás cada programa con su módulo actual, su profesor primero y todos sus estudiantes."
            />
          ) : (
            <div className="space-y-4">
              {gruposFiltrados.map((g) => {
                const abierto = abiertos[g.cohortId] ?? true
                return (
                  <div key={g.cohortId} className="zr-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleGrupo(g.cohortId)}
                      className="flex w-full items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zr-blue-mid">
                          {g.programa} · Turno {g.turno}
                        </p>
                        <p className="mt-0.5 truncate text-base font-bold text-zr-text">
                          {g.modulo}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zr-text-muted">
                          {g.cohorte}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right">
                          <span className="zr-metric text-2xl text-zr-text">{g.entregados}</span>
                          <span className="text-xs text-zr-text-muted"> / {g.total}</span>
                        </div>
                        <span className="text-xs text-zr-text-muted" aria-hidden="true">
                          {abierto ? '▲' : '▼'}
                        </span>
                      </div>
                    </button>

                    {abierto && (
                      <div className="divide-y divide-zr-border/70 border-t border-zr-border">
                        {g.personas.map((p) => {
                          const hora = horaCaracas(p.claimed_at)
                          return (
                            <div
                              key={`${g.cohortId}-${p.es_profesor ? 'prof' : 'est'}-${p.persona_id}`}
                              className={`flex items-center justify-between gap-3 px-4 py-3 ${
                                p.es_profesor ? 'bg-zr-blue/10' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  {p.es_profesor && (
                                    <span className="rounded-md bg-zr-blue px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                      Profesor
                                    </span>
                                  )}
                                  <p className="truncate text-sm font-semibold text-zr-text">
                                    {p.persona_nombre}
                                  </p>
                                </div>
                                {!p.es_profesor && !p.asistio && !p.entrego_refrigerio && (
                                  <p className="mt-0.5 text-[11px] text-zr-text-muted">
                                    Sin asistencia registrada hoy
                                  </p>
                                )}
                              </div>

                              <div className="shrink-0 text-right">
                                {p.entrego_refrigerio ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-zr-success/20 px-2.5 py-1 text-xs font-bold text-zr-success">
                                    <IconoCheck size={14} />
                                    {hora ?? 'Entregado'}
                                  </span>
                                ) : (
                                  <span className="inline-flex rounded-full border border-zr-border bg-zr-navy/50 px-2.5 py-1 text-xs font-semibold text-zr-text-muted">
                                    Falta
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== SECCIÓN 2: PERSONAL DE LA ACADEMIA ==================== */}
      {tab === 'personal' && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="zr-card p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zr-success">
                Escanearon hoy
              </p>
              <p className="zr-metric mt-1 text-3xl text-zr-text">{personalEntregados.length}</p>
            </div>
            <div className="zr-card p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zr-blue-mid">
                Faltan por escanear
              </p>
              <p className="zr-metric mt-1 text-3xl text-zr-text">{personalFaltan.length}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {([
              ['todos', `Todos (${filasPersonal.length})`],
              ['entregados', `Escanearon (${personalEntregados.length})`],
              ['faltan', `Faltan (${personalFaltan.length})`],
            ] as const).map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setFiltroPersonal(valor)}
                className={`min-h-11 rounded-full border px-3.5 text-xs font-bold ${
                  filtroPersonal === valor
                    ? 'border-zr-blue bg-zr-blue text-white'
                    : 'border-zr-border bg-zr-surface text-zr-text-muted'
                }`}
              >
                {texto}
              </button>
            ))}
          </div>

          {personalVisible.length === 0 ? (
            <EstadoVacio
              titulo="Sin registros en este filtro"
              explicacion="Prueba cambiar el filtro para ver el resto del personal de la academia."
            />
          ) : (
            <div className="zr-card divide-y divide-zr-border/70 overflow-hidden">
              {personalVisible.map((p) => {
                const hora = horaCaracas(p.claimed_at)
                return (
                  <div
                    key={p.profile_id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zr-text">{p.full_name}</p>
                      <p className="mt-0.5 text-[11px] text-zr-text-muted">
                        Personal de la academia
                      </p>
                    </div>
                    <div className="shrink-0">
                      {p.entrego_refrigerio ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zr-success/20 px-2.5 py-1 text-xs font-bold text-zr-success">
                          <IconoCheck size={14} />
                          {hora ?? 'Entregado'}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-zr-border bg-zr-navy/50 px-2.5 py-1 text-xs font-semibold text-zr-text-muted">
                          Falta por escanear
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
