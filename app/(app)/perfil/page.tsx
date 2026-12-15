'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Seccion, Regla } from '@/components/ui/Editorial'
import { BloqueCuenta } from '@/components/ui/BloqueCuenta'
import { BotonActivarPush } from '@/components/ui/BotonActivarPush'
import { BotonComoUsarApp } from '@/components/ui/BotonComoUsarApp'
import { LogrosCompetencias } from '@/components/LogrosCompetencias'
import { FotoPerfil } from '@/components/ui/FotoPerfil'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { useEsqueletoVisible } from '@/lib/useEsqueletoVisible'

interface Perfil {
  uid: string
  fullName: string
  cedula: string
  contactEmail: string | null
  cohorte: string
  sede: string
  turno: string
  codigoCarnet: string | null
  modulo: string | null
  avatarPath: string | null
  rol: string
}

const SEDE_DEFECTO = 'Sede principal'
const TURNO_DEFECTO = 'Sábado · 8:00 am'

export default function PerfilEstudiante() {
  const router = useRouter()
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    async function cargar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      const [{ data: prof }, { data: est }] = await Promise.all([
        supabase.from('profiles').select('full_name, cedula, contact_email, avatar_url, role').eq('id', user.id).single(),
        supabase
          .from('students')
          .select('student_code, cohorts(name, location, schedule, modules(name))')
          .eq('id', user.id)
          .single(),
      ])

      const estData = est as unknown as {
        student_code: string | null
        cohorts: { name: string; location: string | null; schedule: string | null; modules: { name: string } | null } | null
      } | null

      if (prof) {
        setPerfil({
          uid: user.id,
          fullName: prof.full_name,
          cedula: prof.cedula,
          contactEmail: prof.contact_email,
          cohorte: estData?.cohorts?.name ?? 'Sin programa asignado',
          sede: estData?.cohorts?.location || SEDE_DEFECTO,
          turno: estData?.cohorts?.schedule || TURNO_DEFECTO,
          codigoCarnet: estData?.student_code ?? null,
          modulo: estData?.cohorts?.modules?.name ?? null,
          avatarPath: prof.avatar_url,
          rol: prof.role,
        })
      }

      setCargando(false)
    }

    cargar()
  }, [router])

  const mostrarEsqueleto = useEsqueletoVisible(cargando)
  if (mostrarEsqueleto || !perfil) {
    return (
      <PantallaEsqueleto />
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <header className="animate-rise">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
          Mi carnet
        </p>
        <h1 className="zr-display mt-3 text-4xl text-zr-text">{perfil.fullName}</h1>
      </header>

      <Regla delay={60} />

      {/* 01 — CARNET */}
      <Seccion numero={1} titulo="Carnet digital" delay={120}>
        <div id="tour-carnet" className="zr-hero p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">ZR Mecademy</p>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-white/70">
              Activo
            </span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-white">{perfil.fullName}</p>
              <p className="mt-0.5 text-xs tabular-nums text-white/60">{perfil.cedula}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/10 pt-3">
            {[
              ['Código', perfil.codigoCarnet ?? '—'],
              ['Sede', perfil.sede],
              ['Turno', perfil.turno],
              ['Módulo', perfil.modulo ?? 'Sin asignar'],
            ].map(([etiqueta, valor]) => (
              <div key={etiqueta} className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/40">{etiqueta}</p>
                <p className="truncate text-xs font-semibold text-white/90">{valor}</p>
              </div>
            ))}
          </div>

        </div>

        {/* El carnet no lleva QR (decisión del coordinador, 21-nov-2026): la asistencia
            se marca escaneando el QR que muestra administración en pantalla. */}
        <p className="text-sm text-zr-text-muted">
          Al llegar, marca tu asistencia escaneando el código que muestra administración en pantalla (Inicio → Tomar asistencia).
        </p>
      </Seccion>

      {/* 02 — CUENTA */}
      <Seccion numero={2} titulo="Cuenta" delay={200}>
        <FotoPerfil uid={perfil.uid} rutaInicial={perfil.avatarPath} />
        <BloqueCuenta
          nombre={perfil.fullName}
          cedula={perfil.cedula}
          rol="estudiante"
          correo={perfil.contactEmail}
          onActualizado={(d) => setPerfil((p) => p && { ...p, fullName: d.nombre, contactEmail: d.correo })}
        />
        <p className="text-xs text-zr-text-muted">{perfil.cohorte}</p>
        <BotonActivarPush />
      </Seccion>

      {/* 03 — AYUDA (pedido explícito del coordinador, oct. 2026): vuelve a
          mostrar el recorrido guiado completo, por si alguien quiere
          repasarlo o se lo perdió. */}
      <LogrosCompetencias studentId={perfil.uid} />

      <Seccion numero={3} titulo="Ayuda" delay={240}>
        <BotonComoUsarApp inicioDelRol="/" />
      </Seccion>
    </div>
  )
}
