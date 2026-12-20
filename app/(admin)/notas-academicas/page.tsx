'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { IconoNotas, IconoLapiz } from '@/components/ui/Iconos'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'

// Notas de CUALQUIER cohorte, para Dirección Académica y super_admin — el
// profesor solo ve la suya propia en /notas/[cohortId]. Se agrupa por
// programa (no por el código interno de la cohorte) porque es lo que tiene
// sentido para quien supervisa varios grupos a la vez.

interface Fila {
  id: string
  nombre: string
  moduloNombre: string | null
  programaNombre: string | null
  profesorNombre: string | null
  estudiantes: number
}

export default function NotasAcademicas() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [cohortes, setCohortes] = useState<Fila[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!vigente) return

      if (!esDireccionAcademica(perfil?.role as UserRole | undefined)) {
        setAutorizado(false)
        return
      }
      setAutorizado(true)

      const { data } = await supabase
        .from('cohorts')
        .select('id, name, modules(name, programs(name)), teachers(profiles(full_name)), students(count)')
        .eq('status', 'activa')

      if (!vigente) return

      type FilaCruda = {
        id: string
        name: string
        modules: { name: string; programs: { name: string } | null } | null
        teachers: { profiles: { full_name: string } | null } | null
        students: { count: number }[]
      }

      setCohortes(
        ordenarCohortesPorPrioridad((data ?? []) as unknown as FilaCruda[]).map((c) => ({
          id: c.id,
          nombre: c.name,
          moduloNombre: c.modules?.name ?? null,
          programaNombre: c.modules?.programs?.name ?? null,
          profesorNombre: c.teachers?.profiles?.full_name ?? null,
          estudiantes: c.students?.[0]?.count ?? 0,
        })),
      )
      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [router])

  if (autorizado === false) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zr-bg px-5 text-center">
        <p className="text-sm text-zr-text-muted">Esta pantalla es solo para Dirección Académica.</p>
      </div>
    )
  }

  if (cargando || autorizado === null) {
    return (
      <PantallaEsqueleto />
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-10">
      <BotonVolver href="/panel" />

      <Encabezado sobretitulo="Dirección Académica" titulo="Notas" descripcion="Calificaciones por programa" />

      <Regla delay={60} />

      <button
        onClick={() => router.push('/notas-academicas/registrar-evaluacion')}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-zr-blue px-5 py-3.5 text-left text-white shadow-lg shadow-zr-blue/25 transition-all hover:bg-zr-blue-deep"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <IconoLapiz size={20} />
          </span>
          <div>
            <p className="text-sm font-bold">Crear o editar evaluaciones</p>
            <p className="text-xs text-white/80">Define exámenes, prácticas y porcentajes (100%)</p>
          </div>
        </div>
        <span className="shrink-0 text-sm font-bold">Abrir ›</span>
      </button>

      <p className="text-xs font-bold uppercase tracking-wide text-zr-text-muted">
        Planillas por grupo (estilo Excel)
      </p>

      {cohortes.length === 0 ? (
        <EstadoVacio titulo="Sin programas" explicacion="Todavía no hay ningún programa creado." />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {cohortes.map((c) => (
            <button
              key={c.id}
              onClick={() => router.push(`/notas-academicas/${c.id}`)}
              className="zr-card group flex w-full flex-col justify-between gap-3 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-zr-blue/60 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="flex min-w-0 items-start gap-3 sm:items-center">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/15 text-zr-blue-light">
                  <IconoNotas size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words text-sm font-semibold text-zr-text group-hover:text-zr-blue-light sm:text-base">
                    {c.programaNombre ?? c.nombre}
                  </p>
                  <p className="mt-0.5 line-clamp-2 break-words text-xs text-zr-text-muted sm:text-sm">
                    {c.moduloNombre ? `${c.moduloNombre} · ` : ''}{c.nombre}
                  </p>
                  <p className="mt-0.5 text-xs text-zr-text-muted">
                    {c.profesorNombre ?? 'Sin profesor asignado'} · {c.estudiantes} estudiante{c.estudiantes === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <span className="self-end shrink-0 rounded-full border border-zr-blue/35 bg-zr-blue/10 px-3 py-1.5 text-xs font-bold text-zr-blue-light group-hover:bg-zr-blue group-hover:text-white sm:self-center">
                Abrir planilla ›
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
