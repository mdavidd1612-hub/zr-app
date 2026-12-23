'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'

/**
 * Creador unificado de Programa Académico completo (varios módulos, con opción
 * de clonar la malla de otro programa o arrancar en limpio) o Curso Corto (1 módulo).
 * Usa `crear_programa_academico` (migración 256) y `crear_curso` (migración 237).
 */

const CAMPO =
  'min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 py-2.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none'

export function NuevoCurso({
  onCreado,
}: {
  onCreado: (p: { id: string; name: string; tipo: string }) => void
}) {
  const [modo, setModo] = useState<'cerrado' | 'programa' | 'curso'>('cerrado')
  const [sedes, setSedes] = useState<{ id: string; nombre: string }[]>([])
  const [plantillas, setPlantillas] = useState<{ id: string; name: string; siglas: string | null }[]>([])

  const [nombre, setNombre] = useState('')
  const [siglas, setSiglas] = useState('')
  const [sede, setSede] = useState('')
  const [semanas, setSemanas] = useState('8')
  const [mensualidadUsd, setMensualidadUsd] = useState('50')
  const [clonarDe, setClonarDe] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    void Promise.all([
      supabase.from('sedes').select('id, nombre').eq('activa', true).order('nombre'),
      supabase.from('programs').select('id, name, siglas, tipo' as 'id, name, siglas').neq('tipo' as never, 'curso' as never).order('name'),
    ]).then(([sRes, pRes]) => {
      const listaSedes = (sRes.data ?? []) as { id: string; nombre: string }[]
      const listaProgs = (pRes.data ?? []) as { id: string; name: string; siglas: string | null }[]
      setSedes(listaSedes)
      setPlantillas(listaProgs)
      if (listaSedes[0]) setSede(listaSedes[0].id)
      if (listaProgs[0]) setClonarDe(listaProgs[0].id)
    })
  }, [])

  const siglasOk = /^[A-Z]{2,6}$/.test(siglas)
  const siglasCursoOk = /^[A-Z]{3,5}$/.test(siglas)

  async function crear() {
    setError(null)
    if (!nombre.trim()) {
      setError('Escribe el nombre del programa o curso.')
      return
    }
    if (modo === 'curso' && !siglasCursoOk) {
      setError('Las siglas del curso corto deben tener de 3 a 5 letras (ej. MOTO).')
      return
    }
    if (modo === 'programa' && !siglasOk) {
      setError('Las siglas del programa deben tener de 2 a 6 letras mayúsculas (ej. PTEL).')
      return
    }
    if (!sede) {
      setError('Selecciona la sede principal.')
      return
    }

    setOcupado(true)
    const supabase = createClient()

    if (modo === 'curso') {
      const { data, error: e } = (await supabase.rpc('crear_curso' as never, {
        p_nombre: nombre.trim(),
        p_siglas: siglas,
        p_sede: sede,
        p_semanas: Number(semanas) || 0,
        p_descripcion: descripcion || null,
      } as never)) as { data: string | null; error: { message: string; code?: string } | null }

      setOcupado(false)
      if (e || !data) {
        setError(
          e?.code === '23505'
            ? 'Ya existe un programa o curso con ese nombre o esas siglas.'
            : (e?.message ?? 'No se pudo crear el curso.'),
        )
        return
      }
      if (Number(mensualidadUsd) > 0) {
        await supabase
          .from('programs')
          .update({ default_monthly_fee_usd: Number(mensualidadUsd) } as never)
          .eq('id', data)
      }
      onCreado({ id: data, name: nombre.trim(), tipo: 'curso' })
    } else {
      const { data, error: e } = await supabase.rpc('crear_programa_academico', {
        p_nombre: nombre.trim(),
        p_siglas: siglas,
        p_sede_id: sede,
        p_tipo: 'programa',
        p_semanas_curso: Number(semanas) || 56,
        p_descripcion: descripcion || null,
        p_clonar_de: clonarDe || null,
        p_mensualidad_usd: Math.max(0, Number(mensualidadUsd) || 50),
      })
      setOcupado(false)
      if (e || !data) {
        setError(
          e?.code === '23505'
            ? 'Ya existe un programa con ese nombre o esas siglas.'
            : (e?.message ?? 'No se pudo crear el programa.'),
        )
        return
      }
      onCreado({ id: data, name: nombre.trim(), tipo: 'programa' })
    }

    setNombre('')
    setSiglas('')
    setDescripcion('')
    setModo('cerrado')
  }

  if (modo === 'cerrado') {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setModo('programa')
            setSemanas('56')
            setError(null)
          }}
          className="min-h-11 rounded-xl border border-zr-blue/60 bg-zr-blue/12 px-4 text-xs font-bold text-white hover:bg-zr-blue/20 sm:text-sm"
        >
          + Nuevo programa completo
        </button>
        <button
          type="button"
          onClick={() => {
            setModo('curso')
            setSemanas('8')
            setError(null)
          }}
          className="min-h-11 rounded-xl border border-zr-border bg-zr-surface/60 px-4 text-xs font-bold text-zr-text hover:bg-white/5 sm:text-sm"
        >
          + Curso corto (1 módulo)
        </button>
      </div>
    )
  }

  return (
    <div className="zr-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-base font-bold text-zr-text">
            {modo === 'programa' ? 'Crear nuevo programa académico' : 'Crear curso corto (1 módulo)'}
          </p>
          <p className="mt-0.5 text-xs text-zr-text-muted">
            {modo === 'programa'
              ? 'Define un programa de varios módulos (con sus siglas de carnet y mensualidad base). Luego podrás abrirle cortes con "+ Nuevo corte".'
              : 'Un curso corto crea su propio módulo automáticamente. Luego ábrele un corte para inscribir estudiantes.'}
          </p>
        </div>
        <ToggleSwitch
          className="sm:w-72"
          opciones={[
            { id: 'programa', label: 'Programa completo' },
            { id: 'curso', label: 'Curso corto' },
          ]}
          valor={modo}
          onChange={(m) => {
            setModo(m)
            setSemanas(m === 'programa' ? '56' : '8')
            setError(null)
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-zr-text-muted">Nombre oficial</span>
          <input
            placeholder={
              modo === 'programa'
                ? 'Ej. Programa Técnico en Electricidad Automotriz'
                : 'Ej. Curso Intensivo de Mecánica de Motos'
            }
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={CAMPO}
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs font-semibold text-zr-text-muted">
            Siglas del carnet ({modo === 'programa' ? '2 a 6' : '3 a 5'} letras)
          </span>
          <input
            placeholder={modo === 'programa' ? 'PTEL' : 'MOTO'}
            maxLength={modo === 'programa' ? 6 : 5}
            value={siglas}
            onChange={(e) => setSiglas(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            className={`${CAMPO} font-mono font-bold uppercase`}
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs font-semibold text-zr-text-muted">Sede principal</span>
          <select value={sede} onChange={(e) => setSede(e.target.value)} className={CAMPO}>
            {sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-xs font-semibold text-zr-text-muted">Mensualidad base ZR Cash (USD)</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={mensualidadUsd}
            onChange={(e) => setMensualidadUsd(e.target.value)}
            className={CAMPO}
          />
        </label>

        <label className="space-y-1">
          <span className="text-xs font-semibold text-zr-text-muted">Duración estimada (semanas)</span>
          <input
            type="number"
            min={1}
            max={120}
            value={semanas}
            onChange={(e) => setSemanas(e.target.value)}
            className={CAMPO}
          />
        </label>

        {modo === 'programa' && (
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs font-semibold text-zr-text-muted">Módulos iniciales de la malla</span>
            <select value={clonarDe} onChange={(e) => setClonarDe(e.target.value)} className={CAMPO}>
              <option value="">Empezar en limpio (agregaré sus módulos en la pestaña Módulos)</option>
              {plantillas.map((p) => (
                <option key={p.id} value={p.id}>
                  Copiar malla de {p.siglas ? `${p.siglas} · ` : ''}{p.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-zr-text-muted">Descripción breve (opcional)</span>
          <textarea
            placeholder="Resumen de lo que aprenderá el estudiante…"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            rows={2}
            className={CAMPO}
          />
        </label>
      </div>

      {error && (
        <p className="rounded-xl bg-zr-error/10 px-3.5 py-2.5 text-xs font-semibold text-zr-error">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => void crear()}
          disabled={ocupado}
          className="min-h-11 rounded-xl bg-zr-blue px-5 text-sm font-bold text-white shadow-md shadow-zr-blue/20 disabled:opacity-50"
        >
          {ocupado ? 'Creando…' : modo === 'programa' ? 'Guardar programa' : 'Guardar curso corto'}
        </button>
        <button
          type="button"
          onClick={() => setModo('cerrado')}
          className="min-h-11 rounded-xl border border-zr-border px-5 text-sm font-bold text-zr-text hover:bg-white/5"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
