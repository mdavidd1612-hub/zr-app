'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { esDireccionAcademica } from '@/lib/auth-helpers'
import { Encabezado, Regla, Seccion } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { Boton } from '@/components/ui/Boton'
import { Aviso } from '@/components/ui/Aviso'
import type { UserRole } from '@/lib/types'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { CompetenciasModuloEditor } from '@/components/CompetenciasModuloEditor'

/**
 * Academia -> Módulos (resúmenes, competencias, duración y orden por programa).
 * - Si se filtra por "Todos los programas", agrupa por nombre para editar resúmenes
 *   y competencias compartidas de una sola vez.
 * - Si se elige un Programa específico (ej. PTMA, PFTA o un programa nuevo),
 *   muestra su malla exacta y habilita los botones ↑ Subir / ↓ Bajar (`reordenar_modulo_programa`)
 *   y Quitar módulo (si no tiene unidades ni calificaciones asociadas).
 */

interface FilaModuloRaw {
  id: string
  program_id: string
  name: string
  order_index: number
  description: string | null
  resumen_largo: string | null
  duration_weeks: number
}

interface ModuloVista {
  id?: string
  clave: string
  nombre: string
  ordenIndex: number
  descripcion: string
  resumenLargo: string
  duracionSemanas: number
  cantidadProgramas: number
}

export default function EditarModulos() {
  const router = useRouter()
  const [rol, setRol] = useState<UserRole | null>(null)
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [filasRaw, setFilasRaw] = useState<FilaModuloRaw[]>([])
  const [filtroPrograma, setFiltroPrograma] = useState<string>('todos')
  const [cargando, setCargando] = useState(true)
  const [editando, setEditando] = useState<string | null>(null)
  const [textoCorto, setTextoCorto] = useState('')
  const [textoLargo, setTextoLargo] = useState('')
  const [semanas, setSemanas] = useState(4)
  const [horasPorSabado, setHorasPorSabado] = useState(4)
  const [guardando, setGuardando] = useState(false)
  const [reordenandoId, setReordenandoId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [programas, setProgramas] = useState<{ id: string; name: string; siglas: string | null }[]>([])
  const [nuevoAbierto, setNuevoAbierto] = useState(false)
  const [nuevoPrograma, setNuevoPrograma] = useState('todos')
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [nuevoCorto, setNuevoCorto] = useState('')
  const [nuevoSemanas, setNuevoSemanas] = useState(4)
  const [creando, setCreando] = useState(false)

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const [{ data: perfil }, { data: rolesRows }] = await Promise.all([
        supabase.from('profiles').select('role').eq('id', user.id).maybeSingle(),
        supabase.from('profile_roles').select('role').eq('profile_id', user.id),
      ])
      if (!vigente) return

      const rolActual = (perfil?.role as UserRole) ?? null
      const rolesExtra = ((rolesRows ?? []) as { role: string }[]).map((r) => r.role)
      setRol(rolActual)
      const puede = esDireccionAcademica(rolActual, rolesExtra)
      setAutorizado(puede)
      if (!puede) {
        setCargando(false)
        return
      }

      const [{ data: progs }, { data: mods }, { data: config }] = await Promise.all([
        supabase
          .from('programs')
          .select('id, name, siglas, tipo' as 'id, name, siglas')
          .neq('tipo' as never, 'curso' as never)
          .order('name'),
        supabase
          .from('modules')
          .select('id, program_id, name, order_index, description, resumen_largo, duration_weeks')
          .order('order_index'),
        supabase.from('system_config').select('value').eq('key', 'academia.horas_por_sabado').maybeSingle(),
      ])

      if (!vigente) return

      setProgramas((progs ?? []) as { id: string; name: string; siglas: string | null }[])
      if (config?.value != null) setHorasPorSabado(Number(config.value))
      setFilasRaw((mods ?? []) as FilaModuloRaw[])
      setCargando(false)
    }

    void cargar()
    return () => { vigente = false }
  }, [router, version])

  const modulos = useMemo<ModuloVista[]>(() => {
    if (filtroPrograma !== 'todos') {
      return filasRaw
        .filter((f) => f.program_id === filtroPrograma)
        .sort((a, b) => a.order_index - b.order_index)
        .map((f) => ({
          id: f.id,
          clave: f.id,
          nombre: f.name,
          ordenIndex: f.order_index,
          descripcion: f.description ?? '',
          resumenLargo: f.resumen_largo ?? '',
          duracionSemanas: f.duration_weeks,
          cantidadProgramas: 1,
        }))
    }

    const porNombre = new Map<string, ModuloVista>()
    for (const f of filasRaw) {
      const existente = porNombre.get(f.name)
      if (existente) {
        existente.cantidadProgramas += 1
      } else {
        porNombre.set(f.name, {
          clave: f.name,
          nombre: f.name,
          ordenIndex: f.order_index,
          descripcion: f.description ?? '',
          resumenLargo: f.resumen_largo ?? '',
          duracionSemanas: f.duration_weeks,
          cantidadProgramas: 1,
        })
      }
    }
    return [...porNombre.values()].sort((a, b) => a.ordenIndex - b.ordenIndex)
  }, [filasRaw, filtroPrograma])

  function abrir(m: ModuloVista) {
    setEditando(m.clave)
    setTextoCorto(m.descripcion)
    setTextoLargo(m.resumenLargo)
    setSemanas(m.duracionSemanas)
    setError(null)
    setExito(null)
  }

  async function guardar(m: ModuloVista) {
    setGuardando(true)
    setError(null)

    const supabase = createClient()
    const query = supabase.from('modules').update({
      description: textoCorto.trim() || null,
      resumen_largo: textoLargo.trim() || null,
      duration_weeks: semanas,
    })

    const { error: fallo } = m.id
      ? await query.eq('id', m.id)
      : await query.eq('name', m.nombre)

    setGuardando(false)

    if (fallo) {
      setError('No se pudo guardar. Intenta de nuevo.')
      return
    }

    setEditando(null)
    setExito(`"${m.nombre}" actualizado.`)
    setVersion((v) => v + 1)
  }

  async function moverOrden(m: ModuloVista, dir: 'subir' | 'bajar') {
    setReordenandoId(m.clave)
    setError(null)
    const { error: fallo } = await createClient().rpc('reordenar_modulo_programa', {
      p_nombre_modulo: m.nombre,
      p_direccion: dir,
      p_program_id: filtroPrograma === 'todos' ? null : filtroPrograma,
    })
    setReordenandoId(null)
    if (fallo) {
      setError(fallo.message)
      return
    }
    setVersion((v) => v + 1)
  }

  async function eliminarModulo(m: ModuloVista) {
    if (!m.id) return
    if (!confirm(`¿Eliminar el módulo "${m.nombre}" de este programa? Solo se borrará si aún no tiene notas ni unidades cargadas.`)) return
    setReordenandoId(m.id)
    setError(null)
    const { error: fallo } = await createClient().from('modules').delete().eq('id', m.id)
    setReordenandoId(null)
    if (fallo) {
      setError('Este módulo ya tiene clases, unidades o notas registradas y no se puede borrar.')
      return
    }
    setExito(`Módulo "${m.nombre}" eliminado del programa.`)
    setVersion((v) => v + 1)
  }

  async function crearModulo() {
    const nombre = nuevoNombre.trim()
    if (!nombre) { setError('Escribe el nombre del módulo.'); return }
    setCreando(true)
    setError(null)
    setExito(null)
    const supabase = createClient()
    const destino = nuevoPrograma === 'todos' ? programas : programas.filter((p) => p.id === nuevoPrograma)
    if (destino.length === 0) { setCreando(false); setError('Elige un programa.'); return }

    for (const prog of destino) {
      const { data: ultimo } = await supabase
        .from('modules').select('order_index').eq('program_id', prog.id)
        .order('order_index', { ascending: false }).limit(1).maybeSingle()
      const { error: fallo } = await supabase.from('modules').insert({
        program_id: prog.id,
        order_index: (ultimo?.order_index ?? 0) + 1,
        name: nombre,
        description: nuevoCorto.trim() || null,
        duration_weeks: nuevoSemanas,
      })
      if (fallo) {
        setCreando(false)
        setError(`No se pudo crear en ${prog.siglas ?? prog.name}: ${fallo.message}`)
        return
      }
    }
    setCreando(false)
    setNuevoAbierto(false)
    setNuevoNombre('')
    setNuevoCorto('')
    setNuevoSemanas(4)
    setExito(`Módulo "${nombre}" creado en ${destino.length === 1 ? (destino[0].siglas ?? destino[0].name) : 'todos los programas'}.`)
    setVersion((v) => v + 1)
  }

  if (cargando) {
    return <PantallaEsqueleto />
  }

  if (autorizado === false) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-zr-bg px-5">
        <div className="zr-card max-w-sm p-8 text-center">
          <p className="text-base font-semibold text-zr-text">Solo dirección académica</p>
          <p className="mt-2 text-sm text-zr-text-muted">
            Esta pantalla edita la malla curricular y lo que ve cada estudiante en &quot;Mi módulo&quot;.
          </p>
        </div>
        <BotonVolver href="/panel" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-9 px-5 pb-20 pt-[calc(3.5rem+env(safe-area-inset-top))] lg:px-8">
      <BotonVolver href="/panel" />
      <Encabezado
        sobretitulo={rol === 'super_admin' ? 'Super admin' : 'Dirección académica'}
        titulo="Malla y resúmenes de módulos"
        descripcion="Edita resúmenes, competencias por semana, duración y orden de los módulos de cada programa."
      />
      <ToggleSwitch
        opciones={[
          { id: 'programas', label: 'Programas' },
          { id: 'modulos', label: 'Módulos' },
          { id: 'sedes', label: 'Sedes y Salones' },
        ]}
        valor="modulos"
        onChange={(v) => {
          if (v === 'programas') router.push('/cohortes')
          if (v === 'sedes') router.push('/salones')
        }}
      />
      <Regla delay={60} />

      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}

      <Seccion numero={1} titulo="Agregar módulo a un programa" delay={80}>
        {!nuevoAbierto ? (
          <button
            type="button"
            onClick={() => {
              setNuevoAbierto(true)
              if (filtroPrograma !== 'todos') setNuevoPrograma(filtroPrograma)
              setError(null)
              setExito(null)
            }}
            className="min-h-11 rounded-xl bg-zr-blue px-5 text-sm font-bold text-white shadow-sm hover:bg-zr-blue/90"
          >
            + Nuevo módulo
          </button>
        ) : (
          <div className="zr-card space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                  ¿A qué programa pertenece?
                </label>
                <select
                  value={nuevoPrograma}
                  onChange={(e) => setNuevoPrograma(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
                >
                  <option value="todos">Todos los programas académicos</option>
                  {programas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.siglas ? `${p.siglas} · ` : ''}{p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                  Duración (sábados)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={nuevoSemanas}
                  onChange={(e) => setNuevoSemanas(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
                  className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                Nombre del módulo
              </label>
              <input
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Ej. Diagnóstico con osciloscopio"
                className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                Resumen corto para la malla (opcional)
              </label>
              <textarea
                value={nuevoCorto}
                onChange={(e) => setNuevoCorto(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setNuevoAbierto(false)}
                className="min-h-12 flex-1 rounded-xl border border-zr-border text-sm font-semibold text-zr-text"
              >
                Cancelar
              </button>
              <Boton onClick={crearModulo} cargando={creando} className="flex-1">
                Crear módulo
              </Boton>
            </div>
          </div>
        )}
      </Seccion>

      <Seccion numero={2} titulo="Módulos y orden de la malla" delay={100}>
        {/* Filtro por programa para habilitar reordenamiento */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFiltroPrograma('todos')
                setEditando(null)
              }}
              className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                filtroPrograma === 'todos'
                  ? 'border-zr-blue bg-zr-blue text-white'
                  : 'border-zr-border bg-zr-surface/50 text-zr-text-muted hover:text-zr-text'
              }`}
            >
              Vista compartida (todos)
            </button>
            {programas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setFiltroPrograma(p.id)
                  setEditando(null)
                }}
                className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  filtroPrograma === p.id
                    ? 'border-zr-blue bg-zr-blue text-white'
                    : 'border-zr-border bg-zr-surface/50 text-zr-text-muted hover:text-zr-text'
                }`}
              >
                {p.siglas ?? p.name}
              </button>
            ))}
          </div>
          <p className="text-xs text-zr-text-muted">
            {filtroPrograma === 'todos'
              ? 'Selecciona un programa arriba para subir o bajar el orden de sus módulos.'
              : 'Usa ↑ / ↓ para cambiar el orden en que se cursan los módulos de este programa.'}
          </p>
        </div>

        {modulos.length === 0 ? (
          <div className="zr-card p-6 text-center text-sm text-zr-text-muted">
            Este programa aún no tiene módulos. Agrégale el primero con &quot;+ Nuevo módulo&quot;.
          </div>
        ) : (
          <div className="space-y-3">
            {modulos.map((m, idx) => (
              <div key={m.clave} className="zr-card p-5">
                {editando === m.clave ? (
                  <div className="space-y-4">
                    <p className="text-sm font-bold text-zr-text">
                      {m.ordenIndex}. {m.nombre}
                    </p>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                        Resumen corto — malla curricular (una frase)
                      </label>
                      <textarea
                        value={textoCorto}
                        onChange={(e) => setTextoCorto(e.target.value)}
                        rows={2}
                        placeholder="Una frase corta: qué se ve en este módulo."
                        className="w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-sm leading-relaxed text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                        Resumen largo — Mi módulo (el que se está cursando)
                      </label>
                      <textarea
                        value={textoLargo}
                        onChange={(e) => setTextoLargo(e.target.value)}
                        rows={8}
                        placeholder="El resumen extenso — lo que el estudiante va a ver, trabajar y aprender."
                        className="w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-sm leading-relaxed text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                        Duración (sábados)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={semanas}
                        onChange={(e) => setSemanas(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-28 rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                      />
                      <p className="mt-1 text-xs text-zr-text-muted">
                        {semanas * horasPorSabado} horas académicas ({semanas} sábados × {horasPorSabado} horas)
                      </p>
                    </div>

                    <CompetenciasModuloEditor nombreModulo={m.nombre} />

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setEditando(null)}
                        className="min-h-12 flex-1 rounded-xl border border-zr-border text-sm font-semibold text-zr-text"
                      >
                        Cancelar
                      </button>
                      <Boton onClick={() => void guardar(m)} cargando={guardando} className="flex-1">
                        Guardar
                      </Boton>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" onClick={() => abrir(m)} className="min-w-0 flex-1 text-left">
                      <p className="text-sm font-bold text-zr-text">
                        {m.ordenIndex}. {m.nombre}
                        <span className="ml-2 font-normal text-zr-text-muted">
                          · {m.duracionSemanas * horasPorSabado}h ({m.duracionSemanas} sáb.)
                        </span>
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-xs text-zr-text-muted">
                        {m.descripcion || 'Todavía no tiene resumen — toca para escribir descripción y competencias.'}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0 || reordenandoId === m.clave}
                        onClick={() => void moverOrden(m, 'subir')}
                        title="Subir módulo"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-zr-border bg-zr-bg text-xs font-bold text-zr-text hover:bg-white/5 disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === modulos.length - 1 || reordenandoId === m.clave}
                        onClick={() => void moverOrden(m, 'bajar')}
                        title="Bajar módulo"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-zr-border bg-zr-bg text-xs font-bold text-zr-text hover:bg-white/5 disabled:opacity-30"
                      >
                        ↓
                      </button>
                      {m.id && (
                        <button
                          type="button"
                          disabled={reordenandoId === m.id}
                          onClick={() => void eliminarModulo(m)}
                          title="Eliminar módulo si no se ha usado"
                          className="flex h-9 items-center justify-center rounded-lg border border-zr-error/30 px-2 text-xs font-bold text-zr-error hover:bg-zr-error/10 disabled:opacity-30"
                        >
                          ×
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => abrir(m)}
                        className="min-h-9 rounded-lg bg-zr-blue/15 px-3 text-xs font-bold text-zr-blue-mid hover:bg-zr-blue/25"
                      >
                        Editar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Seccion>
    </div>
  )
}
