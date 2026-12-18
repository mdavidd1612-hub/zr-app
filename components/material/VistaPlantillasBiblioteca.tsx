'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { IconoBirrete } from '@/components/ui/Iconos'

interface Plantilla {
  id: string
  title: string
  created_at: string
  created_by: string | null
  creadorNombre?: string
  usos: {
    used_at: string
    usuarioNombre: string
    cohorteNombre: string | null
    moduloNombre: string | null
  }[]
}

export function VistaPlantillasBiblioteca({ moduloFiltroId }: { moduloFiltroId?: string }) {
  const [plantillas, setPlantillas] = useState<Plantilla[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let vigente = true
    async function cargar() {
      const supabase = createClient()
      const { data: tplData } = await supabase
        .from('unit_templates' as never)
        .select('id, title, created_at, created_by')
        .order('created_at', { ascending: false })

      const filas = (tplData ?? []) as unknown as {
        id: string
        title: string
        created_at: string
        created_by: string | null
      }[]

      const creadorIds = Array.from(new Set(filas.map((f) => f.created_by).filter((x): x is string => Boolean(x))))
      const { data: perfiles } = creadorIds.length
        ? await supabase.from('profiles').select('id, full_name').in('id', creadorIds)
        : { data: [] as { id: string; full_name: string }[] }
      const mapaNombres = new Map((perfiles ?? []).map((p) => [p.id, p.full_name]))

      // Trazabilidad opcional (migración 251); si aún no está aplicada, no rompe la pantalla.
      let mapaUsos = new Map<string, Plantilla['usos']>()
      try {
        let qUsos = supabase
          .from('unit_template_uses' as never)
          .select('template_id, used_at, used_by, cohort_id, module_id, profiles:used_by(full_name), cohorts(name), modules(name)')
          .order('used_at', { ascending: false })
        if (moduloFiltroId) qUsos = qUsos.eq('module_id', moduloFiltroId)
        const { data: usosData, error: errUsos } = await qUsos
        if (!errUsos && usosData) {
          type UsoRow = {
            template_id: string
            used_at: string
            profiles: { full_name: string } | null
            cohorts: { name: string } | null
            modules: { name: string } | null
          }
          mapaUsos = new Map()
          for (const u of usosData as unknown as UsoRow[]) {
            const lista = mapaUsos.get(u.template_id) ?? []
            lista.push({
              used_at: u.used_at,
              usuarioNombre: u.profiles?.full_name ?? 'Docente',
              cohorteNombre: u.cohorts?.name ?? null,
              moduloNombre: u.modules?.name ?? null,
            })
            mapaUsos.set(u.template_id, lista)
          }
        }
      } catch {
        // Migración 251 aún pendiente en BD: se muestran las plantillas sin historial de uso.
      }

      if (!vigente) return
      setPlantillas(
        filas.map((f) => ({
          ...f,
          creadorNombre: f.created_by ? mapaNombres.get(f.created_by) ?? 'Docente' : 'Sistema',
          usos: mapaUsos.get(f.id) ?? [],
        })),
      )
      setCargando(false)
    }
    void cargar()
    return () => { vigente = false }
  }, [moduloFiltroId])

  if (cargando) {
    return <p className="py-8 text-center text-sm text-zr-text-muted">Cargando plantillas de unidades…</p>
  }

  if (plantillas.length === 0) {
    return (
      <EstadoVacio
        Icono={IconoBirrete}
        titulo="Sin plantillas guardadas"
        explicacion="Cuando un profesor guarde una unidad como plantilla, aparecerá aquí para reutilizarla en otros módulos."
      />
    )
  }

  return (
    <div className="space-y-3">
      {plantillas.map((p) => (
        <div key={p.id} className="zr-card space-y-2.5 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="break-words text-base font-bold text-zr-text">{p.title}</p>
              <p className="mt-0.5 text-xs text-zr-text-muted">
                Creada por <b className="text-zr-text">{p.creadorNombre}</b> ·{' '}
                {new Date(p.created_at).toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Caracas' })}
              </p>
            </div>
            <span className="cifra shrink-0 rounded-full border border-zr-blue/30 bg-zr-blue/10 px-3 py-1 text-xs font-bold text-zr-blue-light">
              {p.usos.length} {p.usos.length === 1 ? 'uso' : 'usos'}
            </span>
          </div>

          {p.usos.length > 0 && (
            <div className="space-y-1 border-t border-zr-border/60 pt-2.5 text-xs text-zr-text-muted">
              {p.usos.slice(0, 3).map((u, idx) => (
                <p key={idx} className="break-words">
                  Usada por <b className="text-zr-text">{u.usuarioNombre}</b>
                  {u.cohorteNombre ? ` en ${u.cohorteNombre}` : ''}
                  {u.moduloNombre ? ` (${u.moduloNombre})` : ''} ·{' '}
                  {new Date(u.used_at).toLocaleDateString('es-VE', { day: 'numeric', month: 'short', timeZone: 'America/Caracas' })}
                </p>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
