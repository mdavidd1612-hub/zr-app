'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Encabezado, Etiqueta } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { PantallaEsqueleto } from '@/components/ui/Esqueleto'
import { VisorMaterial } from '@/components/ui/VisorMaterial'
import { IconoExamen, IconoCheck, IconoDescargar } from '@/components/ui/Iconos'
import { nombreDescarga, registrarEvento, type TipoMaterial } from '@/lib/material'
import { esErrorDeRed, leerArchivoLocal, unidadDescargada } from '@/lib/offline-unidades'

interface Material {
  title: string
  type: TipoMaterial
  storage_path: string | null
  original_name: string | null
  external_url: string | null
  description: string | null
  allow_download: boolean
  check_quiz_id: string | null
}

export default function MaterialDeUnidad() {
  const router = useRouter()
  const params = useParams()
  const itemId = params.itemId as string
  const unitId = params.unitId as string

  const [material, setMaterial] = useState<Material | null>(null)
  const [noDisponible, setNoDisponible] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [chequeoTitulo, setChequeoTitulo] = useState<string | null>(null)
  const [completado, setCompletado] = useState(false)
  const [validado, setValidado] = useState(false)
  const [copiaLocal, setCopiaLocal] = useState<{ blob: Blob; storagePath: string; tipo: TipoMaterial; titulo: string } | null>(null)
  const [descargando, setDescargando] = useState(false)
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null)
  const userIdRef = useRef<string | null>(null)

  useEffect(() => {
    async function intentarLocal(): Promise<boolean> {
      const a = await leerArchivoLocal(itemId).catch(() => null)
      if (!a) return false
      const u = await unidadDescargada(unitId).catch(() => null)
      const meta = u?.items.find((x) => x.id === itemId)
      setCopiaLocal({
        blob: a.blob,
        storagePath: a.storagePath,
        tipo: (a.tipo ?? 'pdf') as TipoMaterial,
        titulo: meta?.titulo ?? 'Material sin conexión',
      })
      setCargando(false)
      return true
    }

    async function cargar() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const ok = await intentarLocal()
        if (!ok) {
          setNoDisponible(true)
          setCargando(false)
        }
        return
      }
      const supabase = createClient()
      const { data: { user }, error: errUser } = await supabase.auth.getUser()
      if (errUser && esErrorDeRed(errUser)) {
        const ok = await intentarLocal()
        if (!ok) {
          setNoDisponible(true)
          setCargando(false)
        }
        return
      }
      if (!user) {
        router.replace('/login')
        return
      }
      userIdRef.current = user.id

      const { data, error: errData } = await supabase
        .from('content_items')
        .select('title, type, storage_path, original_name, external_url, description, allow_download, check_quiz_id, check_quiz:exams!content_items_check_quiz_id_fkey(title)')
        .eq('id', itemId)
        .maybeSingle()

      if (errData && esErrorDeRed(errData)) {
        const ok = await intentarLocal()
        if (!ok) {
          setNoDisponible(true)
          setCargando(false)
        }
        return
      }

      if (!data || (data.type !== 'enlace' && !data.storage_path)) {
        setNoDisponible(true)
        setCargando(false)
        return
      }

      setMaterial(data as unknown as Material)
      setChequeoTitulo((data.check_quiz as unknown as { title: string } | null)?.title ?? null)

      if (data.check_quiz_id) {
        const { data: progreso } = await supabase
          .from('material_progress')
          .select('completed_at, validated')
          .eq('student_id', user.id)
          .eq('content_item_id', itemId)
          .maybeSingle()
        setCompletado(!!progreso?.completed_at)
        setValidado(!!progreso?.validated)
      }

      setCargando(false)
    }
    cargar().catch(async () => {
      const ok = await intentarLocal()
      if (!ok) {
        setNoDisponible(true)
        setCargando(false)
      }
    })
  }, [itemId, unitId, router])

  // Mini-chequeo (migración 177, spec §6.3): VisorMaterial guarda el
  // progreso cada ~15s y al desmontar, pero no avisa a esta pantalla -- se
  // vota cada 5s si falta completar, solo cuando hay chequeo que mostrar.
  useEffect(() => {
    if (!material?.check_quiz_id || completado) return
    const id = setInterval(async () => {
      const userId = userIdRef.current
      if (!userId) return
      const supabase = createClient()
      const { data: progreso } = await supabase
        .from('material_progress')
        .select('completed_at, validated')
        .eq('student_id', userId)
        .eq('content_item_id', itemId)
        .maybeSingle()
      if (progreso?.completed_at) {
        setCompletado(true)
        setValidado(!!progreso.validated)
      }
    }, 5_000)
    return () => clearInterval(id)
  }, [material?.check_quiz_id, completado, itemId])

  async function descargarArchivo() {
    if (!material?.allow_download || !material.storage_path || material.type === 'enlace') return
    setErrorDescarga(null)
    setDescargando(true)
    const pestañaNueva = window.open('', '_blank')
    try {
      const nombre = nombreDescarga({
        originalName: material.original_name,
        titulo: material.title,
        rutaStorage: material.storage_path,
      })
      const { data: firmada, error: errFirma } = await createClient().storage
        .from('contenido')
        .createSignedUrl(material.storage_path, 300, { download: nombre })
      if (errFirma || !firmada?.signedUrl) {
        pestañaNueva?.close()
        void registrarEvento({ contentId: itemId, event: 'descargar', outcome: 'error_url', viewer: 'descarga', fileType: material.type })
        setErrorDescarga('No se pudo preparar la descarga. Revisa tu conexión e intenta de nuevo.')
        return
      }
      void registrarEvento({ contentId: itemId, event: 'descargar', outcome: 'abierto', viewer: 'descarga', fileType: material.type })
      if (pestañaNueva) pestañaNueva.location.href = firmada.signedUrl
      else window.location.assign(firmada.signedUrl)
    } catch {
      pestañaNueva?.close()
      void registrarEvento({ contentId: itemId, event: 'descargar', outcome: 'error_url', viewer: 'descarga', fileType: material.type })
      setErrorDescarga('No se pudo preparar la descarga. Revisa tu conexión e intenta de nuevo.')
    } finally {
      setDescargando(false)
    }
  }

  if (cargando) return <PantallaEsqueleto />

  if (copiaLocal) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(10rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-6">
          <BotonVolver href={`/descargas?unidad=${encodeURIComponent(unitId)}`} />
          <Encabezado
            sobretitulo="Copia sin conexión"
            titulo={copiaLocal.titulo}
            descripcion="Estás leyendo el archivo guardado en tu dispositivo. El avance se registra cuando vuelvas a tener internet."
          />
          <VisorMaterial
            contentItemId={itemId}
            tipo={copiaLocal.tipo}
            storagePath={copiaLocal.storagePath}
            archivoLocal={copiaLocal.blob}
            registrarProgreso={false}
          />
        </div>
      </div>
    )
  }

  if (noDisponible || !material) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-8">
          <BotonVolver href={`/unidades/${unitId}`} />
          <div className="zr-card space-y-2 p-6 text-center">
            <p className="text-base font-bold text-zr-text">Este material todavía no está disponible</p>
            <p className="text-sm text-zr-text-muted">
              Puede estar pendiente de aprobación, fuera de fecha o de otra cohorte. Avisa a tu profesor si crees que debería verse.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-[calc(10rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="space-y-8">
        <BotonVolver href={`/unidades/${unitId}`} />

        <Encabezado
          sobretitulo="Material"
          titulo={material.title}
          descripcion={material.description ?? undefined}
          accion={material.allow_download && material.storage_path && material.type !== 'enlace' ? (
            <button
              type="button"
              onClick={descargarArchivo}
              disabled={descargando}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-zr-border bg-zr-surface px-4 text-sm font-bold text-zr-text transition-colors hover:border-zr-blue/60 disabled:opacity-50"
            >
              <IconoDescargar size={16} />
              {descargando ? 'Preparando…' : 'Descargar archivo'}
            </button>
          ) : undefined}
        />

        {errorDescarga && (
          <p className="rounded-xl border border-zr-error/40 bg-zr-error/10 px-4 py-3 text-sm font-medium text-zr-error">
            {errorDescarga}
          </p>
        )}

        <VisorMaterial
          contentItemId={itemId}
          tipo={material.type}
          storagePath={material.storage_path ?? ''}
          externalUrl={material.external_url}
        />

        {material.check_quiz_id && validado && (
          <div className="zr-card flex items-center gap-3 border-zr-success/40 bg-zr-success/10 p-4">
            <IconoCheck size={20} className="shrink-0 text-zr-success" />
            <p className="text-sm font-bold text-zr-text">Mini-chequeo aprobado</p>
          </div>
        )}

        {material.check_quiz_id && completado && !validado && (
          <Link
            href={`/examenes/${material.check_quiz_id}`}
            className="zr-card zr-card-interactive flex items-center gap-4 p-5"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue">
              <IconoExamen size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-zr-text">Haz el mini-chequeo</p>
              <div className="mt-1">
                <Etiqueta tono="info">{chequeoTitulo ?? 'Examen corto'}</Etiqueta>
              </div>
            </div>
          </Link>
        )}
      </div>
    </div>
  )
}
