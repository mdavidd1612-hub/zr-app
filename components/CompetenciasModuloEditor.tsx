'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Competencia {
  id: string
  titulo: string
  semana: number | null
}

/**
 * Editor de competencias por nombre de módulo (actualiza los módulos con ese
 * nombre, igual que el resto de /modulos). Solo Dirección y Super Admin.
 */
export function CompetenciasModuloEditor({ nombreModulo }: { nombreModulo: string }) {
  const [lista, setLista] = useState<Competencia[]>([])
  const [titulo, setTitulo] = useState('')
  const [semana, setSemana] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  async function cargar() {
    const supabase = createClient()
    const { data: mods } = await supabase.from('modules').select('id').eq('name', nombreModulo).limit(1)
    const modId = mods?.[0]?.id
    if (!modId) { setCargando(false); return }
    const { data } = await supabase
      .from('module_competencies' as never)
      .select('id, titulo, semana')
      .eq('module_id', modId)
      .order('orden')
      .order('created_at')
    setLista((data ?? []) as unknown as Competencia[])
    setCargando(false)
  }

  useEffect(() => { void cargar() }, [nombreModulo])

  async function agregar() {
    if (!titulo.trim()) return
    setGuardando(true)
    const supabase = createClient()
    const { data: mods } = await supabase.from('modules').select('id').eq('name', nombreModulo)
    const ids = (mods ?? []).map((m) => m.id)
    const sem = semana.trim() ? Math.max(1, Number(semana)) : null
    await Promise.all(
      ids.map((id) =>
        supabase.from('module_competencies' as never).insert({
          module_id: id,
          titulo: titulo.trim(),
          semana: sem,
          orden: lista.length,
        } as never),
      ),
    )
    setTitulo('')
    setSemana('')
    setGuardando(false)
    await cargar()
  }

  async function quitar(compTitulo: string) {
    const supabase = createClient()
    const { data: mods } = await supabase.from('modules').select('id').eq('name', nombreModulo)
    const ids = (mods ?? []).map((m) => m.id)
    if (ids.length === 0) return
    await supabase.from('module_competencies' as never).delete().in('module_id', ids).eq('titulo', compTitulo)
    await cargar()
  }

  return (
    <div className="space-y-3 rounded-xl border border-zr-border/70 bg-zr-bg/50 p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-zr-text-muted">
        Competencias del módulo (se desbloquean al aprobar o pasar su semana)
      </p>
      {cargando ? (
        <p className="text-xs text-zr-text-muted">Cargando competencias…</p>
      ) : lista.length === 0 ? (
        <p className="text-xs text-zr-text-muted">Sin competencias registradas todavía.</p>
      ) : (
        <ul className="space-y-1.5">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-zr-border/60 bg-zr-surface/50 px-3 py-1.5 text-xs">
              <span className="min-w-0 flex-1 break-words font-medium text-zr-text">
                {c.titulo}
                {c.semana ? <span className="ml-2 text-zr-blue-mid">· Semana {c.semana}</span> : null}
              </span>
              <button
                type="button"
                onClick={() => quitar(c.titulo)}
                aria-label={`Quitar competencia ${c.titulo}`}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-base font-bold text-zr-error hover:bg-zr-error/10"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ej. Uso de multímetro automotriz"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-zr-border bg-zr-bg px-3 text-xs text-zr-text"
        />
        <input
          type="number"
          min={1}
          max={20}
          value={semana}
          onChange={(e) => setSemana(e.target.value)}
          placeholder="Sem. (opc)"
          className="min-h-11 w-24 shrink-0 rounded-lg border border-zr-border bg-zr-bg px-2.5 text-xs text-zr-text"
        />
        <button
          type="button"
          disabled={!titulo.trim() || guardando}
          onClick={agregar}
          className="min-h-11 shrink-0 rounded-lg bg-zr-blue px-3.5 text-xs font-bold text-white disabled:opacity-40"
        >
          + Agregar
        </button>
      </div>
    </div>
  )
}
