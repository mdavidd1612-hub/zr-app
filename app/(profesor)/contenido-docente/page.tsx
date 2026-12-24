'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { siguienteOrdenUnidad } from '@/lib/unidad-orden'
import { cohorteParaModulo } from '@/lib/cohorte-unidad'
import { Encabezado, Regla, Seccion, Etiqueta } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { prepararArchivo, subirAlBucket, leerMaxTamanoMB } from '@/lib/subida'
import { extraerTextoLigero } from '@/lib/extraer-texto'
import { EtiquetaTipoArchivo } from '@/components/ui/EtiquetaTipoArchivo'
import {
  ACCEPT_MATERIAL, MENSAJE_FORMATOS, nombreDescarga, rutaDeStorage, tipoDeArchivo, mimeDeArchivo, enlaceWebValido, type TipoMaterial,
} from '@/lib/material'
import { VisorMaterial } from '@/components/ui/VisorMaterial'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { ContextoDocente, type ContextoSel } from '@/components/ui/ContextoDocente'
import { IconoCerrar, IconoDescargar, IconoChevron, IconoDocumento } from '@/components/ui/Iconos'

/**
 * T-401 · Subida de material de estudio por el profesor.
 *
 * PDF o PowerPoint. El archivo va al bucket privado 'contenido'; la fila en
 * content_items es lo que decide si el estudiante lo ve — is_published en
 * falso lo deja como borrador aunque el archivo ya esté subido.
 */

interface Material {
  id: string
  titulo: string
  modulo: string
  semana: number | null
  publicado: boolean
  visibleDesde: string | null
  tamañoKB: number | null
  rutaStorage: string | null
  nombreOriginal: string | null
  tipo: string
  estadoAprobacion: 'aprobado' | 'pendiente' | 'rechazado'
  mensajeRevision: string | null
  permitirDescarga: boolean
}

function ContenidoInterno({ ctx, unitId }: { ctx: ContextoSel; unitId: string | null }) {
  const router = useRouter()
  const [materiales, setMateriales] = useState<Material[]>([])
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  const [subiendo, setSubiendo] = useState(false)
  // Solo se dice «Comprimiendo» si el archivo pasa del límite de peso (config).
  const [comprimiendo, setComprimiendo] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [titulo, setTitulo] = useState('')
  const [descripcionMat, setDescripcionMat] = useState('')
  const [moduloId, setModuloId] = useState('')
  const [semana, setSemana] = useState<number | ''>('')
  // Pedido del coordinador (16-nov-2026): marcarlo obligatorio desde aquí mismo
  // y guardar los datos como plantilla para reusarlos.
  const [obligatorio, setObligatorio] = useState(false)
  const [permitirDescarga, setPermitirDescarga] = useState(false)
  const [actualizandoDescargaId, setActualizandoDescargaId] = useState<string | null>(null)
  const [guardarPlantilla, setGuardarPlantilla] = useState(false)
  const [plantillasMat, setPlantillasMat] = useState<{ id: string; title: string; payload: { titulo?: string; descripcion?: string; obligatorio?: boolean } }[]>([])
  const [esAcademico, setEsAcademico] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.from('material_templates' as never).select('id, title, payload').order('updated_at', { ascending: false })
      .then(({ data }) => setPlantillasMat((data ?? []) as never))
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data: pf } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      setEsAcademico(pf?.role === 'direccion_academica' || pf?.role === 'super_admin')
    })
  }, [])

  async function guardarComoPlantilla() {
    if (!guardarPlantilla || !titulo.trim()) return
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const payload = { titulo: titulo.trim(), descripcion: descripcionMat.trim(), obligatorio }
    const { data: ya } = await supabase.from('material_templates' as never).select('id').eq('owner_id', user.id).ilike('title', titulo.trim()).maybeSingle() as { data: { id: string } | null }
    if (ya) await supabase.from('material_templates' as never).update({ payload, updated_at: new Date().toISOString() } as never).eq('id', ya.id)
    else await supabase.from('material_templates' as never).insert({ owner_id: user.id, title: titulo.trim(), payload } as never)
  }
  const [error, setError] = useState<string | null>(null)
  // Video de YouTube (pedido explícito del coordinador, 8-nov-2026): alternativa
  // a subir un archivo -- para videos muy largos/pesados. No pasa por revisión
  // de administración (no hay archivo que revisar, igual que el bloque de texto).
  const [modoYoutube, setModoYoutube] = useState(false)
  const [linkYoutube, setLinkYoutube] = useState('')
  const [subiendoYoutube, setSubiendoYoutube] = useState(false)
  // Resultado de la compresión automática del último archivo subido.
  const [avisoSubida, setAvisoSubida] = useState<string | null>(null)
  // Viene de "+ Subir material nuevo" dentro de una unidad: el formulario se
  // abre solo, no hace falta un clic extra para llegar a lo que ya se pidió.
  const [formAbierto, setFormAbierto] = useState(!!unitId)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace('/login')
        return
      }

      // Ve el material publicado (de administración) y todo lo suyo propio,
      // sea cual sea su estado de aprobación — Fase 0
      // (docs/16_FASE0_PLAN_PROFESOR.md, Sprint E).
      const [{ data: items }] = await Promise.all([
        supabase
          .from('content_items')
          .select('id, title, week_number, is_published, visible_from, size_bytes, storage_path, original_name, type, uploaded_by, approval_status, review_message, allow_download, modules(name, order_index, programs(siglas))')
          .or(`is_published.eq.true,uploaded_by.eq.${user.id}`)
          // Solo el material del programa y módulo elegidos.
          .eq('cohort_id', ctx.cohortId)
          .eq('module_id', ctx.moduleId)
          .order('created_at', { ascending: false }),
      ])
      if (!vigente) return

      const filas = (items ?? []) as unknown as {
        id: string; title: string; week_number: number | null
        is_published: boolean; visible_from: string | null; size_bytes: number | null
        storage_path: string | null; original_name: string | null; type: string; uploaded_by: string | null
        approval_status: 'aprobado' | 'pendiente' | 'rechazado'; review_message: string | null
        allow_download: boolean
        modules: { name: string; order_index: number; programs: { siglas: string | null } | null } | null
      }[]

      setMateriales(
        filas.map((m) => ({
          id: m.id,
          titulo: m.title,
          modulo: m.modules
            ? `${m.modules.programs?.siglas ? `${m.modules.programs.siglas} · ` : ''}Módulo ${m.modules.order_index} · ${m.modules.name}`
            : 'Módulo',
          semana: m.week_number,
          publicado: m.is_published,
          visibleDesde: m.visible_from,
          tamañoKB: m.size_bytes ? Math.round(m.size_bytes / 1024) : null,
          rutaStorage: m.storage_path,
          nombreOriginal: m.original_name,
          tipo: m.type,
          estadoAprobacion: m.approval_status,
          mensajeRevision: m.review_message,
          permitirDescarga: !!m.allow_download,
        })),
      )

      // El destino de la subida es siempre el programa + módulo elegidos.
      setModuloId(`${ctx.cohortId}|${ctx.moduleId}`)
      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [router, version, ctx.cohortId, ctx.moduleId])

  // Desde una unidad manda el módulo de la unidad (no el del selector, que puede
  // ser otro) y la cohorte se saca de las asignaciones reales de quien sube.
  async function destinoDeSubida(supabase: ReturnType<typeof createClient>): Promise<[string, string] | null> {
    if (!unitId) {
      const [c, m] = moduloId.split('|')
      return [c, m]
    }
    const { data: unidad } = await supabase.from('units').select('module_id, cohort_id').eq('id', unitId).maybeSingle()
    if (!unidad) { setError('No se encontró la unidad.'); return null }
    const cohorte = await cohorteParaModulo(supabase, unidad.module_id, unidad.cohort_id)
    if (!cohorte) {
      setError('No tienes este módulo asignado en ninguna cohorte, así que no puedes subir material aquí. Avisa a Dirección Académica.')
      return null
    }
    return [cohorte, unidad.module_id]
  }

  function mensajeDeError(mensaje: string): string {
    return /row-level security/i.test(mensaje)
      ? 'No tienes permiso para subir material en este módulo todavía: se habilita solo cuando el módulo empieza según el calendario de tu cohorte, y debe estar asignado a ti.'
      : mensaje
  }

  async function subir() {
    if (!archivo || !titulo.trim() || !moduloId) return
    const tipo = tipoDeArchivo(archivo)
    if (!tipo) {
      setError(MENSAJE_FORMATOS)
      return
    }

    const supabasePrevio = createClient()

    // Bug real reportado por el coordinador (reunión 31-oct-2026): subir el
    // mismo archivo dos veces a la misma unidad no debe duplicarlo -- se
    // avisa antes de gastar tiempo subiendo (ni se toca el bucket).
    if (unitId) {
      const { data: yaEstan } = await supabasePrevio
        .from('unit_items')
        .select('content_items(original_name)')
        .eq('unit_id', unitId)
        .eq('type', 'material')
      const nombres = (yaEstan ?? [])
        .map((f) => (f.content_items as unknown as { original_name: string | null } | null)?.original_name)
      if (nombres.includes(archivo.name)) {
        setError('Este archivo ya se subió a esta unidad.')
        return
      }
    }

    setSubiendo(true)
    setComprimiendo(false)
    setError(null)
    setAvisoSubida(null)

    try {
      // Si pesa mucho, se comprime solo (lib/comprimir.ts) antes de subir.
      const prep = await prepararArchivo(archivo, () => setComprimiendo(true))
      setComprimiendo(false)
      const aSubir = prep.archivo

      const maxMB = await leerMaxTamanoMB()
      if (aSubir.size > maxMB * 1024 * 1024) {
        setError(`El archivo pesa más de ${maxMB} MB${prep.comprimido ? ' incluso comprimido' : ''}. Comprímelo o súbelo en partes.`)
        return
      }

      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const destino = await destinoDeSubida(supabase)
      if (!destino) return
      const [cohorteSel, moduloSel] = destino
      const ruta = rutaDeStorage(moduloSel, aSubir.name)

      const [textoExtraido, { error: falloSubida }] = await Promise.all([
        extraerTextoLigero(aSubir),
        subirAlBucket(ruta, aSubir),
      ])

      if (falloSubida) {
        setError(`No se pudo subir el archivo: ${mensajeDeError(falloSubida.message)}`)
        return
      }

      // Fase 0 (docs/16_FASE0_PLAN_PROFESOR.md, Sprint E): lo que sube el
      // profesor queda pendiente hasta que administración lo revise (salvo
      // profesor asignado auto-aprobado por trigger en la base, migr. 232).
      // Dirección Académica y super_admin aprueban directo.
      const { data: perfilSube } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      const apruebaSolo = perfilSube?.role === 'direccion_academica' || perfilSube?.role === 'super_admin'

      const { data: nuevoItem, error: falloRegistro } = await supabase.from('content_items').insert({
        module_id: moduloSel,
        cohort_id: cohorteSel,
        week_number: semana === '' ? null : semana,
        title: titulo.trim(),
        description: descripcionMat.trim() || null,
        type: tipo,
        storage_path: ruta,
        original_name: archivo.name,
        mime_type: mimeDeArchivo(aSubir) ?? null,
        size_bytes: aSubir.size,
        extracted_text: textoExtraido,
        uploaded_by: user.id,
        is_published: apruebaSolo,
        approval_status: apruebaSolo ? 'aprobado' : 'pendiente',
        allow_download: permitirDescarga,
      }).select('id').single()

      if (falloRegistro || !nuevoItem) {
        // El archivo ya se subió; se limpia para no dejar huérfanos en el bucket.
        await supabase.storage.from('contenido').remove([ruta])
        setError(falloRegistro ? mensajeDeError(falloRegistro.message) : 'No se pudo registrar el material.')
        return
      }

      if (unitId) {
        const { error: falloEnlace } = await supabase.from('unit_items').insert({
          unit_id: unitId,
          type: 'material',
          order_index: await siguienteOrdenUnidad(supabase, unitId),
          content_item_id: nuevoItem.id,
          required: obligatorio,
        } as never)
        if (falloEnlace) {
          setError(`El archivo se subió pero no se pudo agregar a la unidad: ${falloEnlace.message}`)
          return
        }
        await guardarComoPlantilla()
        router.push(`/unidades-docente/${unitId}`)
        return
      }

      setArchivo(null)
      setTitulo('')
      setDescripcionMat('')
      setSemana('')
      setPermitirDescarga(false)
      setAvisoSubida(prep.mensaje)
      setFormAbierto(false)
      await guardarComoPlantilla()
      setVersion((v) => v + 1)
    } catch {
      setError('No se pudo procesar o subir el archivo. Revisa tu conexión e inténtalo otra vez.')
    } finally {
      setComprimiendo(false)
      setSubiendo(false)
    }
  }

  async function subirYoutube() {
    if (!titulo.trim() || !moduloId) return
    const enlaceValido = enlaceWebValido(linkYoutube.trim())
    if (!enlaceValido) {
      setError('Ese link no es válido. Pega la URL completa (YouTube, Google Drive, Google Fotos u otra página).')
      return
    }
    setSubiendoYoutube(true)
    setError(null)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSubiendoYoutube(false); return }

    const destino = await destinoDeSubida(supabase)
    if (!destino) { setSubiendoYoutube(false); return }
    const [cohorteSel, moduloSel] = destino

    // Sin archivo que revisar (ningún riesgo de contenido subido): se publica
    // directo, igual que el bloque de texto (migración 187).
    const { data: nuevoItem, error: falloRegistro } = await supabase.from('content_items').insert({
      module_id: moduloSel,
      cohort_id: cohorteSel,
      week_number: semana === '' ? null : semana,
      title: titulo.trim(),
      description: descripcionMat.trim() || null,
      type: 'enlace',
      external_url: linkYoutube.trim(),
      uploaded_by: user.id,
      is_published: true,
      approval_status: 'aprobado',
    }).select('id').single()

    if (falloRegistro || !nuevoItem) {
      setError(falloRegistro ? mensajeDeError(falloRegistro.message) : 'No se pudo registrar el video.')
      setSubiendoYoutube(false)
      return
    }

    if (unitId) {
      const { error: falloEnlace } = await supabase.from('unit_items').insert({
        unit_id: unitId,
        type: 'material',
        order_index: await siguienteOrdenUnidad(supabase, unitId),
        content_item_id: nuevoItem.id,
        required: obligatorio,
      } as never)
      if (falloEnlace) {
        setError(`El video se registró pero no se pudo agregar a la unidad: ${falloEnlace.message}`)
        setSubiendoYoutube(false)
        return
      }
      await guardarComoPlantilla()
      router.push(`/unidades-docente/${unitId}`)
      return
    }

    setTitulo('')
    setDescripcionMat('')
    setSemana('')
    setLinkYoutube('')
    setModoYoutube(false)
    setFormAbierto(false)
    await guardarComoPlantilla()
    setSubiendoYoutube(false)
    setVersion((v) => v + 1)
  }

  const [descargando, setDescargando] = useState<string | null>(null)
  const [viendo, setViendo] = useState<Material | null>(null)

  async function alternarPermitirDescarga(m: Material) {
    setActualizandoDescargaId(m.id)
    setError(null)
    const nuevoValor = !m.permitirDescarga
    const { error: err } = await createClient()
      .from('content_items')
      .update({ allow_download: nuevoValor })
      .eq('id', m.id)
    setActualizandoDescargaId(null)
    if (err) {
      setError(mensajeDeError(err.message))
      return
    }
    setMateriales((prev) => prev.map((x) => (x.id === m.id ? { ...x, permitirDescarga: nuevoValor } : x)))
  }

  async function descargar(m: Material) {
    if (!m.rutaStorage) return
    setDescargando(m.id)
    const { data: firmada } = await createClient().storage
      .from('contenido')
      .createSignedUrl(m.rutaStorage, 300, { download: nombreDescarga({ originalName: m.nombreOriginal, titulo: m.titulo, rutaStorage: m.rutaStorage }) })
    setDescargando(null)
    if (!firmada?.signedUrl) {
      setError('No se pudo descargar el archivo. Intenta de nuevo.')
      return
    }
    const a = document.createElement('a')
    a.href = firmada.signedUrl
    a.download = nombreDescarga({ originalName: m.nombreOriginal, titulo: m.titulo, rutaStorage: m.rutaStorage })
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  if (cargando) {
    return (
      <PantallaEsqueleto />
    )
  }

  return (
    <div className="space-y-11 px-5 pb-28 pt-8">
      {/* "Material" ya no es pestaña del menú (pedido del coordinador,
          reunión 31-oct-2026: todo se organiza desde Aula Virtual) -- sin
          esto no había cómo volver. */}
      <BotonVolver href={unitId ? `/unidades-docente/${unitId}` : '/unidades-docente'} />

      <Encabezado
        sobretitulo={`${ctx.cohorteNombre}${ctx.sede ? ` · ${ctx.sede}` : ''} · Módulo ${ctx.moduloOrden}`}
        titulo="Material de estudio"
        descripcion={`${materiales.length} archivo${materiales.length === 1 ? '' : 's'} subido${materiales.length === 1 ? '' : 's'}`}
        accion={(
          <button
            onClick={() => setFormAbierto((f) => !f)}
            className="inline-flex items-center gap-2 rounded-full bg-zr-blue px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-zr-blue-deep"
          >
            {formAbierto ? <IconoCerrar size={16} /> : <IconoDescargar size={16} className="rotate-180" />}
            {formAbierto ? 'Cancelar' : 'Subir archivo'}
          </button>
        )}
      />

      {/* Aula Virtual: organizar este material (y exámenes y tareas) en
          unidades. Enlace desde aquí en vez de un botón nuevo en la barra
          -- ya tenía 6 secciones. */}
      <Link
        href="/unidades-docente"
        className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-zr-blue-deep to-zr-blue px-5 py-4 text-white transition-all hover:shadow-lg hover:shadow-zr-blue/25"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
          <IconoDocumento size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold">Organizar en unidades</span>
          <span className="mt-0.5 block text-xs text-white/70">Arma el Aula Virtual con este material, exámenes y tareas</span>
        </span>
        <IconoChevron size={18} className="shrink-0 -rotate-90 text-white/80" />
      </Link>

      <Regla delay={60} />

      {viendo && viendo.rutaStorage && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-zr-bg px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-base font-bold text-zr-text">{viendo.titulo}</p>
              <button
                type="button"
                onClick={() => setViendo(null)}
                className="min-h-11 shrink-0 rounded-lg border border-zr-border px-4 text-sm font-bold text-zr-text"
              >
                Cerrar
              </button>
            </div>
            <VisorMaterial
              contentItemId={viendo.id}
              tipo={viendo.tipo as TipoMaterial}
              storagePath={viendo.rutaStorage}
              registrarProgreso={false}
            />
          </div>
        </div>
      )}

      {avisoSubida && (
        <p className="rounded-lg border border-zr-blue/30 bg-zr-blue/10 px-4 py-3 text-sm font-medium text-zr-text">
          {avisoSubida}
        </p>
      )}

      {formAbierto && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 backdrop-blur-md sm:items-center sm:p-5"
          onClick={() => { if (!subiendo) setFormAbierto(false) }}
        >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Subir material"
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-2xl border border-white/15 bg-zr-surface/85 p-6 pb-8 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:rounded-2xl sm:pb-6"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="zr-display text-xl text-zr-text">Subir material</p>
            <button
              type="button"
              onClick={() => setFormAbierto(false)}
              disabled={subiendo}
              aria-label="Cerrar"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-zr-border text-zr-text-muted disabled:opacity-40"
            >
              <IconoCerrar size={16} />
            </button>
          </div>
          {/* Video de YouTube (pedido explícito del coordinador, 8-nov-2026):
              alternativa a subir el archivo -- para videos muy pesados o
              muy largos de grabar y subir directo. */}
          <div className="flex gap-2 rounded-lg bg-zr-bg p-1">
            <button
              type="button"
              onClick={() => { setModoYoutube(false); setError(null) }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold ${!modoYoutube ? 'bg-zr-blue text-white' : 'text-zr-text-muted'}`}
            >
              Archivo
            </button>
            <button
              type="button"
              onClick={() => { setModoYoutube(true); setError(null) }}
              className={`flex-1 rounded-lg py-2 text-sm font-bold ${modoYoutube ? 'bg-zr-blue text-white' : 'text-zr-text-muted'}`}
            >
              Video por enlace
            </button>
          </div>

          {modoYoutube ? (
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Link del video</label>
              <input
                value={linkYoutube}
                onChange={(e) => setLinkYoutube(e.target.value)}
                placeholder="https://youtube.com/watch?v=... o https://drive.google.com/file/d/..."
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-zr-text-muted">
                YouTube (puede ser &quot;no listado&quot;), Google Drive o cualquier otro enlace (Google Fotos, una página...). Los de YouTube y Drive se ven dentro de la app; los demás se abren en su propia pestaña. En Drive, compártelo como &quot;cualquier persona con el enlace&quot; para que tus estudiantes puedan verlo. También sirve para audios.
              </p>
            </div>
          ) : (
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Archivo (PDF, PowerPoint, Word, Excel, imagen, video o audio)</label>
              <input
                type="file"
                accept={ACCEPT_MATERIAL}
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-sm text-zr-text file:mr-4 file:rounded file:border-0 file:bg-zr-blue file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
              />
            </div>
          )}

          {plantillasMat.length > 0 && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Empezar desde una plantilla</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const t = plantillasMat.find((x) => x.id === e.target.value)
                  if (!t) return
                  setTitulo(t.payload.titulo ?? t.title)
                  setDescripcionMat(t.payload.descripcion ?? '')
                  setObligatorio(!!t.payload.obligatorio)
                }}
                className="min-h-12 w-full min-w-0 rounded-lg border border-zr-border bg-zr-bg px-3 text-sm text-zr-text"
              >
                <option value="" disabled>Elige una plantilla…</option>
                {plantillasMat.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Título</label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: Guía de Ley de Ohm aplicada"
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Descripción (opcional)</label>
            <textarea
              value={descripcionMat}
              onChange={(e) => setDescripcionMat(e.target.value)}
              rows={3}
              placeholder="Un texto que el estudiante verá debajo del título."
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Módulo</label>
            <p className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text">
              {ctx.cohorteNombre}{ctx.sede ? ` · ${ctx.sede}` : ''} · Módulo {ctx.moduloOrden} · {ctx.moduloNombre}
            </p>
          </div>

          {!modoYoutube && (
            <button
              type="button"
              id="tour-permitir-descarga"
              onClick={() => setPermitirDescarga((v) => !v)}
              aria-pressed={permitirDescarga}
              className={`flex w-full items-center justify-between gap-3 rounded-lg border p-4 text-left ${permitirDescarga ? 'border-zr-success/50 bg-zr-success/10' : 'border-zr-border bg-zr-bg'}`}
            >
              <span>
                <span className="block text-sm font-bold text-zr-text">Permitir descarga a estudiantes</span>
                <span className="block text-xs text-zr-text-muted">
                  {permitirDescarga
                    ? 'Activado: tus estudiantes podrán bajar este archivo a su dispositivo.'
                    : 'Desactivado por defecto: solo pueden verlo dentro de la app.'}
                </span>
              </span>
              <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${permitirDescarga ? 'bg-zr-success' : 'bg-zr-border'}`}>
                <span className={`h-6 w-6 rounded-full bg-white transition-transform ${permitirDescarga ? 'translate-x-5' : ''}`} />
              </span>
            </button>
          )}

          {unitId && (
            <button
              type="button"
              onClick={() => setObligatorio((v) => !v)}
              aria-pressed={obligatorio}
              className={`flex w-full items-center justify-between gap-3 rounded-lg border p-4 text-left ${obligatorio ? 'border-zr-warning/50 bg-zr-warning/10' : 'border-zr-border bg-zr-bg'}`}
            >
              <span>
                <span className="block text-sm font-bold text-zr-text">Material obligatorio</span>
                <span className="block text-xs text-zr-text-muted">
                  {obligatorio
                    ? 'Los estudiantes tienen que verlo completo antes de presentar la certificación.'
                    : 'Opcional: pueden verlo, pero no es requisito.'}
                </span>
              </span>
              <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${obligatorio ? 'bg-zr-warning' : 'bg-zr-border'}`}>
                <span className={`h-6 w-6 rounded-full bg-white transition-transform ${obligatorio ? 'translate-x-5' : ''}`} />
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setGuardarPlantilla((v) => !v)}
            aria-pressed={guardarPlantilla}
            className={`flex w-full items-center justify-between gap-3 rounded-lg border p-4 text-left ${guardarPlantilla ? 'border-zr-blue bg-zr-blue/10' : 'border-zr-border bg-zr-bg'}`}
          >
            <span>
              <span className="block text-sm font-bold text-zr-text">Guardar como plantilla</span>
              <span className="block text-xs text-zr-text-muted">Guarda el título y la descripción para usarlos de base en otros materiales.</span>
            </span>
            <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${guardarPlantilla ? 'bg-zr-blue' : 'bg-zr-border'}`}>
              <span className={`h-6 w-6 rounded-full bg-white transition-transform ${guardarPlantilla ? 'translate-x-5' : ''}`} />
            </span>
          </button>

          <details className="rounded-lg border border-zr-border bg-zr-bg p-4">
            <summary className="cursor-pointer select-none text-sm font-semibold text-zr-text">Más opciones</summary>
            <div className="mt-3">
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                Semana <span className="font-normal text-zr-text-muted">(opcional)</span>
              </label>
              <input
                type="number"
                min={1}
                value={semana}
                onChange={(e) => setSemana(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="1"
                className="w-full rounded-lg border border-zr-border bg-zr-surface px-4 py-3.5 text-base tabular-nums text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>
          </details>

          {modoYoutube ? (
            <p className="rounded-lg border border-zr-blue/25 bg-zr-blue/10 p-4 text-sm leading-relaxed text-zr-text">
              Un video por enlace se publica directo -- no hay archivo que administración tenga que revisar.
            </p>
          ) : (
            <p className="rounded-lg border border-zr-blue/25 bg-zr-blue/10 p-4 text-sm leading-relaxed text-zr-text">
              {esAcademico
                ? 'Como Dirección Académica, lo que subas se publica directo: no necesita aprobación.'
                : 'Administración revisa lo que subas antes de publicarlo. Te avisa aquí mismo cuando lo apruebe o si necesita algún cambio.'}
            </p>
          )}

          {error && <p className="text-sm font-medium text-zr-error">{error}</p>}

          {modoYoutube ? (
            <button
              onClick={subirYoutube}
              disabled={!linkYoutube.trim() || !titulo.trim() || !moduloId || subiendoYoutube}
              className="min-h-14 w-full rounded-lg bg-zr-blue text-base font-bold text-white disabled:opacity-40"
            >
              {subiendoYoutube ? 'Agregando…' : 'Agregar video'}
            </button>
          ) : (
            <button
              onClick={subir}
              disabled={!archivo || !titulo.trim() || !moduloId || subiendo}
              className="min-h-14 w-full rounded-lg bg-zr-blue text-base font-bold text-white disabled:opacity-40"
            >
              {subiendo ? (comprimiendo ? 'Comprimiendo y subiendo…' : 'Subiendo…') : 'Subir material'}
            </button>
          )}
        </div>
        </div>
      )}

      {materiales.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
            <IconoDocumento size={26} />
          </span>
          <p className="text-base font-bold text-zr-text">Todavía no has subido material</p>
          <p className="max-w-xs text-sm text-zr-text-muted">
            Sube guías en PDF o PowerPoint para que tus estudiantes las consulten antes de cada clase.
          </p>
        </div>
      ) : (
        <Seccion numero={1} titulo="Archivos" delay={120}>
          <div className="divide-y divide-zr-border/60">
            {materiales.map((m) => (
              <div key={m.id} className="space-y-3 py-4 first:pt-0">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <div className="mb-1"><EtiquetaTipoArchivo tipo={m.tipo} nombre={m.rutaStorage} /></div>
                    <p className="break-words text-base font-semibold text-zr-text">{m.titulo}</p>
                    <p className="mt-1 text-sm text-zr-text-muted">
                      {m.modulo}
                      {m.semana ? ` · Semana ${m.semana}` : ''}
                      {m.tamañoKB ? ` · ${(m.tamañoKB / 1024).toFixed(1)} MB` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {m.tipo !== 'enlace' && m.rutaStorage && (
                      <button
                        type="button"
                        onClick={() => setViendo(m)}
                        className="inline-flex min-h-11 items-center rounded-full bg-zr-blue px-4 text-xs font-bold text-white"
                      >
                        Ver
                      </button>
                    )}
                    {m.tipo !== 'enlace' && (
                      <button
                        type="button"
                        onClick={() => alternarPermitirDescarga(m)}
                        disabled={actualizandoDescargaId === m.id}
                        aria-pressed={m.permitirDescarga}
                        className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                          m.permitirDescarga
                            ? 'border-zr-success/40 bg-zr-success/15 text-zr-success'
                            : 'border-zr-border bg-zr-surface text-zr-text-muted'
                        }`}
                      >
                        {actualizandoDescargaId === m.id
                          ? 'Guardando…'
                          : m.permitirDescarga
                            ? 'Descarga: Permitida'
                            : 'Descarga: Bloqueada'}
                      </button>
                    )}
                    {m.tipo !== 'enlace' && (
                      <button
                        type="button"
                        onClick={() => descargar(m)}
                        disabled={descargando === m.id || !m.rutaStorage}
                        className="inline-flex min-h-11 items-center rounded-full border border-zr-border px-3.5 text-xs font-bold text-zr-text disabled:opacity-50"
                      >
                        {descargando === m.id ? '…' : 'Descargar'}
                      </button>
                    )}
                    <Etiqueta
                      tono={
                        m.estadoAprobacion === 'aprobado' ? 'exito'
                          : m.estadoAprobacion === 'rechazado' ? 'error'
                          : 'aviso'
                      }
                    >
                      {m.estadoAprobacion === 'aprobado'
                        ? (m.publicado ? 'Publicado' : 'Aprobado')
                        : m.estadoAprobacion === 'rechazado' ? 'Rechazado'
                        : 'Pendiente'}
                    </Etiqueta>
                  </div>
                </div>
                {m.estadoAprobacion === 'rechazado' && m.mensajeRevision && (
                  <p className="rounded-lg border border-zr-error/30 bg-zr-error/10 px-4 py-3 text-sm text-zr-text">
                    {m.mensajeRevision}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Seccion>
      )}
    </div>
  )
}

function ContenidoProfesorInterno() {
  const searchParams = useSearchParams()
  const unitId = searchParams.get('unitId')
  return (
    <ContextoDocente sobretitulo="Docencia" titulo="Material de estudio">
      {(ctx) => <ContenidoInterno ctx={ctx} unitId={unitId} />}
    </ContextoDocente>
  )
}

export default function ContenidoProfesor() {
  return (
    <Suspense fallback={<PantallaEsqueleto />}>
      <ContenidoProfesorInterno />
    </Suspense>
  )
}
