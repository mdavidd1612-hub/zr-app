'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { useEsqueletoVisible } from '@/lib/useEsqueletoVisible'
import { Encabezado, Seccion, Regla, Dato } from '@/components/ui/Editorial'
import { IconoDuda, IconoNotas, IconoBirrete, IconoExamen } from '@/components/ui/Iconos'
import { BotonAyudaFuncion } from '@/components/ui/BotonAyudaFuncion'
import { saludoCercano } from '@/lib/saludo'
import { esAdmin } from '@/lib/auth-helpers'
import { leerCohorteVistaRecorridoCookie } from '@/lib/vista-recorrido'
import type { UserRole } from '@/lib/types'

/**
 * Fase 0 (docs/16_FASE0_PLAN_PROFESOR.md, Sprint B): "Tu clase de hoy" con
 * módulo, taller, horario e inscritos (como el HTML de referencia), más
 * "Asistencia en vivo" — llegaron/faltan. El profesor ya NO maneja ningún
 * código QR: eso lo muestra administración. Se quita "Pendiente" (dependía
 * de exámenes, fuera de esta fase).
 */

interface Sesion {
  fecha: string
  modulo: string
  taller: string | null
  horario: string
  esHoy: boolean
  cohortId: string
}

interface Resumen {
  presentes: number
  inscritos: number
}

// Lo que espera al profesor (19-nov-2026, revisión masiva): antes "Hoy" no le
// decía nada de lo que tenía por hacer. RLS ya limita todo a sus módulos.
interface Pendiente { clave: string; cantidad: number; titulo: string; detalle: string; href: string }

export default function Hoy() {
  const router = useRouter()
  const [cargando, setCargando] = useState(true)
  const [sesion, setSesion] = useState<Sesion | null>(null)
  const [resumen, setResumen] = useState<Resumen>({ presentes: 0, inscritos: 0 })
  const [nombre, setNombre] = useState('')
  const [pendientes, setPendientes] = useState<Pendiente[]>([])

  useEffect(() => {
    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: perfil } = await supabase
        .from('profiles').select('full_name, role').eq('id', user.id).single()
      if (perfil) setNombre(perfil.full_name)

      const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })

      // Vista de recorrido (dirección académica y super_admin): no son
      // profesores de ningún módulo real, así que RLS no les entrega ninguna
      // sesión y antes se quedaban siempre en "No tienes clases programadas"
      // sin poder elegir nada (pedido explícito del coordinador, oct. 2026).
      // Se usa la cohorte elegida en el panel antes de entrar (ver
      // lib/vista-recorrido.ts) para mostrar la próxima sesión de ESE
      // programa en concreto, no una sesión de cualquier otro.
      const cohorteElegida = esAdmin(perfil?.role as UserRole | undefined)
        ? leerCohorteVistaRecorridoCookie()
        : null

      const consultaSesiones = supabase
        .from('class_sessions')
        .select('id, session_date, cohort_id, cohorts(name, location), modules(name)')
        .gte('session_date', hoy)
        .order('session_date', { ascending: true })
        .limit(1)

      const { data: sesiones } = cohorteElegida
        ? await consultaSesiones.eq('cohort_id', cohorteElegida)
        // Sin filtrar por profesor: la base ya entrega solo las sesiones de
        // los módulos que este profesor tiene asignados (migración 150).
        : await consultaSesiones

      const s = sesiones?.[0] as unknown as {
        id: string; session_date: string; cohort_id: string
        cohorts: { name: string; location: string | null } | null
        modules: { name: string } | null
      } | undefined

      if (s) {
        // El horario vive dentro del nombre de la cohorte, ej.
        // "Cohorte 2026-A · Sábado 8am" — se toma lo que va después del "·".
        const partes = (s.cohorts?.name ?? '').split('·')
        const horario = partes.length > 1 ? partes[partes.length - 1].trim() : ''

        setSesion({
          fecha: s.session_date,
          modulo: s.modules?.name ?? 'Módulo',
          taller: s.cohorts?.location ?? null,
          horario,
          esHoy: s.session_date === hoy,
          cohortId: s.cohort_id,
        })

        const [{ count: presentes }, { count: inscritos }] = await Promise.all([
          supabase.from('attendance_events').select('id', { count: 'exact', head: true }).eq('session_id', s.id),
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('cohort_id', s.cohort_id),
        ])

        setResumen({ presentes: presentes ?? 0, inscritos: inscritos ?? 0 })
      }

      // Exámenes de sus módulos (la RLS los acota), no solo los que creó él.
      const [{ data: intentos }, { data: entregas }, { count: dudas }, { count: apelaciones }] = await Promise.all([
        supabase.from('exam_attempts').select('exam_id, exams!inner(id)').eq('status', 'entregado').order('submitted_at', { ascending: false }).limit(200),
        supabase.from('submissions').select('assignment_id').is('grade', null).order('submitted_at', { ascending: false }).limit(200),
        supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('status', 'abierta'),
        // "Apelar nota" del estudiante (§8.28): antes no tenía ningún acceso.
        supabase.from('exam_rehabilitation_requests' as never).select('id', { count: 'exact', head: true }).eq('status', 'pendiente'),
      ])
      const lista: Pendiente[] = []
      const nIntentos = intentos?.length ?? 0
      if (nIntentos > 0) {
        lista.push({
          clave: 'examenes', cantidad: nIntentos,
          titulo: nIntentos === 1 ? 'Examen por corregir' : 'Exámenes por corregir',
          detalle: 'Tienen respuestas de redacción esperando tu nota.',
          href: `/calificar/${intentos![0].exam_id}`,
        })
      }
      const nEntregas = entregas?.length ?? 0
      if (nEntregas > 0) {
        lista.push({
          clave: 'tareas', cantidad: nEntregas,
          titulo: nEntregas === 1 ? 'Tarea sin calificar' : 'Tareas sin calificar',
          detalle: 'Entregas de tus estudiantes que todavía no tienen nota.',
          href: `/unidades-docente/tarea/${entregas![0].assignment_id}`,
        })
      }
      if ((dudas ?? 0) > 0) {
        lista.push({
          clave: 'dudas', cantidad: dudas ?? 0,
          titulo: dudas === 1 ? 'Duda abierta' : 'Dudas abiertas',
          detalle: 'Preguntas de tus estudiantes que esperan respuesta.',
          href: '/dudas-docente',
        })
      }
      if ((apelaciones ?? 0) > 0) {
        lista.push({
          clave: 'apelaciones', cantidad: apelaciones ?? 0,
          titulo: apelaciones === 1 ? 'Apelación pendiente' : 'Apelaciones pendientes',
          detalle: 'Estudiantes que salieron de un examen y piden presentarlo otra vez.',
          href: '/rehabilitaciones',
        })
      }
      setPendientes(lista)

      setCargando(false)
    }

    cargar()
  }, [])

  const mostrarEsqueleto = useEsqueletoVisible(cargando)
  if (mostrarEsqueleto) {
    return <PantallaEsqueleto />
  }

  const fechaLarga = sesion
    ? new Date(sesion.fecha + 'T12:00:00').toLocaleDateString('es-VE', {
        weekday: 'long', day: 'numeric', month: 'long',
      })
    : ''

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <Encabezado
        sobretitulo="Panel del profesor"
        titulo={saludoCercano(nombre)}
        descripcion="Todo lo que necesitas para tus clases y módulos, en una pantalla."
        accion={
          <BotonAyudaFuncion
            titulo="Panel del profesor"
            pasos={[
              'Toca "Ir a Mi módulo" para subir material, crear unidades, ver notas o responder dudas.',
              'Usa "Exámenes" para publicar evaluaciones y corregir intentos.',
              'Los sábados verás aquí tu clase del día y la asistencia en vivo.',
            ]}
          />
        }
      />

      <Regla delay={80} />

      <div className="flex flex-wrap gap-2 animate-rise">
        <button
          type="button"
          onClick={() => router.push('/unidades-docente')}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-zr-surface/80 px-4 py-2 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/50"
        >
          <IconoBirrete size={18} className="text-zr-blue-light" />
          <span>Ir a Mi módulo</span>
        </button>
        <button
          type="button"
          onClick={() => router.push('/crear-examen')}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-zr-surface/80 px-4 py-2 text-sm font-semibold text-zr-text transition-colors hover:border-zr-blue/50"
        >
          <IconoExamen size={18} className="text-zr-blue-light" />
          <span>Exámenes</span>
        </button>
      </div>

      {sesion?.esHoy && (
        <section className="animate-rise">
          <button
            type="button"
            onClick={() => router.push('/refrigerio')}
            className="zr-card flex w-full items-center justify-between gap-4 border-zr-blue/40 bg-zr-blue/15 p-4 text-left transition-colors hover:border-zr-blue"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-light">
                ZR Coffee · Tienes clase hoy
              </p>
              <p className="mt-0.5 text-sm font-bold text-zr-text">
                Reclamar mi refrigerio
              </p>
              <p className="mt-0.5 text-xs text-zr-text-muted">
                Escanea el QR de la cantina para generar tu ticket aprobado
              </p>
            </div>
            <span className="shrink-0 text-sm font-bold text-zr-blue-light">Escanear →</span>
          </button>
        </section>
      )}

      {pendientes.length > 0 && (
        <section className="animate-rise space-y-3">
          <p className="zr-eyebrow">Lo que te espera</p>
          <div className="space-y-2">
            {pendientes.map((p) => (
              <button
                key={p.clave}
                onClick={() => router.push(p.href)}
                className="zr-card flex w-full items-center gap-4 p-4 text-left transition-colors hover:border-zr-blue/50"
              >
                <span className="cifra flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zr-blue/15 text-lg font-bold text-zr-blue-mid">
                  {p.cantidad > 99 ? '99+' : p.cantidad}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-zr-text">{p.titulo}</span>
                  <span className="mt-0.5 block text-xs text-zr-text-muted">{p.detalle}</span>
                </span>
                <span className="text-zr-text-muted">›</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Seccion numero={1} titulo={sesion?.esHoy ? 'Tu clase de hoy' : 'Próxima clase'} delay={140}>
        <div id="tour-hoy-clase">
          {!sesion ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-lg font-bold text-zr-text">No tienes clases programadas</p>
              <p className="mx-auto max-w-sm text-sm text-zr-text-muted">
                Cuando administración programe la próxima sesión de tu programa, aparecerá aquí.
              </p>
            </div>
          ) : (
            <div className="zr-card overflow-hidden">
              <div className="border-b border-zr-border bg-gradient-to-br from-zr-blue-deep to-zr-blue px-7 py-8">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
                  {fechaLarga}
                </p>
                <h2 className="zr-display mt-2 text-2xl text-white">{sesion.modulo}</h2>
                <p className="mt-1 text-sm text-white/75">
                  {[sesion.taller, sesion.horario, `${resumen.inscritos} inscritos`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>
          )}
        </div>
      </Seccion>

      {sesion && (
        <Seccion numero={2} titulo="Asistencia en vivo" delay={220}>
          <div className="grid grid-cols-2 gap-3">
            <Dato valor={resumen.presentes} etiqueta="Llegaron" tono="exito" />
            <Dato valor={Math.max(resumen.inscritos - resumen.presentes, 0)} etiqueta="Faltan" tono="medio" />
          </div>
          <p className="text-sm text-zr-text-muted">
            Se registra sola cuando administración muestra el QR y el estudiante lo escanea — tú
            no manejas ningún código.
          </p>
        </Seccion>
      )}

      {/* Feedback y Notas (pedido explícito del coordinador, sept. 2026): no
          están en la barra fija (ya tiene sus 5 secciones) -- se llega desde
          aquí. Tiles livianos con icono, igual que los Accesos de Inicio del
          estudiante -- son enlaces de navegación, no datos que pesen como
          tarjeta completa. */}
      <Seccion numero={sesion ? 3 : 2} titulo="Accesos" delay={280}>
        <div className={`grid gap-2 ${sesion ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            onClick={() => router.push('/feedback-modulo-docente')}
            className="flex items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-zr-surface/60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue-mid">
              <IconoDuda size={20} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-zr-text">Feedback</span>
              <span className="mt-0.5 block text-xs text-zr-text-muted">Promedio del grupo</span>
            </span>
          </button>
          {sesion && (
            <button
              onClick={() => router.push(`/notas/${sesion.cohortId}`)}
              className="flex items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-zr-surface/60"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue-mid">
                <IconoNotas size={20} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-zr-text">Notas</span>
                <span className="mt-0.5 block text-xs text-zr-text-muted">Evaluar estudiantes</span>
              </span>
            </button>
          )}
        </div>
      </Seccion>
    </div>
  )
}
