'use client'

import { leerCohorteVistaRecorridoCookie } from '@/lib/vista-recorrido'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla, Etiqueta } from '@/components/ui/Editorial'
import { Recorrido, Paso, type EstadoPaso } from '@/components/ui/Recorrido'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { BotonAyudaFuncion } from '@/components/ui/BotonAyudaFuncion'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { IconoCalendario, IconoExamen, IconoDocumento } from '@/components/ui/Iconos'
import { esErrorDeRed, listarDescargas, mb, precachearEntornoOffline, type UnidadGuardada } from '@/lib/offline-unidades'

/**
 * Aula Virtual — las unidades del módulo como un recorrido, no una lista de
 * cuadros. RLS ya filtra: solo unidades 'abierta' o 'cerrada' de SU módulo
 * (migración 174); aquí solo se pide y se dibuja el camino.
 */

interface UnidadFila {
  id: string
  module_id: string
  title: string
  effective_status: string
  prerequisite_met: boolean
}

export default function Unidades() {
  const router = useRouter()
  const [unidades, setUnidades] = useState<UnidadFila[]>([])
  const [cargando, setCargando] = useState(true)
  // Módulos que ya cursó + el actual (los futuros no aparecen). Reunión 14-nov-2026.
  const [modulos, setModulos] = useState<{ id: string; name: string; order_index: number }[]>([])
  const [actualId, setActualId] = useState<string | null>(null)
  const [moduloSel, setModuloSel] = useState<string | null>(null)
  const [menuModulos, setMenuModulos] = useState(false)
  // Módulos virtuales en curso en paralelo (migración 223), p. ej. Inglés Técnico.
  const [virtuales, setVirtuales] = useState<string[]>([])
  const [modoSinConexion, setModoSinConexion] = useState(false)
  const [descargasLocales, setDescargasLocales] = useState<UnidadGuardada[]>([])

  useEffect(() => {
    async function cargar() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setDescargasLocales(await listarDescargas().catch(() => []))
        setModoSinConexion(true)
        setCargando(false)
        return
      }
      const supabase = createClient()
      const { data: { user }, error: errUser } = await supabase.auth.getUser()
      if (errUser && esErrorDeRed(errUser)) {
        setDescargasLocales(await listarDescargas().catch(() => []))
        setModoSinConexion(true)
        setCargando(false)
        return
      }
      if (!user) {
        router.replace('/login')
        return
      }
      // Mantiene listo el entorno offline en segundo plano si el estudiante tiene descargas.
      listarDescargas().then((lista) => { if (lista.length > 0) precachearEntornoOffline() }).catch(() => {})

      const { data } = await supabase
        .from('v_units_status')
        .select('id, module_id, title, effective_status, order_index, prerequisite_met, cohort_id' as 'id, module_id, title, effective_status, order_index, prerequisite_met')
        .order('order_index', { ascending: true })

      const { data: idsCursados } = await supabase.rpc('mis_modulos_cursados' as never) as { data: string[] | null }
      let { data: miActual } = await supabase.rpc('my_module_id' as never) as { data: string | null }
      let ids = (idsCursados ?? []) as string[]
      // Vista de recorrido (staff): la base no tiene fila de estudiante para
      // calcular sus módulos, así que se calcula con el corte elegido en el
      // panel y la MISMA regla de mis_modulos_cursados (migr. 209/223): todos los
      // del programa hasta el actual + los del calendario que ya empezaron.
      const corteRecorrido = ids.length === 0 ? leerCohorteVistaRecorridoCookie() : null
      if (corteRecorrido) {
        const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
        const { data: c } = await supabase
          .from('cohorts').select('program_id, current_module_id, modules:current_module_id(order_index)')
          .eq('id', corteRecorrido).maybeSingle()
        const fila = c as unknown as { program_id: string; current_module_id: string | null; modules: { order_index: number } | null } | null
        if (fila) {
          const [{ data: hasta }, { data: calEmp }] = await Promise.all([
            supabase.from('modules').select('id').eq('program_id', fila.program_id).lte('order_index', fila.modules?.order_index ?? 0),
            supabase.from('cohort_module_calendar').select('module_id').eq('cohort_id', corteRecorrido).lte('start_date', hoy),
          ])
          ids = [...new Set([...(hasta ?? []).map((m) => m.id), ...(calEmp ?? []).map((m) => m.module_id)])]
          miActual = fila.current_module_id
        }
      }
      const { data: mods } = ids.length
        ? await supabase.from('modules').select('id, name, order_index').in('id', ids).order('order_index')
        : { data: [] as { id: string; name: string; order_index: number }[] }
      setModulos(mods ?? [])
      setActualId(miActual ?? null)
      const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
      // Staff en vista de recorrido: solo el corte elegido en el panel.
      const corteVista = leerCohorteVistaRecorridoCookie()
      let consultaCal = supabase
        .from('cohort_module_calendar')
        .select('module_id, modalidad, start_date, end_date' as 'module_id, start_date, end_date')
        .lte('start_date', hoyISO).gte('end_date', hoyISO)
      if (corteVista) consultaCal = consultaCal.eq('cohort_id', corteVista)
      const { data: cal } = await consultaCal
      setVirtuales(((cal ?? []) as unknown as { module_id: string; modalidad?: string }[])
        .filter((k) => k.modalidad === 'virtual').map((k) => k.module_id))
      // ?modulo=<id> (p. ej. desde "También cursas · virtual" del inicio).
      const pedido = new URLSearchParams(window.location.search).get('modulo')
      setModuloSel(
        (pedido && ids.includes(pedido) ? pedido : null) ??
        (miActual && ids.includes(miActual) ? miActual : null) ?? (mods && mods.length ? mods[mods.length - 1].id : null),
      )

      // Casteo: v_units_status gana la columna prerequisite_met en la
      // migración 185; los tipos generados se regeneran en el próximo barrido.
      // Unidades por corte (migr. 241): el estudiante ya las recibe filtradas por
      // la base; el personal en vista de recorrido ve todas, así que aquí se
      // dejan solo las generales y las del corte elegido.
      const filas = (data ?? []) as unknown as (UnidadFila & { cohort_id?: string | null })[]
      setUnidades(corteVista ? filas.filter((u) => !u.cohort_id || u.cohort_id === corteVista) : filas)
      setCargando(false)
    }
    cargar().catch(async () => {
      setDescargasLocales(await listarDescargas().catch(() => []))
      setModoSinConexion(true)
      setCargando(false)
    })
  }, [router])

  if (cargando) return <PantallaEsqueleto variante="lista" />

  if (modoSinConexion) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-7">
          <div className="flex flex-wrap items-center gap-3">
          <BotonVolver href="/" />
          <BotonAyudaFuncion
            titulo="Tus unidades"
            tourPasos={[
              { id: 'ayuda-u-ex', ruta: '/unidades', targetId: 'tour-unidades-examenes', titulo: 'Tus exámenes', texto: 'Aquí ves todos tus exámenes, notas y revisiones.' },
              { id: 'ayuda-u-off', ruta: '/unidades', targetId: 'tour-unidades-sinconexion', titulo: 'Estudia sin internet', texto: 'Guarda unidades con Wi-Fi para leerlas luego sin gastar datos.' },
              { id: 'ayuda-u-cal', ruta: '/unidades', targetId: 'tour-unidades-calendario', titulo: 'Fechas y entregas', texto: 'Consulta cuándo abre cada clase, tarea o examen.' },
            ]}
          />
        </div>
          <Encabezado
            sobretitulo="Sin conexión"
            titulo="Tus descargas"
            descripcion="No tienes internet ahora. Aquí tienes las unidades guardadas en tu dispositivo."
            accion={(
              <Link
                href="/descargas"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-zr-blue px-4 py-2 text-xs font-bold text-white"
              >
                <IconoDocumento size={16} />
                Abrir Sin conexión
              </Link>
            )}
          />
          <Regla delay={60} />
          {descargasLocales.length === 0 ? (
            <div className="zr-card space-y-2 p-6 text-center">
              <p className="text-base font-bold text-zr-text">No tienes unidades descargadas</p>
              <p className="text-sm text-zr-text-muted">
                Cuando vuelva el internet, entra a una unidad y toca &ldquo;Descargar unidad&rdquo; para poder leerla sin conexión.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {descargasLocales.map((u) => (
                <Link
                  key={u.unitId}
                  href={`/descargas?unidad=${encodeURIComponent(u.unitId)}`}
                  className="zr-card flex min-h-16 items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-zr-text">{u.titulo}</p>
                    <p className="text-xs text-zr-text-muted">
                      {u.items.length} material{u.items.length === 1 ? '' : 'es'} · {mb(u.bytes)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-zr-blue">Leer ›</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // "Dónde vas": la primera unidad abierta y no bloqueada se marca como activa
  // (nodo resaltado), para que el recorrido tenga un punto de atención claro.
  const moduloActualSel = modulos.find((m) => m.id === moduloSel) ?? null
  const unidadesDelModulo = moduloSel ? unidades.filter((u) => u.module_id === moduloSel) : unidades
  const indiceActiva = unidadesDelModulo.findIndex(
    (u) => u.effective_status === 'abierta' && u.prerequisite_met !== false,
  )

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="space-y-9">
        <div className="flex flex-wrap items-center gap-3">
          <BotonVolver href="/" />
          <BotonAyudaFuncion
            titulo="Tus unidades"
            tourPasos={[
              { id: 'ayuda-u-ex', ruta: '/unidades', targetId: 'tour-unidades-examenes', titulo: 'Tus exámenes', texto: 'Aquí ves todos tus exámenes, notas y revisiones.' },
              { id: 'ayuda-u-off', ruta: '/unidades', targetId: 'tour-unidades-sinconexion', titulo: 'Estudia sin internet', texto: 'Guarda unidades con Wi-Fi para leerlas luego sin gastar datos.' },
              { id: 'ayuda-u-cal', ruta: '/unidades', targetId: 'tour-unidades-calendario', titulo: 'Fechas y entregas', texto: 'Consulta cuándo abre cada clase, tarea o examen.' },
            ]}
          />
        </div>

        <Encabezado
          sobretitulo="Tus unidades"
          titulo="Tu recorrido"
          descripcion="El material, los exámenes y las tareas de tu módulo, paso a paso."
          accion={
            <div className="flex flex-wrap gap-2">
              {/* Sin esto, /examenes (notas, revisión, rehabilitación) no
                  tenía ningún acceso desde el menú -- bug real reportado en
                  vivo (8-nov-2026). */}
              <Link
                href="/examenes"
                data-tour-target="tour-unidades-examenes"
                className="inline-flex items-center gap-2 rounded-full border border-zr-border px-4 py-2.5 text-xs font-bold text-zr-text transition-colors hover:border-zr-blue/40"
              >
                <IconoExamen size={16} />
                Mis exámenes
              </Link>
              <Link
                href="/descargas"
                data-tour-target="tour-unidades-sinconexion"
                className="inline-flex items-center gap-2 rounded-full border border-zr-border px-4 py-2.5 text-xs font-bold text-zr-text transition-colors hover:border-zr-blue/40"
              >
                <IconoDocumento size={16} />
                Sin conexión
              </Link>
              <Link
                href="/calendario"
                data-tour-target="tour-unidades-calendario"
                className="inline-flex items-center gap-2 rounded-full border border-zr-border px-4 py-2.5 text-xs font-bold text-zr-text transition-colors hover:border-zr-blue/40"
              >
                <IconoCalendario size={16} />
                Calendario
              </Link>
            </div>
          }
        />

        <Regla delay={60} />

        {/* Cursando dos módulos a la vez (presencial + virtual): acceso directo a
            cada uno, sin abrir el menú (19-nov-2026). */}
        {actualId && virtuales.some((v) => v !== actualId) && (
          <div className="grid grid-cols-2 gap-2">
            {[actualId, ...virtuales.filter((v) => v !== actualId)].slice(0, 2).map((id) => {
              const m = modulos.find((x) => x.id === id)
              if (!m) return null
              const activo = id === moduloSel
              return (
                <button
                  key={id}
                  onClick={() => setModuloSel(id)}
                  className={`min-h-16 rounded-2xl border px-4 py-3 text-left ${activo ? 'border-zr-blue bg-zr-blue/15' : 'border-zr-border bg-zr-surface'}`}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-zr-blue-mid">{id === actualId ? 'Presencial' : 'Virtual'}</span>
                  <span className="mt-0.5 block text-sm font-bold leading-tight text-zr-text">{m.name}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Con un solo módulo (p. ej. el primer módulo del corte) igual se muestra cuál es,
            sin "Cambiar": así no parece que falta el selector (coordinador, 21-nov-2026). */}
        {modulos.length > 0 && (
          <button
            onClick={() => modulos.length > 1 && setMenuModulos(true)}
            disabled={modulos.length < 2}
            data-tour-target="tour-unidades-modulo"
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-zr-border bg-zr-surface px-5 text-left"
          >
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zr-text-muted">Módulo</span>
              <span className="block truncate text-sm font-bold text-zr-text">
                {moduloActualSel ? `${moduloActualSel.order_index}. ${moduloActualSel.name}` : 'Elegir módulo'}
                {moduloSel && moduloSel === actualId ? ' (actual)' : moduloSel && virtuales.includes(moduloSel) ? ' (virtual)' : ''}
              </span>
            </span>
            {modulos.length > 1 && <span className="shrink-0 text-xs font-bold text-zr-blue">Cambiar</span>}
          </button>
        )}

        {menuModulos && (
          <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60" onClick={() => setMenuModulos(false)}>
            <div
              className="max-h-[75dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zr-border bg-zr-bg p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="mb-3 text-sm font-bold text-zr-text">Elige un módulo</p>
              <div className="space-y-2">
                {modulos.map((m) => {
                  const activo = m.id === moduloSel
                  return (
                    <button
                      key={m.id}
                      onClick={() => { setModuloSel(m.id); setMenuModulos(false) }}
                      className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-sm font-semibold ${
                        activo ? 'border-zr-blue bg-zr-blue/15 text-zr-text' : 'border-zr-border text-zr-text'
                      }`}
                    >
                      <span className="min-w-0 break-words">{m.order_index}. {m.name}</span>
                      {m.id === actualId && <span className="shrink-0 text-xs font-bold text-zr-blue">Presencial</span>}
                      {virtuales.includes(m.id) && <span className="shrink-0 text-xs font-bold text-zr-blue">Virtual</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {unidadesDelModulo.length === 0 ? (
          <p className="text-sm text-zr-text-muted">
            Todavía no hay unidades abiertas en este módulo. Cuando tu profesor publique una, aparece aquí sola.
          </p>
        ) : (
          <div data-tour-target="tour-unidades-lista">
          <Recorrido>
            {unidadesDelModulo.map((u, i) => {
              const bloqueada = u.prerequisite_met === false
              const cerrada = u.effective_status === 'cerrada'
              const activa = i === indiceActiva

              const estado: EstadoPaso = bloqueada
                ? 'bloqueado'
                : activa
                  ? 'activo'
                  : 'disponible'

              const meta = bloqueada ? (
                <Etiqueta tono="neutro">Se abre al aprobar la unidad anterior</Etiqueta>
              ) : cerrada ? (
                <Etiqueta tono="neutro">Cerrada · repaso</Etiqueta>
              ) : activa ? (
                <Etiqueta tono="info">Vas aquí</Etiqueta>
              ) : (
                <Etiqueta tono="exito">Abierta</Etiqueta>
              )

              return (
                <Paso
                  key={u.id}
                  estado={estado}
                  indice={i + 1}
                  eyebrow={`Unidad ${i + 1}`}
                  titulo={u.title}
                  meta={meta}
                  href={bloqueada ? undefined : `/unidades/${u.id}`}
                  ultimo={i === unidadesDelModulo.length - 1}
                  delay={80 + i * 50}
                />
              )
            })}
          </Recorrido>
          </div>
        )}
      </div>
    </div>
  )
}
