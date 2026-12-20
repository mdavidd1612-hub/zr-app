'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'

/**
 * Antes de entrar a una sección, el profesor elige DÓNDE está trabajando:
 *   1. el programa (cohorte), solo si da clase en más de uno;
 *   2. el módulo, solo si en ese programa tiene más de uno.
 * Con un solo programa y un solo módulo entra directo. Los módulos de otro
 * programa nunca aparecen mezclados: la lista de módulos depende del programa
 * elegido. La elección se recuerda para las demás secciones.
 *
 * Un módulo que aún no empieza se puede elegir, pero la sección lo muestra
 * bloqueado con <AvisoModuloBloqueado />. Uno ya cursado sigue siendo de trabajo.
 */

export type EstadoModulo = 'sin_calendario' | 'no_empezo' | 'en_curso' | 'terminado'

export interface ContextoSel {
  cohortId: string
  moduleId: string
  programaNombre: string
  cohorteNombre: string
  sede: string | null
  moduloNombre: string
  moduloOrden: number
  estado: EstadoModulo
}

// Un módulo ya terminado sigue siendo de trabajo (notas, evaluaciones, material,
// tanto para el profesor como para Dirección). Solo uno que AÚN NO EMPIEZA se cierra.
export function moduloVigente(estado: EstadoModulo): boolean {
  return estado !== 'no_empezo'
}

export function AvisoModuloBloqueado({ estado }: { estado: EstadoModulo }) {
  if (moduloVigente(estado)) return null
  return (
    <div className="zr-card flex items-start gap-3 border-zr-border p-5">
      <span aria-hidden className="text-lg">🔒</span>
      <div>
        <p className="text-base font-semibold text-zr-text">Este módulo aún no empieza</p>
        <p className="mt-1 text-sm text-zr-text-muted">
          Se habilita solo cuando llegue su fecha en el calendario.
        </p>
      </div>
    </div>
  )
}


interface Props {
  sobretitulo: string
  titulo: string
  volverHref?: string
  /** 'programa': solo se elige el programa (para secciones que no dependen del módulo). */
  nivel?: 'modulo' | 'programa'
  children: (c: ContextoSel) => React.ReactNode
}

// Ventana flotante con el fondo borroso: la elección es obligatoria, así que no
// se cierra tocando afuera (solo con «Volver»).

// Pestañas de "Mi módulo" del profesor (19-nov-2026): las 4 pantallas que usan
// este mismo selector de módulo se ven como un solo lugar. Como la elección se
// guarda (sessionStorage), cambiar de pestaña no vuelve a pedir el módulo.
const PESTANAS_MODULO = [
  { href: '/unidades-docente', label: 'Unidades' },
  { href: '/notas-docente', label: 'Notas' },
  { href: '/dudas-docente', label: 'Dudas' },
  { href: '/feedback-modulo-docente', label: 'Feedback' },
]

export function PestanasModulo({ conMargenArriba }: { conMargenArriba: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const esActiva = (h: string) => pathname === h || (h === '/notas-docente' && pathname.startsWith('/notas/'))
  const enModulo = PESTANAS_MODULO.some((p) => esActiva(p.href))
  if (!enModulo) return null
  return (
    <nav className={`${conMargenArriba ? 'pt-[calc(3.5rem+env(safe-area-inset-top))]' : 'pt-4'} px-5`}>
      <div className="mx-auto flex w-full max-w-md gap-1 rounded-full sm:w-fit border border-zr-border bg-zr-surface/70 p-1 backdrop-blur-md">
        {PESTANAS_MODULO.map((p) => {
          const on = esActiva(p.href)
          return (
            <button
              key={p.href}
              onClick={() => router.push(p.href)}
              className={`min-w-0 flex-1 truncate rounded-full px-2 py-2 text-[13px] font-bold transition-colors sm:flex-none sm:px-5 sm:text-sm ${
                on ? 'bg-zr-blue text-white shadow-[0_2px_10px_rgba(37,99,235,0.35)]' : 'text-zr-text-muted hover:text-zr-text'
              }`}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function VentanaElegir({ children }: { children: React.ReactNode }) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[88dvh] w-full max-w-lg space-y-6 overflow-y-auto rounded-t-2xl border border-white/15 bg-zr-surface/85 p-6 pb-8 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:rounded-2xl sm:pb-6"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

const ETIQUETA_ESTADO: Record<EstadoModulo, string | null> = {
  sin_calendario: null,
  en_curso: 'En curso',
  no_empezo: 'Aún no empieza',
  terminado: 'Ya se cursó',
}

// Bug real reportado por el coordinador (7-nov-2026, video): a mitad de
// trabajo, sin tocar nada, la pantalla volvía a "¿qué módulo quieres
// revisar?" -- perdía la elección de programa/módulo ya hecha. No se pudo
// confirmar la causa exacta (candidato más fuerte: lib/use-recargar-al-
// volver.ts, que recarga la página si estuvo oculta 60s+, puede estar
// disparando de más en esta app empaquetada como PWA de escritorio). Lo que
// sí se corrige, pase lo que pase: la elección se guarda en sessionStorage,
// así que si la pantalla se remonta, recupera dónde estaba en vez de
// mandar a elegir de nuevo desde cero.
const CLAVE_COHORTE = 'zr_ctx_cohort'
const CLAVE_MODULO = 'zr_ctx_module'

function leerGuardado(clave: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(clave)
  } catch {
    return null
  }
}

function guardar(clave: string, valor: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (valor) window.sessionStorage.setItem(clave, valor)
    else window.sessionStorage.removeItem(clave)
  } catch {
    // Privado/incógnito puede bloquear sessionStorage -- sin esto no se
    // recuerda la elección, pero la pantalla sigue funcionando igual.
  }
}

export function fijarContextoDocente(cohortId: string | null, moduleId?: string | null) {
  guardar(CLAVE_COHORTE, cohortId)
  if (moduleId !== undefined) guardar(CLAVE_MODULO, moduleId)
}

export function ContextoDocente({ sobretitulo, titulo, volverHref = '/hoy', nivel = 'modulo', children }: Props) {
  const router = useRouter()
  const [opciones, setOpciones] = useState<ContextoSel[] | null>(null)
  const [cohortId, setCohortId] = useState<string | null>(() => leerGuardado(CLAVE_COHORTE))
  const [moduleId, setModuleId] = useState<string | null>(() => leerGuardado(CLAVE_MODULO))

  useEffect(() => {
    let vigente = true
    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }
      const { data: pares } = await supabase.rpc('mis_asignaciones_docente')
      const asignados = (pares ?? []) as unknown as { cohort_id: string; module_id: string }[]
      const idsMod = [...new Set(asignados.map((p) => p.module_id))]
      const idsCoh = [...new Set(asignados.map((p) => p.cohort_id))]
      const [estados, { data: mods }, { data: cohs }] = await Promise.all([
        Promise.all(asignados.map((p) => supabase.rpc('estado_modulo_cohorte', { p_cohort: p.cohort_id, p_module: p.module_id }))),
        idsMod.length ? supabase.from('modules').select('id, name, order_index').in('id', idsMod) : Promise.resolve({ data: [] }),
        idsCoh.length ? supabase.from('cohorts').select('id, name, sede, programs(name)').in('id', idsCoh) : Promise.resolve({ data: [] }),
      ])
      if (!vigente) return

      const modPor = new Map(((mods ?? []) as unknown as { id: string; name: string; order_index: number }[]).map((m) => [m.id, m]))
      const cohPor = new Map(
        ((cohs ?? []) as unknown as { id: string; name: string; sede: string | null; programs: { name: string } | null }[]).map((c) => [c.id, c]),
      )
      const lista: ContextoSel[] = asignados
        .map((p, i) => {
          const m = modPor.get(p.module_id)
          const c = cohPor.get(p.cohort_id)
          if (!m || !c) return null
          return {
            cohortId: p.cohort_id,
            moduleId: p.module_id,
            programaNombre: c.programs?.name ?? '',
            cohorteNombre: c.name,
            sede: c.sede,
            moduloNombre: m.name,
            moduloOrden: m.order_index,
            estado: ((estados[i].data as EstadoModulo | null) ?? 'sin_calendario') as EstadoModulo,
          }
        })
        .filter((x): x is ContextoSel => x !== null)
        .sort((a, b) =>
          // Lo que está en curso va primero (19-nov-2026): un profesor con varios
          // módulos (p. ej. uno presencial y Inglés virtual) ve arriba lo de hoy.
          Number(b.estado === 'en_curso') - Number(a.estado === 'en_curso') ||
          a.cohorteNombre.localeCompare(b.cohorteNombre) || a.moduloOrden - b.moduloOrden)

      setOpciones(lista)
    }
    cargar()
    return () => { vigente = false }
  }, [router, nivel])

  const programas = useMemo(() => {
    const vistos = new Map<string, ContextoSel>()
    for (const o of opciones ?? []) if (!vistos.has(o.cohortId)) vistos.set(o.cohortId, o)
    return [...vistos.values()]
  }, [opciones])

  if (opciones === null) return <PantallaEsqueleto />

  if (opciones.length === 0) {
    return (
      <div className="space-y-6 px-5 pb-10 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <BotonVolver href={volverHref} />
        <EstadoVacio titulo="Sin programa asignado" explicacion="Dirección Académica es quien te asigna los programas y módulos." />
      </div>
    )
  }

  // Elección automática cuando no hay nada que elegir.
  const programaUnico = programas.length === 1 ? programas[0].cohortId : null
  const cohortEfectivo = cohortId ?? programaUnico
  const delPrograma = opciones.filter((o) => o.cohortId === cohortEfectivo)
  const moduloUnico = cohortEfectivo && delPrograma.length === 1 ? delPrograma[0].moduleId : null
  const moduloEfectivo = nivel === 'programa' ? delPrograma[0]?.moduleId ?? null : moduleId ?? moduloUnico
  const seleccion = cohortEfectivo && moduloEfectivo
    ? opciones.find((o) => o.cohortId === cohortEfectivo && o.moduleId === moduloEfectivo) ?? null
    : null

  const hayQueElegir = opciones.length > 1 && !(nivel === 'programa' && programas.length === 1)

  function cambiar() {
    setCohortId(null)
    setModuleId(null)
    guardar(CLAVE_COHORTE, null)
    guardar(CLAVE_MODULO, null)
  }

  // ── Ya hay selección: la sección + una franja contextual siempre visible ──
  if (seleccion) {
    return (
      <>
        <div className="px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
          <div className="zr-card mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">
                  {seleccion.cohorteNombre}{seleccion.sede ? ` · ${seleccion.sede}` : ''}
                </p>
                {ETIQUETA_ESTADO[seleccion.estado] && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      seleccion.estado === 'en_curso'
                        ? 'bg-zr-success/15 text-zr-success'
                        : seleccion.estado === 'no_empezo'
                        ? 'bg-zr-warning/15 text-zr-warning'
                        : 'bg-zr-blue/15 text-zr-blue-light'
                    }`}
                  >
                    {ETIQUETA_ESTADO[seleccion.estado]}
                  </span>
                )}
              </div>
              {nivel === 'modulo' && (
                <p className="mt-0.5 truncate text-sm font-bold text-zr-text sm:text-base">
                  Módulo {seleccion.moduloOrden} · {seleccion.moduloNombre}
                </p>
              )}
            </div>
            {hayQueElegir && (
              <button
                onClick={cambiar}
                className="min-h-10 shrink-0 rounded-full border border-zr-blue/50 bg-zr-blue/10 px-4 py-2 text-xs font-bold text-zr-blue-light transition-colors hover:bg-zr-blue hover:text-white"
              >
                Cambiar módulo
              </button>
            )}
          </div>
        </div>
        {nivel === 'modulo' && <PestanasModulo conMargenArriba={false} />}
        {children(seleccion)}
      </>
    )
  }

  // ── Paso 1: programa (solo si hay más de uno) ──
  if (!cohortEfectivo) {
    return (
      <VentanaElegir>
        <BotonVolver href={volverHref} />
        <header>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">{sobretitulo}</p>
          <h1 className="zr-display mt-3 text-3xl text-zr-text">{titulo}</h1>
          <p className="mt-2 text-sm text-zr-text-muted">¿En qué programa quieres trabajar?</p>
        </header>
        <div className="space-y-3">
          {programas.map((p) => {
            const cuantos = opciones.filter((o) => o.cohortId === p.cohortId).length
            return (
              <button
                key={p.cohortId}
                onClick={() => {
                  setCohortId(p.cohortId)
                  guardar(CLAVE_COHORTE, p.cohortId)
                }}
                className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 p-5 text-left"
              >
                <div className="min-w-0">
                  <p className="text-base font-semibold text-zr-text">{p.cohorteNombre}</p>
                  <p className="mt-0.5 text-sm text-zr-text-muted">
                    {[p.programaNombre, p.sede].filter(Boolean).join(' · ')}
                    {nivel === 'modulo' ? ` · ${cuantos} módulo${cuantos === 1 ? '' : 's'}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-zr-text-muted">›</span>
              </button>
            )
          })}
        </div>
      </VentanaElegir>
    )
  }

  // ── Paso 2: módulo, solo de ESE programa ──
  return (
    <VentanaElegir>
      {programas.length > 1 ? (
        <button
          onClick={cambiar}
          className="-ml-1 flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-zr-text-muted active:text-zr-text"
        >
          ‹ Elegir otro programa
        </button>
      ) : (
        <BotonVolver href={volverHref} />
      )}
      <header>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">{sobretitulo}</p>
        <h1 className="zr-display mt-3 text-3xl text-zr-text">{titulo}</h1>
        <p className="mt-2 text-sm text-zr-text-muted">
          {delPrograma[0].cohorteNombre}{delPrograma[0].sede ? ` · ${delPrograma[0].sede}` : ''} — ¿qué módulo quieres revisar?
        </p>
      </header>
      <div className="space-y-3">
        {delPrograma.map((o, idx) => (
          <button
            key={o.moduleId}
            data-tour-target={idx === 0 ? 'td-elegir' : undefined}
            onClick={() => {
              setModuleId(o.moduleId)
              guardar(CLAVE_MODULO, o.moduleId)
            }}
            className="zr-card zr-card-interactive flex w-full items-center justify-between gap-3 p-5 text-left"
          >
            <div className="min-w-0">
              <p className="text-base font-semibold text-zr-text">Módulo {o.moduloOrden} · {o.moduloNombre}</p>
              {ETIQUETA_ESTADO[o.estado] && (
                <p className="mt-0.5 text-sm text-zr-text-muted">
                  {o.estado === 'no_empezo' ? '🔒 ' : ''}{ETIQUETA_ESTADO[o.estado]}
                </p>
              )}
            </div>
            <span className="shrink-0 text-zr-text-muted">›</span>
          </button>
        ))}
      </div>
    </VentanaElegir>
  )
}
