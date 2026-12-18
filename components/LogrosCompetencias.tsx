'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Logro {
  id: string
  titulo: string
  modulo: string
  semana: number | null
}

/**
 * Cuadrícula de competencias/logros del estudiante (responsive: 2 cols en móvil,
 * 3-4 cols en computadora para que no se vea gigante en pantallas anchas).
 */
export function LogrosCompetencias({ studentId }: { studentId: string }) {
  const [logros, setLogros] = useState<Logro[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let vivo = true
    async function cargar() {
      const supabase = createClient()
      const { data: est } = await supabase
        .from('students')
        .select('cohort_id')
        .eq('id', studentId)
        .maybeSingle()
      const cohortId = est?.cohort_id
      if (!cohortId) { if (vivo) setCargando(false); return }

      const { data: coh } = await supabase
        .from('cohorts')
        .select('program_id')
        .eq('id', cohortId)
        .maybeSingle()
      if (!coh?.program_id) { if (vivo) setCargando(false); return }

      const [{ data: mods }, { data: notas }] = await Promise.all([
        supabase.from('modules').select('id, name').eq('program_id', coh.program_id).order('order_index'),
        supabase.from('student_module_grades' as never).select('module_id, status').eq('student_id', studentId),
      ])

      const reprobados = new Set(
        ((notas ?? []) as unknown as { module_id: string; status: string }[])
          .filter((n) => n.status === 'reprobado')
          .map((n) => n.module_id),
      )
      const modIds = (mods ?? []).filter((m) => !reprobados.has(m.id)).map((m) => m.id)
      if (modIds.length === 0) { if (vivo) setCargando(false); return }

      const { data: comps } = await supabase
        .from('module_competencies' as never)
        .select('id, module_id, titulo, semana')
        .in('module_id', modIds)
        .order('orden')

      const mapaMod = new Map((mods ?? []).map((m) => [m.id, m.name]))
      if (vivo) {
        setLogros(
          ((comps ?? []) as unknown as { id: string; module_id: string; titulo: string; semana: number | null }[]).map((c) => ({
            id: c.id,
            titulo: c.titulo,
            modulo: mapaMod.get(c.module_id) ?? 'Módulo',
            semana: c.semana,
          })),
        )
        setCargando(false)
      }
    }
    void cargar()
    return () => { vivo = false }
  }, [studentId])

  if (cargando || logros.length === 0) return null

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-zr-text-muted">
          Competencias y logros ({logros.length})
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
        {logros.map((l) => (
          <div
            key={l.id}
            className="zr-card flex flex-col justify-between gap-2 p-3 transition-colors hover:border-zr-blue/60"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zr-blue/15 text-base" aria-hidden="true">
              🏅
            </div>
            <div className="min-w-0">
              <p className="line-clamp-2 break-words text-xs font-bold leading-snug text-zr-text">{l.titulo}</p>
              <p className="mt-1 truncate text-[10px] text-zr-text-muted">
                {l.modulo}{l.semana ? ` · Sem. ${l.semana}` : ''}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
