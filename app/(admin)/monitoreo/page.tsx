'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Seccion } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { BotonAyudaFuncion } from '@/components/ui/BotonAyudaFuncion'
import { TarjetaHero } from '@/components/ui/TarjetaHero'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { IconoProgreso, IconoCerrar } from '@/components/ui/Iconos'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import type { UserRole } from '@/lib/types'

/**
 * Monitoreo de la app (super_admin y Dirección Académica, 18-nov-2026): mide las métricas del
 * documento maestro (§7) con los datos que ya existen. Todo se calcula en el
 * servidor (`fn_metricas_app`, migración 214); aquí solo se pinta el semáforo
 * contra la meta y la tendencia de las últimas 8 semanas.
 */

interface Metrica {
  clave: string
  grupo: string
  nombre: string
  valor: number | null
  unidad: string
  meta: number | null
  mejor: 'alto' | 'bajo'
  detalle: string
  serie?: number[]
}

type Semaforo = 'verde' | 'amarillo' | 'rojo' | 'gris'

function semaforo(m: Metrica): Semaforo {
  if (m.valor === null || m.meta === null) return 'gris'
  if (m.mejor === 'alto') {
    if (m.valor >= m.meta) return 'verde'
    return m.valor >= m.meta * 0.8 ? 'amarillo' : 'rojo'
  }
  if (m.valor <= m.meta) return 'verde'
  return m.valor <= m.meta * 1.25 + 1 ? 'amarillo' : 'rojo'
}

const COLOR: Record<Semaforo, { punto: string; texto: string; etiqueta: string }> = {
  verde:    { punto: 'bg-zr-success', texto: 'text-zr-success', etiqueta: 'En meta' },
  amarillo: { punto: 'bg-zr-warning',  texto: 'text-zr-warning',  etiqueta: 'Cerca' },
  rojo:     { punto: 'bg-zr-error',   texto: 'text-zr-error',   etiqueta: 'Atención' },
  gris:     { punto: 'bg-zr-text-muted/50', texto: 'text-zr-text-muted', etiqueta: '' },
}

const COMO_SE_MIDE: Record<string, string> = {
  activos7: 'Estudiantes de cohortes activas que iniciaron sesión en los últimos 7 días, entre el total de estudiantes de esas cohortes.',
  sin14: 'Estudiantes de cohortes activas que no han iniciado sesión en 14 días o nunca lo han hecho.',
  push: 'Personas activas que aceptaron recibir avisos en su teléfono (tienen al menos un dispositivo registrado). Si es 0, nadie ha activado las notificaciones.',
  leidas: 'Notificaciones de los últimos 30 días que la persona abrió, entre todas las enviadas.',
  material: 'Materiales que algún estudiante terminó de ver (progreso completado) en cada semana.',
  tareas: 'Entregas hechas antes de la fecha límite, entre todas las entregas de tareas que tienen fecha límite.',
  examenes: 'Exámenes entregados por los estudiantes en cada semana (todos los intentos).',
  dudas: 'Dudas nuevas que mandaron los estudiantes cada semana.',
  dudas_sin: 'Dudas abiertas hace más de 3 días y que ningún profesor ha respondido.',
  dudas_tiempo: 'Promedio de horas entre que se manda una duda y llega la primera respuesta.',
  i1: 'Aproximación: estudiantes que vieron material o entregaron una tarea en los últimos 7 días. La versión exacta (completar antes del sábado) llega con el ciclo semanal.',
  i2: 'Estudiantes sin actividad en los últimos 7 días. Es una señal para el profesor; nadie queda sin entrar a clase.',
  i3: 'De los exámenes calificados en su primer intento, cuántos alcanzaron la nota mínima del examen.',
  i4: 'Entre quienes aprobaron, en qué intento lo lograron en promedio. Cerca de 1 es lo ideal.',
  i5: 'Porcentaje de estudiantes que fallan cada ítem crítico. Se mide cuando exista la evaluación práctica digital.',
  i6: 'Promedio 1-4 de la defensa técnica oral. Se mide cuando exista la evaluación práctica digital.',
  i7: 'Qué tanto recuerdan en la semana 6 lo visto en la semana 2. Se mide cuando exista ese cuestionario.',
  i8a: 'Asistencias (presente o tarde) registradas con QR o manualmente en cada semana.',
  i8b: 'Estudiantes cuyo perfil ya no está activo, entre todos los estudiantes.',
  push_pend: 'Avisos creados en los últimos 2 días que todavía no se enviaron al teléfono. Si es alto, revisar la función de envío o que haya claves de notificaciones.',
  storage: 'Espacio total que ocupan los archivos subidos (material, tareas, fotos).',
}

function etiquetasSemanas(n: number) {
  const hoy = new Date()
  const lunes = new Date(hoy)
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7))
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(lunes)
    d.setDate(lunes.getDate() - (n - 1 - i) * 7)
    return d.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })
  })
}

function Detalle({ m, onCerrar }: { m: Metrica; onCerrar: () => void }) {
  const s = semaforo(m)
  const c = COLOR[s]
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [onCerrar])
  const semanas = m.serie ? etiquetasSemanas(m.serie.length) : []
  const max = m.serie ? Math.max(1, ...m.serie) : 1
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={m.nombre}
        onClick={(e) => e.stopPropagation()}
        className="zr-card max-h-[90dvh] w-full max-w-xl space-y-5 overflow-y-auto rounded-b-none p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-b-[var(--zr-radius)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">{m.grupo}</p>
            <h2 className="zr-display mt-1 text-xl text-zr-text [overflow-wrap:anywhere]">{m.nombre}</h2>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zr-surface text-zr-text-muted">
            <IconoCerrar size={18} />
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
          {m.valor === null ? (
            <span className="text-lg font-bold text-zr-text-muted">Sin datos todavía</span>
          ) : (
            <span className="zr-metric text-5xl text-zr-text">
              {Number(m.valor).toLocaleString('es-VE')}<span className="ml-1 text-2xl text-zr-text-muted">{m.unidad}</span>
            </span>
          )}
          {c.etiqueta && (
            <span className={`mb-1 inline-flex items-center gap-2 text-sm font-bold ${c.texto}`}>
              <span className={`h-3 w-3 rounded-full ${c.punto}`} />{c.etiqueta}
            </span>
          )}
        </div>

        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Meta</dt>
            <dd className="mt-0.5 text-zr-text">
              {m.meta === null ? 'Sin meta definida todavía' : `${m.mejor === 'alto' ? 'Igual o mayor a' : 'Igual o menor a'} ${m.meta}${m.unidad}`}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Cómo se mide</dt>
            <dd className="mt-0.5 leading-relaxed text-zr-text-muted">{COMO_SE_MIDE[m.clave] ?? m.detalle}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Dato</dt>
            <dd className="mt-0.5 text-zr-text-muted">{m.detalle}</dd>
          </div>
        </dl>

        {m.serie && (
          <div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Últimas {m.serie.length} semanas</p>
            <div className="flex h-32 items-end gap-2">
              {m.serie.map((v, i) => (
                <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] font-bold text-zr-text">{v}</span>
                  <div className="w-full rounded-t-md bg-zr-blue-mid" style={{ height: `${Math.max(4, (v / max) * 80)}%`, opacity: i === m.serie!.length - 1 ? 1 : 0.55 }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-2">
              {semanas.map((l, i) => (
                <span key={i} className="min-w-0 flex-1 truncate text-center text-[10px] text-zr-text-muted">{l}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Tendencia({ serie }: { serie: number[] }) {
  const max = Math.max(1, ...serie)
  const w = 120, h = 36
  const pts = serie.map((v, i) => `${(i / Math.max(1, serie.length - 1)) * w},${h - 3 - (v / max) * (h - 8)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-full" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="text-zr-blue-mid" />
    </svg>
  )
}

function Tarjeta({ m, onAbrir }: { m: Metrica; onAbrir: () => void }) {
  const s = semaforo(m)
  const c = COLOR[s]
  return (
    <button type="button" onClick={onAbrir} className="zr-card zr-card-interactive flex w-full flex-col gap-3 p-5 text-left">
      <div className="flex w-full items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-bold leading-snug text-zr-text [overflow-wrap:anywhere]">{m.nombre}</p>
        <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${c.punto}`} aria-label={c.etiqueta || 'Sin meta'} />
      </div>
      {m.valor === null ? (
        <p className="text-sm font-semibold text-zr-text-muted">Sin datos todavía</p>
      ) : (
        <p className="flex items-baseline gap-1">
          <span className="zr-metric text-3xl text-zr-text">{Number(m.valor).toLocaleString('es-VE')}</span>
          {m.unidad && <span className="text-sm font-semibold text-zr-text-muted">{m.unidad}</span>}
          {m.meta !== null && (
            <span className="ml-auto text-xs text-zr-text-muted">
              meta {m.mejor === 'alto' ? '≥' : '≤'} {m.meta}{m.unidad}
            </span>
          )}
        </p>
      )}
      {m.serie && m.serie.some((v) => v > 0) && <Tendencia serie={m.serie} />}
      <p className="text-xs leading-relaxed text-zr-text-muted">
        {c.etiqueta && <b className={c.texto}>{c.etiqueta} · </b>}
        {m.detalle}
      </p>
    </button>
  )
}

interface FlujoItem {
  etiqueta: string
  cantidad: number
  total: number
  pct: number
}

interface BugManual {
  id: string
  ruta: string
  mensaje: string
  version: string | null
  screenshot_path?: string | null
  screenshot_url?: string | null
  created_at: string
}

function EmbudoVisual({ titulo, pasos, color }: { titulo: string; pasos: FlujoItem[]; color: string }) {
  return (
    <div className="space-y-3 rounded-2xl border border-zr-border bg-zr-bg/60 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-zr-blue-mid">{titulo}</p>
      <div className="space-y-3">
        {pasos.map((f, idx) => {
          const prev = idx > 0 ? pasos[idx - 1] : null
          const caida = prev && prev.pct > 0 ? Math.max(0, prev.pct - f.pct) : 0
          const ancho = Math.max(f.pct, 8)
          return (
            <div key={f.etiqueta} className="space-y-1.5">
              {idx > 0 && caida > 0 && (
                <div className="flex items-center gap-1.5 pl-1 text-[11px] font-semibold text-zr-warning">
                  <span>↓ -{caida}% abandono en este paso</span>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-zr-text">{idx + 1}. {f.etiqueta}</span>
                <span className="cifra shrink-0 font-bold text-zr-text-muted">
                  {f.pct}% ({f.cantidad}/{f.total})
                </span>
              </div>
              <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-4 w-full overflow-hidden rounded-lg bg-zr-surface">
                <rect x="0" y="0" width={Math.min(ancho, 100)} height="10" rx="2" fill={color} />
              </svg>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function Monitoreo() {
  const router = useRouter()
  const [cargando, setCargando] = useState(true)
  const [autorizado, setAutorizado] = useState(false)
  const [tab, setTab] = useState<'flujos' | 'metricas' | 'bugs'>('flujos')
  const [metricas, setMetricas] = useState<Metrica[]>([])
  const [generado, setGenerado] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [abierta, setAbierta] = useState<string | null>(null)

  const [cohortes, setCohortes] = useState<{ id: string; name: string; program_id: string }[]>([])
  const [modulos, setModulos] = useState<{ id: string; name: string; program_id: string }[]>([])
  const [cohorteSel, setCohorteSel] = useState('')
  const [moduloSel, setModuloSel] = useState('')
  const [flujoEst, setFlujoEst] = useState<FlujoItem[]>([])
  const [flujoProf, setFlujoProf] = useState<FlujoItem[]>([])
  const [bugsManuales, setBugsManuales] = useState<BugManual[]>([])

  async function cargarFlujosYBugs(cId = cohorteSel, mId = moduloSel) {
    const supabase = createClient()
    let qEst = supabase.from('students').select('id', { count: 'exact' })
    if (cId) qEst = qEst.eq('cohort_id', cId)
    const { data: estRows, count: totalEst } = await qEst
    const estIds = (estRows ?? []).map((e) => e.id)

    let conMaterial = 0
    let conExamen = 0
    let conTarea = 0
    if (estIds.length > 0) {
      const [{ data: mp }, { data: ea }, { data: asub }] = await Promise.all([
        supabase.from('material_progress').select('student_id').in('student_id', estIds.slice(0, 500)),
        supabase.from('exam_attempts').select('student_id').in('student_id', estIds.slice(0, 500)),
        supabase.from('submissions').select('student_id').in('student_id', estIds.slice(0, 500)),
      ])
      conMaterial = new Set((mp ?? []).map((r) => r.student_id)).size
      conExamen = new Set((ea ?? []).map((r) => r.student_id)).size
      conTarea = new Set((asub ?? []).map((r) => r.student_id)).size
    }

    const baseEst = Math.max(totalEst ?? 0, 1)
    setFlujoEst([
      { etiqueta: 'Estudiantes inscritos', cantidad: totalEst ?? 0, total: totalEst ?? 0, pct: (totalEst ?? 0) > 0 ? 100 : 0 },
      { etiqueta: 'Vieron material', cantidad: conMaterial, total: totalEst ?? 0, pct: Math.round((conMaterial / baseEst) * 100) },
      { etiqueta: 'Entregaron tareas', cantidad: conTarea, total: totalEst ?? 0, pct: Math.round((conTarea / baseEst) * 100) },
      { etiqueta: 'Presentaron exámenes', cantidad: conExamen, total: totalEst ?? 0, pct: Math.round((conExamen / baseEst) * 100) },
    ])

    let qMat = supabase.from('content_items').select('id, approval_status')
    if (mId) qMat = qMat.eq('module_id', mId)
    const [{ data: mats }, { data: dudas }, { data: bugs }] = await Promise.all([
      qMat,
      supabase.from('doubts').select('id, status'),
      supabase.from('app_errors' as never).select('id, ruta, mensaje, version, screenshot_path, created_at').ilike('mensaje', '[REPORTE MANUAL%').order('created_at', { ascending: false }).limit(15),
    ])

    const totalMat = (mats ?? []).length
    const aprobados = (mats ?? []).filter((m) => m.approval_status === 'aprobado').length
    const totalDudas = (dudas ?? []).length
    const dudasResp = (dudas ?? []).filter((d) => d.status !== 'abierta').length
    setFlujoProf([
      { etiqueta: 'Materiales aprobados', cantidad: aprobados, total: totalMat, pct: totalMat > 0 ? Math.round((aprobados / totalMat) * 100) : 0 },
      { etiqueta: 'Dudas respondidas', cantidad: dudasResp, total: totalDudas, pct: totalDudas > 0 ? Math.round((dudasResp / totalDudas) * 100) : 0 },
    ])
    const bugsRaw = (bugs ?? []) as unknown as BugManual[]
    const bugsConUrl = await Promise.all(
      bugsRaw.map(async (b) => {
        if (!b.screenshot_path) return b
        const { data: signed } = await supabase.storage
          .from('capturas-bugs')
          .createSignedUrl(b.screenshot_path, 3600)
        return { ...b, screenshot_url: signed?.signedUrl ?? null }
      }),
    )
    setBugsManuales(bugsConUrl)
  }

  async function cargar() {
    const supabase = createClient()
    const [{ data, error: e }, { data: cohs }, { data: mods }] = await Promise.all([
      supabase.rpc('fn_metricas_app' as never),
      supabase.from('cohorts').select('id, name, program_id').eq('status', 'activa').order('name'),
      supabase.from('modules').select('id, name, program_id').order('order_index'),
    ])
    if (cohs) setCohortes(cohs)
    if (mods) setModulos(mods)
    await cargarFlujosYBugs()
    if (e || !data) { setError(true); return }
    const d = data as unknown as { generado: string; metricas: Metrica[] }
    setMetricas(d.metricas)
    setGenerado(d.generado)
    setError(false)
  }

  useEffect(() => {
    async function iniciar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.replace('/login'); return }
      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      const rolPerfil = perfil?.role as UserRole | undefined
      if (rolPerfil !== 'super_admin' && rolPerfil !== 'direccion_academica') { setCargando(false); return }
      setAutorizado(true)
      await cargar()
      setCargando(false)
    }
    iniciar()
  }, [router])

  if (cargando) return <PantallaEsqueleto />

  if (!autorizado) {
    return (
      <div className="space-y-5 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="flex flex-wrap items-center gap-3">
        <BotonVolver href="/panel" />
        <BotonAyudaFuncion
          titulo="Salud del sistema"
          pasos={[
            'Filtra por programa o módulo para ver los porcentajes de avance reales de estudiantes y profesores.',
            'Revisa los reportes manuales enviados por los usuarios desde el menú ☰.',
            'Toca cualquier métrica semanal para ver cómo se calcula y su tendencia.',
          ]}
        />
      </div>
        <p className="text-sm text-zr-text-muted">Solo el super admin puede entrar aquí.</p>
      </div>
    )
  }

  const grupos = [...new Set(metricas.map((m) => m.grupo))]
  const evaluables = metricas.filter((m) => semaforo(m) !== 'gris')
  const enMeta = evaluables.filter((m) => semaforo(m) === 'verde').length
  const atencion = evaluables.filter((m) => semaforo(m) === 'rojo').length

  return (
    <div className="space-y-8 px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="flex flex-wrap items-center gap-3">
        <BotonVolver href="/panel" />
        <BotonAyudaFuncion
          titulo="Salud del sistema"
          pasos={[
            'Filtra por programa o módulo para ver los porcentajes de avance reales de estudiantes y profesores.',
            'Revisa los reportes manuales enviados por los usuarios desde el menú ☰.',
            'Toca cualquier métrica semanal para ver cómo se calcula y su tendencia.',
          ]}
        />
      </div>

      <div className="animate-rise">
        <TarjetaHero
          sobretitulo="Salud del sistema"
          titulo="Monitoreo de la app"
          texto={`${enMeta} de ${evaluables.length} métricas en meta${atencion ? ` · ${atencion} necesitan atención` : ''}.`}
          icono={<IconoProgreso size={24} />}
        >
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-white/70">
              {generado ? `Calculado ${new Date(generado).toLocaleString('es-VE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
            </p>
            <button onClick={cargar} className="min-h-10 rounded-xl bg-white/15 px-4 text-sm font-bold text-white">Actualizar</button>
          </div>
        </TarjetaHero>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          { id: 'flujos', label: 'Flujos visuales' },
          { id: 'metricas', label: 'Métricas' },
          { id: 'bugs', label: `Reportes de bugs (${bugsManuales.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-10 rounded-full px-4 text-xs font-bold transition-colors ${
              tab === t.id
                ? 'bg-zr-blue text-white'
                : 'border border-zr-border bg-zr-surface text-zr-text-muted hover:text-zr-text'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'flujos' && (
        <section className="zr-card space-y-5 overflow-hidden p-5">
          <div>
            <p className="text-base font-bold text-zr-text">Embudo de flujo real</p>
            <p className="mt-0.5 text-xs text-zr-text-muted">
              Mide hasta dónde llegan estudiantes y profesores y en qué etapa se detienen.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <select
              value={cohorteSel}
              onChange={(e) => {
                const val = e.target.value
                setCohorteSel(val)
                void cargarFlujosYBugs(val, moduloSel)
              }}
              className="min-h-11 w-full min-w-0 max-w-full truncate rounded-xl border border-zr-border bg-zr-bg px-3 text-sm text-zr-text"
            >
              <option value="">Todos los programas (cohortes activas)</option>
              {cohortes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={moduloSel}
              onChange={(e) => {
                const val = e.target.value
                setModuloSel(val)
                void cargarFlujosYBugs(cohorteSel, val)
              }}
              className="min-h-11 w-full min-w-0 max-w-full truncate rounded-xl border border-zr-border bg-zr-bg px-3 text-sm text-zr-text"
            >
              <option value="">Todos los módulos / períodos</option>
              {modulos.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <EmbudoVisual titulo="Flujo Estudiante" pasos={flujoEst} color="#3869B1" />
            <EmbudoVisual titulo="Flujo Docente" pasos={flujoProf} color="#16A34A" />
          </div>
        </section>
      )}

      {tab === 'bugs' && (
        <section className="zr-card space-y-3 p-5">
          <p className="text-base font-bold text-zr-text">Reportes de problemas enviados por usuarios</p>
          {bugsManuales.length === 0 ? (
            <EstadoVacio titulo="Sin reportes pendientes" explicacion="Cuando alguien reporte un problema desde el menú ☰, aparecerá aquí con su ruta y versión." />
          ) : (
            <div className="space-y-2">
              {bugsManuales.map((b) => (
                <div key={b.id} className="rounded-xl border border-zr-border bg-zr-bg p-3.5 text-xs">
                  <div className="flex flex-wrap justify-between gap-2 text-zr-text-muted">
                    <span className="font-semibold text-zr-blue-mid">{b.ruta}</span>
                    <span>{new Date(b.created_at).toLocaleDateString('es-VE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-zr-text">{b.mensaje}</p>
                  {b.screenshot_url && (
                    <a
                      href={b.screenshot_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-zr-border bg-zr-surface/60 px-2.5 py-1.5 text-xs font-semibold text-zr-blue-light hover:border-zr-blue"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.screenshot_url} alt="Captura del reporte" className="h-8 w-8 rounded object-cover" />
                      Ver captura completa
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'metricas' && (error || metricas.length === 0 ? (
        <EstadoVacio titulo="No se pudieron calcular las métricas" explicacion="Intenta actualizar de nuevo en unos segundos." />
      ) : (
        grupos.map((g, i) => (
          <Seccion key={g} numero={i + 1} titulo={g} delay={60 + i * 50}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {metricas.filter((m) => m.grupo === g).map((m) => <Tarjeta key={m.clave} m={m} onAbrir={() => setAbierta(m.clave)} />)}
            </div>
          </Seccion>
        ))
      ))}
      {abierta && metricas.find((m) => m.clave === abierta) && (
        <Detalle m={metricas.find((m) => m.clave === abierta)!} onCerrar={() => setAbierta(null)} />
      )}
    </div>
  )
}
