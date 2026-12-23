'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Regla } from '@/components/ui/Editorial'
import { SelectorCedula } from '@/components/ui/SelectorCedula'
import { SelectorCohorte, type OpcionCohorte } from '@/components/ui/SelectorCohorte'
import { esMenorDeEdad } from '@/lib/auth-helpers'
import { nombreCompletoValido, telefonoVenezolanoValido } from '@/lib/validators'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { IconoCheck } from '@/components/ui/Iconos'

/**
 * Formulario de inscripción compartido entre /(vendedor)/carga-ventas y /(admin)/inscribir.
 * Organizado en un asistente claro de 2 pasos (con grilla de 2 columnas en PC
 * y botones grandes en teléfono) para evitar formularios largos e intimidantes.
 */
export function FormularioInscripcion({ sobretitulo }: { sobretitulo: string }) {
  const [cohortes, setCohortes] = useState<OpcionCohorte[]>([])
  const [paso, setPaso] = useState<1 | 2>(1)

  const [nombre, setNombre] = useState('')
  const [cedula, setCedula] = useState('V-')
  const [fechaNacimiento, setFechaNacimiento] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [telefonoEmergencia, setTelefonoEmergencia] = useState('')
  const [direccion, setDireccion] = useState('')
  const [cohorteId, setCohorteId] = useState('')

  const [repNombre, setRepNombre] = useState('')
  const [repCedula, setRepCedula] = useState('V-')
  const [repTelefono, setRepTelefono] = useState('')
  const [repCorreo, setRepCorreo] = useState('')
  const [repParentesco, setRepParentesco] = useState('')
  const [repEdad, setRepEdad] = useState('')
  const [repNacionalidad, setRepNacionalidad] = useState('')
  const [repProfesion, setRepProfesion] = useState('')

  const [enviando, setEnviando] = useState(false)
  const [erroresServidor, setErroresServidor] = useState<{ fila: number; motivo: string }[]>([])
  const [exito, setExito] = useState<string | null>(null)

  useEffect(() => {
    createClient()
      .from('cohorts')
      .select('id, name, sede, turno')
      .eq('status', 'activa')
      .then(({ data }) => {
        setCohortes(
          ordenarCohortesPorPrioridad(data ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            sede: c.sede,
            turno: c.turno,
          })),
        )
      })
  }, [])

  const esMenor = fechaNacimiento ? esMenorDeEdad(new Date(fechaNacimiento)) : false

  function limpiar() {
    setNombre('')
    setCedula('V-')
    setFechaNacimiento('')
    setCorreo('')
    setTelefono('')
    setTelefonoEmergencia('')
    setDireccion('')
    setCohorteId('')
    setRepNombre('')
    setRepCedula('V-')
    setRepTelefono('')
    setRepCorreo('')
    setRepParentesco('')
    setRepEdad('')
    setRepNacionalidad('')
    setRepProfesion('')
    setPaso(1)
  }

  async function inscribir() {
    setEnviando(true)
    setErroresServidor([])
    setExito(null)

    const { data, error } = await createClient().functions.invoke('create-student', {
      body: {
        estudiantes: [
          {
            nombreCompleto: nombre,
            cedula: cedula.trim().toUpperCase(),
            fechaNacimiento,
            correoContacto: correo,
            telefono: telefono || undefined,
            telefonoEmergencia: esMenor ? (telefonoEmergencia || undefined) : undefined,
            direccion: direccion || undefined,
            cohorteId,
            representante: esMenor
              ? {
                  nombre: repNombre || undefined,
                  cedula: repCedula.trim() !== 'V-' ? repCedula.trim().toUpperCase() : undefined,
                  telefono: repTelefono || undefined,
                  correo: repCorreo || undefined,
                  parentesco: repParentesco || undefined,
                  edad: repEdad ? Number(repEdad) : undefined,
                  nacionalidad: repNacionalidad || undefined,
                  profesion: repProfesion || undefined,
                }
              : undefined,
          },
        ],
      },
    })

    if (error) {
      const contexto = (error as { context?: { json?: () => Promise<unknown> } }).context
      if (contexto?.json) {
        const cuerpo = (await contexto.json()) as {
          error?: { message: string; errores?: { fila: number; motivo: string }[] }
        }
        setErroresServidor(
          cuerpo.error?.errores ?? [{ fila: 1, motivo: cuerpo.error?.message ?? 'Error desconocido' }],
        )
      } else {
        setErroresServidor([{ fila: 1, motivo: 'No se pudo inscribir. Revisa tu conexión.' }])
      }
      setEnviando(false)
      return
    }

    const codigo = (data as { creados?: { studentCode: string }[] } | null)?.creados?.[0]?.studentCode
    setExito(
      `Inscripción creada para ${nombre}. Cédula ${cedula.trim().toUpperCase()} · código/contraseña de su carnet: ${
        codigo ?? '—'
      }. Anótalo en la planilla física.`,
    )
    setEnviando(false)
    limpiar()
  }

  const paso1Listo = Boolean(
    nombre.trim() && cedula.trim() !== 'V-' && fechaNacimiento && cohorteId,
  )
  const completo = Boolean(
    paso1Listo && correo.trim() && telefono.trim() && (!esMenor || telefonoEmergencia.trim()),
  )

  const avisoNombre =
    nombre.trim() && !nombreCompletoValido(nombre)
      ? 'Escríbelo completo, como en la cédula, sin abreviar (ej. "María González", no "Ma. González").'
      : null

  const avisoTelefono =
    telefono.trim() && !telefonoVenezolanoValido(telefono)
      ? 'Verifica el formato: 0412-1234567.'
      : null

  const cohorteElegida = cohortes.find((c) => c.id === cohorteId)

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-5 pb-16 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <Encabezado
        sobretitulo={sobretitulo}
        titulo="Inscribir estudiante"
        descripcion="Completa el registro en 2 pasos cortos para generar su carnet y contraseña inicial."
      />

      <Regla delay={60} />

      {exito && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 p-4 text-sm font-semibold text-emerald-200">
          <IconoCheck size={20} className="mt-0.5 shrink-0 text-emerald-400" />
          <p>{exito}</p>
        </div>
      )}

      {erroresServidor.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-zr-error/35 bg-zr-error/12 p-4">
          <p className="text-sm font-bold text-zr-error">No se pudo inscribir:</p>
          <ul className="space-y-1">
            {erroresServidor.map((e, i) => (
              <li key={i} className="text-xs font-medium text-zr-error">
                {e.motivo}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Barra visual de 2 pasos */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-zr-border bg-zr-bg/75 p-1.5 text-center text-xs font-bold">
        <button
          type="button"
          onClick={() => setPaso(1)}
          className={`min-h-11 rounded-xl px-3 transition-all ${
            paso === 1
              ? 'bg-zr-blue text-white shadow-sm'
              : 'bg-zr-blue/15 text-zr-blue-mid hover:bg-zr-blue/25'
          }`}
        >
          1 · Estudiante y programa
        </button>
        <button
          type="button"
          onClick={() => {
            if (paso1Listo) setPaso(2)
          }}
          disabled={!paso1Listo}
          className={`min-h-11 rounded-xl px-3 transition-all disabled:opacity-40 ${
            paso === 2 ? 'bg-zr-blue text-white shadow-sm' : 'text-zr-text-muted hover:text-zr-text'
          }`}
        >
          2 · Contacto{esMenor ? ', representante' : ''} y confirmar
        </button>
      </div>

      {paso === 1 ? (
        <div className="zr-card space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Campo
                etiqueta="Nombre y apellido completo"
                valor={nombre}
                onChange={setNombre}
                placeholder="Como aparece en la cédula"
              />
              {avisoNombre && <p className="mt-1.5 text-xs text-zr-warning">{avisoNombre}</p>}
            </div>

            <div>
              <SelectorCedula etiqueta="Cédula de identidad" value={cedula} onChange={setCedula} required />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
                Fecha de nacimiento
              </label>
              <input
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text focus:border-zr-blue focus:outline-none"
              />
              {esMenor && (
                <p className="mt-1 text-[11px] font-semibold text-zr-warning">
                  Menor de edad detectado: en el siguiente paso pediremos un 2.º teléfono de contacto.
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <SelectorCohorte opciones={cohortes} valor={cohorteId} onChange={setCohorteId} />
            </div>
          </div>

          <button
            type="button"
            disabled={!paso1Listo}
            onClick={() => setPaso(2)}
            className="min-h-12 w-full rounded-xl bg-zr-blue text-sm font-bold text-white shadow-md shadow-zr-blue/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continuar al paso 2 ›
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Resumen compacto del paso 1 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zr-border bg-zr-surface/60 px-4 py-3 text-xs">
            <div>
              <span className="font-bold text-zr-text">{nombre}</span>{' '}
              <span className="text-zr-text-muted">({cedula})</span>
              {cohorteElegida && (
                <span className="ml-2 rounded-full bg-zr-blue/15 px-2.5 py-0.5 font-bold text-zr-blue-mid">
                  {cohorteElegida.name}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPaso(1)}
              className="font-bold text-zr-blue-mid hover:underline"
            >
              Editar paso 1
            </button>
          </div>

          <div className="zr-card space-y-4 p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-zr-blue-mid">
              Contacto y ubicación
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Campo
                  etiqueta="Teléfono principal (WhatsApp)"
                  valor={telefono}
                  onChange={setTelefono}
                  placeholder="0412-1234567"
                />
                {avisoTelefono && <p className="mt-1 text-xs text-zr-warning">{avisoTelefono}</p>}
              </div>

              <Campo
                etiqueta="Correo electrónico"
                valor={correo}
                onChange={setCorreo}
                placeholder="correo@ejemplo.com"
                type="email"
              />

              {esMenor && (
                <div className="sm:col-span-2">
                  <Campo
                    etiqueta="Segundo teléfono de contacto (obligatorio por ser menor)"
                    valor={telefonoEmergencia}
                    onChange={setTelefonoEmergencia}
                    placeholder="0414-1234567"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <Campo
                  etiqueta="Dirección de habitación (opcional, para la planilla)"
                  valor={direccion}
                  onChange={setDireccion}
                  placeholder="Ciudad, municipio o urbanización"
                />
              </div>
            </div>
          </div>

          {esMenor && (
            <details className="zr-card overflow-hidden p-5" open>
              <summary className="cursor-pointer text-sm font-bold text-zr-text">
                Datos del representante para la planilla física (opcional hoy)
              </summary>
              <p className="mt-1 text-xs text-zr-text-muted">
                Puedes llenar lo que traiga hoy y completar el resto antes de imprimir la firma.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Campo etiqueta="Nombre del representante" valor={repNombre} onChange={setRepNombre} placeholder="" />
                <SelectorCedula etiqueta="Cédula del representante" value={repCedula} onChange={setRepCedula} />
                <Campo etiqueta="Parentesco" valor={repParentesco} onChange={setRepParentesco} placeholder="Madre, padre, tío…" />
                <Campo etiqueta="Teléfono representante" valor={repTelefono} onChange={setRepTelefono} placeholder="0412-..." />
                <Campo etiqueta="Edad" valor={repEdad} onChange={setRepEdad} placeholder="" type="number" />
                <Campo etiqueta="Nacionalidad" valor={repNacionalidad} onChange={setRepNacionalidad} placeholder="Venezolana" />
                <Campo etiqueta="Profesión u ocupación" valor={repProfesion} onChange={setRepProfesion} placeholder="" />
                <Campo etiqueta="Correo representante" valor={repCorreo} onChange={setRepCorreo} placeholder="" type="email" />
              </div>
            </details>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPaso(1)}
              className="min-h-13 rounded-xl border border-zr-border px-5 text-sm font-bold text-zr-text"
            >
              ‹ Atrás
            </button>
            <button
              type="button"
              onClick={() => void inscribir()}
              disabled={!completo || enviando}
              className="min-h-13 flex-1 rounded-xl bg-zr-blue text-sm font-bold text-white shadow-lg shadow-zr-blue/25 disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
            >
              {enviando ? 'Creando cuenta y carnet…' : 'Confirmar e inscribir estudiante'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Campo({
  etiqueta,
  valor,
  onChange,
  placeholder,
  type = 'text',
}: {
  etiqueta: string
  valor: string
  onChange: (v: string) => void
  placeholder: string
  type?: string
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-zr-text-muted">
        {etiqueta}
      </label>
      <input
        type={type}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-12 w-full rounded-xl border border-zr-border bg-zr-bg px-3.5 text-sm text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
      />
    </div>
  )
}
