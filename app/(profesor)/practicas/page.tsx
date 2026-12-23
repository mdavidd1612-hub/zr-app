'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ContextoDocente, type ContextoSel } from '@/components/ui/ContextoDocente'
import { Encabezado, Regla } from '@/components/ui/Editorial'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { VistaCasosIABiblioteca } from '@/components/material/VistaCasosIABiblioteca'
import {
  EvaluacionRapidaTaller,
  type EstudianteRapido,
  type EvaluacionResumen,
  type RubricaRapida,
} from '@/components/practicas/EvaluacionRapidaTaller'

/**
 * Prácticas y evaluación rápida de taller (v2.15):
 * - Eliminada la pestaña "Reales hoy" (pedida explícitamente por el coordinador).
 * - Pestaña 1: "Casos IA" — reutiliza el Banco de Casos IA de Biblioteca
 *   acotado al módulo activo (generar lotes, revisar, aprobar y programar por día).
 * - Pestaña 2: "Evaluar en taller" — checklist corto pre-armado + evaluación
 *   en 10 seg (individual o por equipo de 2–6 estudiantes, sin texto obligatorio).
 */

function PracticasInterno({ ctx }: { ctx: ContextoSel }) {
  const [pestana, setPestana] = useState<'casos' | 'evaluacion'>('casos')
  const [rubricas, setRubricas] = useState<RubricaRapida[]>([])
  const [estudiantes, setEstudiantes] = useState<EstudianteRapido[]>([])
  const [evaluaciones, setEvaluaciones] = useState<EvaluacionResumen[]>([])
  const [cargando, setCargando] = useState(true)

  const cargarEvaluaciones = useCallback(async () => {
    const supabase = createClient()
    const filtroCohorte = `cohort_id.is.null,cohort_id.eq.${ctx.cohortId}`

    const [resRubricas, resEst, resEvals] = await Promise.all([
      supabase
        .from('practice_rubrics' as never)
        .select('id, title, competency_label, criteria')
        .eq('module_id', ctx.moduleId)
        .or(filtroCohorte)
        .order('created_at', { ascending: false }),
      supabase
        .from('students')
        .select('id, profiles!students_id_fkey(full_name, status)')
        .eq('cohort_id', ctx.cohortId),
      supabase
        .from('practice_evaluations' as never)
        .select(
          'id, rubric_id, student_id, practice_date, attempt_number, defense_level, final_score, critical_failed, critical_items_failed, domain_status',
        )
        .eq('cohort_id', ctx.cohortId)
        .eq('module_id', ctx.moduleId)
        .order('created_at', { ascending: false })
        .limit(40),
    ])

    const listaRub = ((resRubricas.data ?? []) as unknown as RubricaRapida[]).map((r) => ({
      ...r,
      criteria: Array.isArray(r.criteria) ? r.criteria : [],
    }))
    setRubricas(listaRub)

    const filasEst = (resEst.data ?? []) as unknown as {
      id: string
      profiles: { full_name: string; status: string } | null
    }[]
    const listaEst = filasEst
      .filter((e) => e.profiles && e.profiles.status === 'activo')
      .map((e) => ({ id: e.id, full_name: e.profiles!.full_name }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'))
    setEstudiantes(listaEst)

    const nombreEst = new Map(listaEst.map((e) => [e.id, e.full_name]))
    const tituloRub = new Map(listaRub.map((r) => [r.id, r.title]))
    const filasEv = (resEvals.data ?? []) as unknown as (Omit<
      EvaluacionResumen,
      'student_name' | 'rubric_title'
    > & { rubric_id: string })[]

    setEvaluaciones(
      filasEv.map((ev) => ({
        ...ev,
        student_name: nombreEst.get(ev.student_id) ?? 'Estudiante',
        rubric_title: tituloRub.get(ev.rubric_id) ?? 'Checklist rápido',
        critical_items_failed: Array.isArray(ev.critical_items_failed)
          ? ev.critical_items_failed.map(String)
          : [],
      })),
    )
    setCargando(false)
  }, [ctx.cohortId, ctx.moduleId])

  useEffect(() => {
    void cargarEvaluaciones()
  }, [cargarEvaluaciones])

  if (cargando) return <PantallaEsqueleto />

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8">
      <Encabezado
        sobretitulo={`${ctx.cohorteNombre}${ctx.sede ? ` · ${ctx.sede}` : ''} · Módulo ${ctx.moduloOrden}`}
        titulo="Casos IA y taller rápido"
        descripcion="Genera y programa retos diarios con IA sin afectar notas, y evalúa en taller en 10 segundos (individual o por equipo)."
      />

      <ToggleSwitch
        opciones={[
          { id: 'casos', label: 'Casos IA (Reto diario)' },
          { id: 'evaluacion', label: `Evaluar en taller (${evaluaciones.length})` },
        ]}
        valor={pestana}
        onChange={setPestana}
      />

      <Regla delay={40} />

      {pestana === 'casos' ? (
        <VistaCasosIABiblioteca
          moduleIdFijo={ctx.moduleId}
          cohortIdFijo={ctx.cohortId}
        />
      ) : (
        <EvaluacionRapidaTaller
          cohortId={ctx.cohortId}
          moduleId={ctx.moduleId}
          moduleName={ctx.moduloNombre}
          rubricas={rubricas}
          estudiantes={estudiantes}
          evaluaciones={evaluaciones}
          onActualizado={cargarEvaluaciones}
        />
      )}
    </div>
  )
}

export default function PracticasPage() {
  return (
    <Suspense fallback={<PantallaEsqueleto />}>
      <ContextoDocente sobretitulo="Taller y Retos" titulo="Casos IA y evaluación">
        {(ctx) => <PracticasInterno ctx={ctx} />}
      </ContextoDocente>
    </Suspense>
  )
}
