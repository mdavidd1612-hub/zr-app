'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { IconoCerrar } from '@/components/ui/Iconos'

interface Props {
  abierto: boolean
  cohortId: string
  moduleId: string
  sumaActual: number
  onCerrar: () => void
  onCreada: () => void
}

const TIPOS = [
  { id: 'examen', label: 'Examen' },
  { id: 'practica', label: 'Práctica' },
  { id: 'prepractica', label: 'Pre-práctica' },
  { id: 'exposicion', label: 'Exposición' },
  { id: 'participacion', label: 'Participación' },
  { id: 'tarea', label: 'Tarea' },
  { id: 'otro', label: 'Otro' },
] as const

export function ModalNuevaEvaluacionRapida({
  abierto,
  cohortId,
  moduleId,
  sumaActual,
  onCerrar,
  onCreada,
}: Props) {
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState<string>('practica')
  const [peso, setPeso] = useState(String(Math.max(5, Math.min(25, 100 - sumaActual))))
  const [escala, setEscala] = useState('20')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!abierto) return null

  const restante = Math.max(0, 100 - sumaActual)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const pesoNum = Number(peso)
    const escalaNum = Number(escala) || 20
    if (!titulo.trim()) { setError('Escribe un nombre para la evaluación.'); return }
    if (!Number.isFinite(pesoNum) || pesoNum <= 0 || pesoNum > 100) {
      setError('El porcentaje debe estar entre 1 y 100.')
      return
    }
    if (sumaActual + pesoNum > 100) {
      setError(`Te pasarías de 100%. Te queda ${restante}% disponible en este módulo.`)
      return
    }

    setGuardando(true)
    setError(null)
    const hoyVE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' })
    const { error: err } = await createClient()
      .from('manual_exam_definitions')
      .insert({
        cohort_id: cohortId,
        module_id: moduleId,
        title: titulo.trim(),
        kind: tipo,
        weight_pct: pesoNum,
        scale_max: escalaNum,
        passing_min: Math.round(escalaNum * 0.6),
        exam_date: hoyVE,
      } as never)

    setGuardando(false)
    if (err) {
      setError(err.message)
      return
    }
    setTitulo('')
    onCreada()
    onCerrar()
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      onClick={onCerrar}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border border-white/15 bg-zr-surface p-6 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zr-blue-mid">Nueva columna en la tabla</p>
            <h2 className="text-lg font-bold text-zr-text">Agregar evaluación</h2>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zr-text-muted hover:bg-white/10"
          >
            <IconoCerrar size={18} />
          </button>
        </div>

        <p className="mt-2 text-xs text-zr-text-muted">
          Peso acumulado en este módulo: <b className="cifra text-zr-text">{sumaActual}% / 100%</b> (disponible: <b className="cifra text-zr-blue-light">{restante}%</b>)
        </p>

        <form onSubmit={guardar} className="mt-4 space-y-4">
          <div>
            <label htmlFor="ev-titulo" className="mb-1.5 block text-xs font-semibold text-zr-text-muted">
              Nombre de la evaluación
            </label>
            <input
              id="ev-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: Práctica de diagnóstico"
              className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text outline-none focus:border-zr-blue"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-3 sm:col-span-1">
              <label htmlFor="ev-tipo" className="mb-1.5 block text-xs font-semibold text-zr-text-muted">Tipo</label>
              <select
                id="ev-tipo"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-2.5 text-sm text-zr-text outline-none focus:border-zr-blue"
              >
                {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ev-peso" className="mb-1.5 block text-xs font-semibold text-zr-text-muted">Peso (%)</label>
              <input
                id="ev-peso"
                type="number"
                min={1}
                max={restante || 100}
                value={peso}
                onChange={(e) => setPeso(e.target.value)}
                className="cifra min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3 text-sm text-zr-text outline-none focus:border-zr-blue"
                required
              />
            </div>
            <div>
              <label htmlFor="ev-escala" className="mb-1.5 block text-xs font-semibold text-zr-text-muted">Escala</label>
              <input
                id="ev-escala"
                type="number"
                min={1}
                max={100}
                value={escala}
                onChange={(e) => setEscala(e.target.value)}
                className="cifra min-h-11 w-full rounded-xl border border-zr-border bg-zr-bg px-3 text-sm text-zr-text outline-none focus:border-zr-blue"
                required
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-zr-error">{error}</p>}

          <button
            type="submit"
            disabled={guardando || restante <= 0}
            className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white disabled:opacity-40"
          >
            {guardando ? 'Agregando…' : 'Agregar columna a la tabla'}
          </button>
        </form>
      </div>
    </div>
  )
}
