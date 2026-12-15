'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Seccion, Regla } from '@/components/ui/Editorial'
import { BloqueCuenta } from '@/components/ui/BloqueCuenta'
import { BotonActivarPush } from '@/components/ui/BotonActivarPush'
import { BotonComoUsarApp } from '@/components/ui/BotonComoUsarApp'
import { FotoPerfil } from '@/components/ui/FotoPerfil'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { IconoBirrete, IconoCheck, IconoCarnet } from '@/components/ui/Iconos'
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
  const [tab, setTab] = useState<'logros' | 'carnet'>('logros')
  const [carnetGirado, setCarnetGirado] = useState(false)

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

  const logros = [
    { id: 'activo', titulo: 'Estudiante Activo', desc: 'Perfil verificado', desbloqueado: true },
    { id: 'carnet', titulo: 'Carnet Digital', desc: perfil.codigoCarnet ?? 'Emitido', desbloqueado: Boolean(perfil.codigoCarnet) },
    { id: 'modulo', titulo: 'En Curso', desc: perfil.modulo ?? 'Módulo asignado', desbloqueado: Boolean(perfil.modulo) },
  ]

  return (
    <div className="space-y-9 px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      {/* Cabecera estilo red social (TikTok / Instagram) */}
      <header className="animate-rise flex flex-col items-center text-center">
        <FotoPerfil uid={perfil.uid} rutaInicial={perfil.avatarPath} />
        <h1 className="zr-display mt-3 text-2xl text-zr-text">{perfil.fullName}</h1>
        <p className="cifra mt-0.5 text-xs text-zr-text-muted">@{perfil.cedula}</p>
        <p className="mt-1 text-xs font-medium text-zr-blue-mid">{perfil.cohorte}</p>

        <div className="mt-5 grid w-full max-w-xs grid-cols-3 gap-2 rounded-2xl border border-zr-border bg-zr-surface/60 py-3">
          <div>
            <p className="cifra text-base font-bold text-zr-text">{logros.filter((l) => l.desbloqueado).length}</p>
            <p className="text-[11px] text-zr-text-muted">Logros</p>
          </div>
          <div className="border-x border-zr-border">
            <p className="truncate px-1 text-sm font-bold text-zr-text">{perfil.modulo ? 'En curso' : '—'}</p>
            <p className="text-[11px] text-zr-text-muted">Módulo</p>
          </div>
          <div>
            <p className="text-sm font-bold text-zr-success">Activo</p>
            <p className="text-[11px] text-zr-text-muted">Estado</p>
          </div>
        </div>
      </header>

      <ToggleSwitch
        opciones={[
          { id: 'logros', label: 'Logros', badge: logros.filter((l) => l.desbloqueado).length },
          { id: 'carnet', label: 'Carnet Digital' },
        ]}
        valor={tab}
        onChange={setTab}
      />

      {tab === 'logros' ? (
        <section className="grid grid-cols-3 gap-2.5 animate-rise">
          {logros.map((l) => (
            <div
              key={l.id}
              className={`flex aspect-square flex-col items-center justify-center rounded-2xl border p-2.5 text-center transition-all ${
                l.desbloqueado
                  ? 'border-zr-blue/40 bg-zr-blue/12 text-zr-text'
                  : 'border-zr-border bg-zr-surface/40 text-zr-text-muted opacity-50'
              }`}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-zr-blue/20 text-zr-blue-light">
                {l.id === 'carnet' ? <IconoCarnet size={18} /> : l.id === 'modulo' ? <IconoBirrete size={18} /> : <IconoCheck size={18} />}
              </span>
              <p className="mt-2 text-xs font-bold leading-tight">{l.titulo}</p>
              <p className="mt-0.5 line-clamp-1 text-[10px] text-zr-text-muted">{l.desc}</p>
            </div>
          ))}
        </section>
      ) : (
        <section id="tour-carnet" className="space-y-4 animate-rise">
          <div
            onClick={() => setCarnetGirado((g) => !g)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setCarnetGirado((g) => !g) }}
            className="zr-hero cursor-pointer select-none p-5 transition-transform duration-500 active:scale-[0.98]"
          >
            {!carnetGirado ? (
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">ZR Mecademy · Carnet</p>
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    Toca para girar ↻
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-lg font-bold text-white">{perfil.fullName}</p>
                  <p className="cifra mt-0.5 text-xs text-white/70">{perfil.cedula}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                  <span className="text-white/60">Código</span>
                  <span className="cifra font-bold text-white">{perfil.codigoCarnet ?? '—'}</span>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">Datos académicos</p>
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    Volver ↻
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    ['Sede', perfil.sede],
                    ['Turno', perfil.turno],
                    ['Módulo', perfil.modulo ?? 'Sin asignar'],
                    ['Programa', perfil.cohorte],
                  ].map(([etiqueta, valor]) => (
                    <div key={etiqueta} className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">{etiqueta}</p>
                      <p className="truncate text-xs font-semibold text-white">{valor}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-zr-text-muted">
              Marca asistencia escaneando el QR en pantalla (Inicio → Tomar asistencia).
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="shrink-0 rounded-xl border border-zr-border px-3.5 py-2 text-xs font-bold text-zr-text hover:border-zr-blue"
            >
              Guardar / Imprimir
            </button>
          </div>
        </section>
      )}

      <Regla delay={60} />

      {/* 02 — CUENTA */}
      <Seccion numero={1} titulo="Cuenta" delay={200}>
        <BloqueCuenta
          nombre={perfil.fullName}
          cedula={perfil.cedula}
          rol="estudiante"
          correo={perfil.contactEmail}
          onActualizado={(d) => setPerfil((p) => p && { ...p, fullName: d.nombre, contactEmail: d.correo })}
        />
        <BotonActivarPush />
      </Seccion>

      {/* 03 — AYUDA */}
      <Seccion numero={2} titulo="Ayuda" delay={240}>
        <BotonComoUsarApp inicioDelRol="/" />
      </Seccion>
    </div>
  )
}
