'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { IconoCampana, IconoCerrar } from '@/components/ui/Iconos'

/**
 * T-409 · Campanita de notificaciones, compartida por los 3 roles.
 *
 * Solo lee `notifications` (canal in_app o ya enviado por push) — no
 * gestiona la suscripción push en sí, eso vive en cada pantalla de perfil
 * porque pedir permiso del navegador es una acción explícita del usuario.
 *
 * Oct. 2026 (pedido del coordinador): que se use como el teléfono — poder
 * marcar todas como leídas, descartar (borrar) una por una con la ✕, y un
 * botón chiquito "Ver" que lleva a lo que avisa.
 */

interface Notificacion {
  id: string
  tipo: string
  titulo: string
  cuerpo: string
  leida: boolean
  creada: string
  payload: Record<string, unknown> | null
}

function hace(iso: string): string {
  const horas = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000)
  if (horas < 1) return 'hace minutos'
  if (horas < 24) return `hace ${horas} h`
  return `hace ${Math.floor(horas / 24)} d`
}

export function Campanita() {
  const router = useRouter()
  const [abierta, setAbierta] = useState(false)
  const [notis, setNotis] = useState<Notificacion[]>([])
  const [rol, setRol] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [agita, setAgita] = useState(false)
  const prevSinLeer = useRef<number | null>(null)
  // Última notificación conocida: el sondeo pregunta solo por esa fila y baja la
  // lista completa únicamente si cambió (ahorro de datos, 20-nov-2026).
  const ultimaRef = useRef<string | null>(null)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      // Si la pestaña está oculta no se consulta (ahorra red y base con muchos usuarios).
      if (typeof document !== 'undefined' && document.hidden) return
      // getSession lee la sesión local; getUser haría una llamada al servidor cada 30 s.
      const { data: { session } } = await supabase.auth.getSession()
      const user = session?.user
      if (!user) return

      if (rol === null) {
        const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
        if (vigente && perfil?.role) setRol(perfil.role)
      }

      const { data } = await supabase
        .from('notifications')
        .select('id, type, title, body, read_at, created_at, payload')
        .eq('profile_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30)

      if (!vigente) return

      ultimaRef.current = data?.[0]?.id ?? null
      setNotis(
        (data ?? []).map((n) => ({
          id: n.id,
          tipo: n.type,
          titulo: n.title,
          cuerpo: n.body,
          leida: n.read_at !== null,
          creada: n.created_at,
          payload: n.payload as Record<string, unknown> | null,
        })),
      )
      setCargando(false)
    }

    // Sondeo liviano: una sola fila (id) en vez de 30 notificaciones completas.
    async function revisar() {
      if (typeof document !== 'undefined' && document.hidden) return
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return
      const { data } = await supabase
        .from('notifications').select('id')
        .eq('profile_id', session.user.id)
        .order('created_at', { ascending: false }).limit(1)
      const top = data?.[0]?.id ?? null
      if (vigente && top !== ultimaRef.current) void cargar()
    }

    cargar()
    const intervalo = setInterval(revisar, 30_000)
    const alVolver = () => { if (!document.hidden) void cargar() }
    document.addEventListener('visibilitychange', alVolver)
    return () => { vigente = false; clearInterval(intervalo); document.removeEventListener('visibilitychange', alVolver) }
  }, [rol])

  const sinLeer = notis.filter((n) => !n.leida).length

  // La campanita se sacude cuando llega una notificación nueva (no en la primera carga).
  useEffect(() => {
    const antes = prevSinLeer.current
    prevSinLeer.current = sinLeer
    if (antes !== null && sinLeer > antes) {
      const a = setTimeout(() => setAgita(true), 0)
      const b = setTimeout(() => setAgita(false), 2000)
      return () => { clearTimeout(a); clearTimeout(b) }
    }
  }, [sinLeer])

  // A dónde lleva el botón "Ver", según el tipo y a quién le llegó.
  function destino(n: Notificacion): string | null {
    const p = n.payload ?? {}
    const examId = p.exam_id as string | undefined
    if (examId) return `/examenes/${examId}`
    switch (n.tipo) {
      case 'nota_publicada':
        return rol === 'estudiante' ? '/notas' : null
      case 'material_nuevo':
        // Bug real reportado en vivo (8-nov-2026): llevaba a /contenido, el
        // explorador viejo que se retiró del menú -- ahora todo vive en
        // Aula Virtual.
        return '/unidades'
      case 'tarea_nueva': {
        const unitId = p.unit_id as string | undefined
        return unitId ? `/unidades/${unitId}` : '/unidades'
      }
      case 'tarea_calificada':
        return '/unidades'
      case 'examen_por_corregir': {
        // Le llega al profesor: un estudiante entregó un examen con respuestas
        // abiertas que esperan su corrección.
        const examId = p.exam_id as string | undefined
        const attemptId = p.attempt_id as string | undefined
        return examId && attemptId ? `/calificar/${examId}/${attemptId}` : examId ? `/calificar/${examId}` : '/crear-examen'
      }
      case 'material_aprobado':
      case 'material_rechazado': {
        // Le llega al profesor que subió el material (el único destinatario
        // de este tipo) -- lo manda a su propia Unidades, no a la del
        // estudiante.
        const unitId = p.unit_id as string | undefined
        return unitId ? `/unidades-docente/${unitId}` : '/unidades-docente'
      }
      case 'tarea_entregada': {
        const aid = p.assignment_id as string | undefined
        return aid ? `/unidades-docente/tarea/${aid}` : '/unidades-docente'
      }
      case 'material_por_aprobar':
        return '/material'
      case 'unidad_desbloqueada':
      case 'unidad_abierta': {
        const uid = p.unit_id as string | undefined
        return uid ? `/unidades/${uid}` : '/unidades'
      }
      case 'recordatorio_entrega':
        return '/calendario'
      case 'resumen_semanal':
        return '/monitoreo'
      case 'clase_movida':
        // Calendario general, parte 2 (migración 234): lleva al calendario de cada quien.
        return rol === 'profesor' ? '/calendario-docente' : '/calendario'
      case 'comunicado':
        return '/comunicados'
      case 'examen_habilitado':
        // Sin exam_id en el payload (no debería pasar, pero por si acaso):
        // /examenes (la lista) no tiene acceso desde el menú del estudiante.
        return '/unidades'
      case 'modulo_cambiado':
        return '/clases'
      case 'hora_clase':
      case 'hora_refrigerio':
      case 'recordatorio_pago':
        return '/'
      case 'notas_registradas':
        if (rol === 'profesor') return '/notas-docente'
        if (rol === 'direccion_academica' || rol === 'super_admin' || rol === 'admin') {
          const cohort = p.cohort_id as string | undefined
          return cohort ? `/notas-academicas/${cohort}` : '/notas-academicas'
        }
        return null
      default:
        return null
    }
  }

  async function marcarLeida(id: string) {
    await createClient().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
    setNotis((xs) => xs.map((x) => (x.id === id ? { ...x, leida: true } : x)))
  }

  async function marcarTodas() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('profile_id', user.id).is('read_at', null)
    setNotis((xs) => xs.map((x) => ({ ...x, leida: true })))
  }

  async function descartar(id: string) {
    setNotis((xs) => xs.filter((x) => x.id !== id)) // se quita de una, sin esperar
    await createClient().from('notifications').delete().eq('id', id)
  }

  function ver(n: Notificacion) {
    if (!n.leida) void marcarLeida(n.id)
    const d = destino(n)
    if (d) {
      setAbierta(false)
      router.push(d)
    }
  }

  return (
    <>
      <button
        onClick={() => setAbierta(true)}
        aria-label="Notificaciones"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full text-zr-text-muted transition-colors active:bg-zr-border/40 ${agita ? 'zr-campana-agita text-zr-text' : ''}`}
      >
        <IconoCampana size={22} />
        {sinLeer > 0 && (
          <span className={`absolute right-0.5 top-0.5 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-zr-error px-1 text-[10px] font-bold text-white ${agita ? 'zr-latido' : ''}`}>
            {sinLeer > 9 ? '9+' : sinLeer}
          </span>
        )}
      </button>

      {abierta && createPortal(
        <div className="zr-backdrop-in fixed inset-0 z-50 flex items-end bg-black/60" onClick={() => setAbierta(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="zr-sheet-in max-h-[75vh] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-zr-surface pb-10 pt-2 shadow-[0_-8px_32px_rgba(0,0,0,0.5)]"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-zr-border" />

            <div className="flex items-center justify-between px-5 pt-4">
              <p className="text-base font-bold text-zr-text">Notificaciones</p>
              <div className="flex items-center gap-1">
                {sinLeer > 0 && (
                  <button
                    onClick={marcarTodas}
                    className="rounded-full px-3 py-1.5 text-xs font-bold text-zr-blue-mid active:bg-zr-blue/10"
                  >
                    Marcar todas
                  </button>
                )}
                <button
                  onClick={() => setAbierta(false)}
                  aria-label="Cerrar"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-zr-text-muted active:bg-zr-border/50"
                >
                  <IconoCerrar size={18} />
                </button>
              </div>
            </div>

            {rol && ['estudiante', 'profesor', 'admin', 'direccion_academica', 'super_admin'].includes(rol) && (
              <div className="px-4 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setAbierta(false)
                    router.push('/comunicados')
                  }}
                  className="flex min-h-11 w-full items-center justify-between rounded-xl border border-zr-blue/35 bg-zr-blue/15 px-4 py-2.5 text-left text-xs font-bold text-zr-blue-light transition-colors hover:bg-zr-blue/25"
                >
                  <span>Historial de comunicados</span>
                  <span aria-hidden="true">Ver todos →</span>
                </button>
              </div>
            )}

            <div className="mt-3 space-y-1 px-3">
              {cargando && (
                <p className="px-2 py-6 text-center text-sm text-zr-text-muted">Cargando…</p>
              )}

              {!cargando && notis.length === 0 && (
                <p className="px-2 py-6 text-center text-sm text-zr-text-muted">
                  No tienes notificaciones todavía.
                </p>
              )}

              {notis.map((n) => {
                const tieneDestino = destino(n) !== null
                return (
                  <div
                    key={n.id}
                    className={`flex items-start gap-2 rounded-lg px-3 py-3 ${
                      n.leida ? '' : 'bg-zr-blue/10'
                    }`}
                  >
                    <button
                      onClick={() => (n.leida ? undefined : marcarLeida(n.id))}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-start gap-2">
                        {!n.leida && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-zr-blue" />}
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${n.leida ? 'text-zr-text-muted' : 'text-zr-text'}`}>{n.titulo}</p>
                          <p className="mt-0.5 text-sm text-zr-text-muted">{n.cuerpo}</p>
                          <p className="mt-1.5 text-xs text-zr-text-muted">{hace(n.creada)}</p>
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <button
                        onClick={() => descartar(n.id)}
                        aria-label="Descartar"
                        className="flex h-11 w-11 items-center justify-center rounded-full text-zr-text-muted active:bg-zr-border/50"
                      >
                        <IconoCerrar size={14} />
                      </button>
                      {tieneDestino && (
                        <button
                          onClick={() => ver(n)}
                          className="rounded-full border border-zr-blue/40 px-3 py-1 text-xs font-bold text-zr-blue-mid active:bg-zr-blue/10"
                        >
                          Ver
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
