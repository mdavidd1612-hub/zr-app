'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Bloque } from '@/components/ui/Esqueleto'
import { IconoDocumento, IconoVideo, IconoAviso, IconoCarpeta, IconoProgreso, IconoChevron } from '@/components/ui/Iconos'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EtiquetaTipoArchivo } from '@/components/ui/EtiquetaTipoArchivo'
import {
  nombreDescarga, registrarEvento, visorDe, type TipoMaterial,
} from '@/lib/material'
import { VisorMaterial } from '@/components/ui/VisorMaterial'
import { esAdmin } from '@/lib/auth-helpers'
import { leerCohorteVistaRecorridoCookie, leerModuloVistaRecorridoCookie } from '@/lib/vista-recorrido'
import type { UserRole } from '@/lib/types'

/**
 * T-402 · Repositorio de contenido del estudiante.
 *
 * Organizado en carpetas, como Classroom — a pedido explícito del
 * coordinador. RLS ya filtra: solo material publicado, con visible_from
 * vencido y del módulo del estudiante (migración 012); las carpetas también
 * se filtran solas por su propio módulo (migración 081). Aquí no se repite
 * ese filtro, solo se navega y se pide la data.
 *
 * Bug real de producción (sept. 2026, primera vuelta): el visor embebido
 * -- un <iframe> DENTRO de esta pantalla -- se quedaba en blanco cargando
 * para siempre en Android. Se quitó el botón "Ver" hasta arreglarlo de
 * verdad, dejando solo "Descargar".
 *
 * "Ver" vuelve (pedido explícito del coordinador, sept. 2026, segunda
 * vuelta): muchos estudiantes no tienen con qué abrir un .pptx en el
 * teléfono una vez descargado. La solución no es un iframe propio (eso fue
 * justo lo que se rompió) -- es una pestaña nueva de verdad, como cuando en
 * WhatsApp Web un archivo abre en Google Drive: PDF y video los renderiza
 * el propio navegador con solo navegar a la URL firmada; una presentación
 * (.pptx) no la puede renderizar ningún navegador, así que esa URL se le
 * pasa al visor de Office de Microsoft (view.officeapps.live.com), que la
 * descarga él mismo del lado del servidor y la muestra como páginas web --
 * el estudiante nunca necesita tener PowerPoint instalado. "Descargar"
 * se queda como respaldo para quien de verdad quiera guardar el archivo.
 */

interface Carpeta {
  id: string
  nombre: string
}

interface ModuloVisible {
  id: string
  nombre: string
  orden: number
  esActual: boolean
}

interface Material {
  id: string
  titulo: string
  semana: number | null
  tamañoKB: number | null
  tipo: string
  nombreOriginal: string | null
  rutaStorage: string | null
  allowDownload: boolean
}

export default function Contenido() {
  const router = useRouter()
  const [pilaCarpetas, setPilaCarpetas] = useState<Carpeta[]>([])
  const [subcarpetas, setSubcarpetas] = useState<Carpeta[]>([])
  const [materiales, setMateriales] = useState<Material[]>([])
  const [cargando, setCargando] = useState(true)
  const [descargando, setDescargando] = useState<string | null>(null)
  const [viendo, setViendo] = useState<Material | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Desde la migración 123 el estudiante ve el material de todos los módulos
  // que ya cursó de su programa (nunca los que aún no le tocan). La raíz
  // lista esos módulos; si solo hay uno, se entra directo.
  const [modulos, setModulos] = useState<ModuloVisible[]>([])
  const [moduloActual, setModuloActual] = useState<ModuloVisible | null>(null)
  const [modulosListos, setModulosListos] = useState(false)
  // Cohorte a la que pertenece lo que se está viendo (la propia del
  // estudiante, o la elegida en vista de recorrido). Bug real de producción
  // (nov. 2026, reportado por Dirección Académica): como RLS de
  // admin/dirección/super_admin ve TODO sin filtrar por cohorte (a
  // diferencia de la de estudiante, que sí filtra), al usar vista de
  // recorrido para revisar un módulo que ya cursó otra cohorte, aparecía
  // también el material de esa otra cohorte. El filtro de abajo (mismo
  // patrón que /material y /contenido-docente) protege sin importar el rol.
  const [cohorteId, setCohorteId] = useState<string | null>(null)
  // 'No solvente' también bloquea Material (reunión de sept. 2026, migración
  // 128). La base ya no entrega nada; esto solo explica por qué.
  const [bloqueado, setBloqueado] = useState(false)

  const carpetaActual = pilaCarpetas[pilaCarpetas.length - 1]?.id ?? null

  useEffect(() => {
    async function cargarModulos() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: yo } = await supabase.from('students').select('payment_status').eq('id', user.id).maybeSingle()
        if (yo?.payment_status === 'no_solvente') {
          setBloqueado(true)
          setModulosListos(true)
          setCargando(false)
          return
        }
      }
      // Vista de recorrido (admin, dirección académica y super_admin): las
      // RPC de abajo están pensadas para un estudiante real (auth.uid()), así
      // que para estas cuentas siempre devolvían vacío ("Todavía no hay
      // material"). Se usa en su lugar el programa/módulo que eligió en el
      // panel antes de entrar (lib/vista-recorrido.ts). Pedido explícito del
      // coordinador, oct. 2026: esta lista tiene que verse IGUAL que la de un
      // estudiante real con varios módulos -- antes entraba directo al
      // módulo elegido, sin el selector que un estudiante sí ve cuando tiene
      // más de uno con material.
      const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user?.id ?? '').maybeSingle()
      const cohorteElegida = user && esAdmin(perfil?.role as UserRole | undefined)
        ? leerCohorteVistaRecorridoCookie()
        : null

      if (cohorteElegida) {
        setCohorteId(cohorteElegida)
        const moduloElegido = leerModuloVistaRecorridoCookie()
        const { data: coh } = await supabase
          .from('cohorts').select('program_id, current_module_id').eq('id', cohorteElegida).maybeSingle()
        const moduloActualId = moduloElegido ?? coh?.current_module_id ?? null
        if (!coh?.program_id) {
          setModulos([])
          setModulosListos(true)
          setCargando(false)
          return
        }

        const [{ data: mods }, { data: items }, { data: carpetas }] = await Promise.all([
          supabase.from('modules').select('id, name, order_index').eq('program_id', coh.program_id).order('order_index'),
          supabase.from('content_items').select('module_id'),
          supabase.from('content_folders').select('module_id'),
        ])
        const conMaterial = new Set([
          ...(items ?? []).map((i) => i.module_id),
          ...(carpetas ?? []).map((c) => c.module_id),
        ])
        const lista = (mods ?? [])
          .map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index, esActual: m.id === moduloActualId }))
          .filter((m) => conMaterial.has(m.id) || m.esActual)

        setModulos(lista)
        if (lista.length === 1) setModuloActual(lista[0])
        setModulosListos(true)
        if (lista.length !== 1) setCargando(false)
        return
      }

      const [{ data: ids }, { data: items }, { data: carpetas }, { data: actual }, { data: yoCohorte }] = await Promise.all([
        supabase.rpc('mis_modulos_cursados'),
        supabase.from('content_items').select('module_id'),
        supabase.from('content_folders').select('module_id'),
        supabase.rpc('my_module_id'),
        supabase.from('students').select('cohort_id').eq('id', user?.id ?? '').maybeSingle(),
      ])
      setCohorteId(yoCohorte?.cohort_id ?? null)
      const conMaterial = new Set([
        ...(items ?? []).map((i) => i.module_id),
        ...(carpetas ?? []).map((c) => c.module_id),
      ])
      const idsCursados = (ids ?? []) as unknown as string[]
      const { data: mods } = idsCursados.length
        ? await supabase.from('modules').select('id, name, order_index').in('id', idsCursados).order('order_index')
        : { data: [] }
      const lista = (mods ?? [])
        .map((m) => ({ id: m.id, nombre: m.name, orden: m.order_index, esActual: m.id === actual }))
        .filter((m) => conMaterial.has(m.id) || m.esActual)
      setModulos(lista)
      if (lista.length === 1) setModuloActual(lista[0])
      setModulosListos(true)
      if (lista.length !== 1) setCargando(false)
    }
    cargarModulos()
  }, [])

  useEffect(() => {
    async function cargar() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      if (!modulosListos) return
      if (!moduloActual) {
        setSubcarpetas([])
        setMateriales([])
        setCargando(false)
        return
      }

      // Solo lo de esta cohorte, o lo compartido (cohort_id null) -- RLS ya lo
      // filtra para un estudiante real, pero admin/dirección/super_admin ven
      // todo sin restricción de cohorte (necesario para su trabajo normal),
      // así que este filtro explícito es el que de verdad protege cuando
      // usan vista de recorrido para revisar un módulo de otra cohorte.
      const filtroCohorte = cohorteId ? `cohort_id.is.null,cohort_id.eq.${cohorteId}` : 'cohort_id.is.null'
      const consultaCarpetas = supabase.from('content_folders').select('id, name')
        .eq('module_id', moduloActual.id).or(filtroCohorte)
      const consultaItems = supabase
        .from('content_items')
        .select('id, title, week_number, size_bytes, type, original_name, storage_path, allow_download, created_at')
        .eq('module_id', moduloActual.id).or(filtroCohorte)

      const [{ data: subs }, { data: items }] = await Promise.all([
        (carpetaActual
          ? consultaCarpetas.eq('parent_folder_id', carpetaActual)
          : consultaCarpetas.is('parent_folder_id', null)
        ).order('name'),
        // Pedido explícito del coordinador (oct. 2026): ordenar por fecha en
        // que se subió (lo más reciente primero), no por semana -- varios
        // materiales comparten semana o no la tienen, y así no se encontraba
        // fácil lo que el profesor acababa de agregar.
        (carpetaActual
          ? consultaItems.eq('folder_id', carpetaActual)
          : consultaItems.is('folder_id', null)
        ).order('created_at', { ascending: false }),
      ])

      setSubcarpetas((subs ?? []).map((c) => ({ id: c.id, nombre: c.name })))
      setMateriales(
        (items ?? []).map((m) => ({
          id: m.id,
          titulo: m.title,
          semana: m.week_number,
          tamañoKB: m.size_bytes ? Math.round(m.size_bytes / 1024) : null,
          tipo: m.type,
          nombreOriginal: m.original_name,
          rutaStorage: m.storage_path,
          allowDownload: !!m.allow_download,
        })),
      )
      setCargando(false)
    }

    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, carpetaActual, moduloActual, modulosListos, cohorteId])

  function abrirCarpeta(c: Carpeta) {
    setCargando(true)
    setPilaCarpetas((p) => [...p, c])
  }

  function irARaiz() {
    setCargando(true)
    setPilaCarpetas([])
    // Con varios módulos, la raíz es la lista de módulos.
    if (modulos.length > 1) setModuloActual(null)
  }

  function abrirModulo(m: ModuloVisible) {
    setCargando(true)
    setPilaCarpetas([])
    setModuloActual(m)
  }

  function irAModulo() {
    setCargando(true)
    setPilaCarpetas([])
  }

  function volverA(indice: number) {
    setCargando(true)
    setPilaCarpetas((p) => p.slice(0, indice + 1))
  }

  // Bug real de producción (sept. 2026): el truco de <a download> clickeado
  // por código no sirve dentro de una PWA instalada en iOS -- WebKit en modo
  // standalone ignora el atributo `download` con una URL de otro dominio (la
  // de Storage), así que "se descargaba" sin ningún indicio visible: no
  // abría nada, no mostraba progreso, no dejaba salir de la PWA. Mismo
  // arreglo que ya usa `abrir()` para presentaciones: pestaña en blanco
  // ANTES del await (para que el navegador siga contando el click como
  // gesto del usuario) y se le pone la URL real después. Al ser una
  // navegación real, el sistema operativo se encarga de mostrar el archivo o
  // el diálogo de "abrir con" -- ya no depende de que WebKit honre `download`.
  async function descargar(m: Material) {
    if (!m.allowDownload) return
    setError(null)
    setDescargando(m.id)

    const pestañaNueva = window.open('', '_blank')

    try {
      const supabase = createClient()
      const { data: item, error: errItem } = await supabase
        .from('content_items').select('storage_path').eq('id', m.id).single()

      if (errItem || !item?.storage_path) {
        pestañaNueva?.close()
        void registrarEvento({ contentId: m.id, event: 'descargar', outcome: 'error_url', viewer: 'descarga', fileType: m.tipo })
        setError('No se pudo descargar el archivo. Intenta de nuevo.')
        return
      }

      const { data: firmada, error: errFirma } = await supabase.storage
        .from('contenido')
        .createSignedUrl(item.storage_path, 300, { download: nombreDescarga({ originalName: m.nombreOriginal, titulo: m.titulo, rutaStorage: item.storage_path }) })

      if (errFirma || !firmada?.signedUrl) {
        pestañaNueva?.close()
        void registrarEvento({ contentId: m.id, event: 'descargar', outcome: 'error_url', viewer: 'descarga', fileType: m.tipo })
        setError('No se pudo descargar el archivo. Intenta de nuevo.')
        return
      }

      void registrarEvento({
        contentId: m.id, event: 'descargar', outcome: 'abierto', viewer: 'descarga',
        fileType: m.tipo, sizeBytes: m.tamañoKB ? m.tamañoKB * 1024 : null,
      })
      if (pestañaNueva) pestañaNueva.location.href = firmada.signedUrl
      else window.location.assign(firmada.signedUrl)
    } catch {
      pestañaNueva?.close()
      void registrarEvento({ contentId: m.id, event: 'descargar', outcome: 'error_url', viewer: 'descarga', fileType: m.tipo })
      setError('No se pudo descargar el archivo. Intenta de nuevo.')
    } finally {
      setDescargando(null)
    }
  }

  // "Ver": abre el material dentro de la app usando VisorMaterial (PDF
  // progresivo con zoom y ampliación, imágenes, Word, video/audio y
  // presentaciones convertidas a PDF), sin depender de pestañas ni visores
  // externos que provocaban descargas inesperadas en móviles.
  function ver(m: Material) {
    setError(null)
    if (!m.rutaStorage) {
      setError('No se pudo abrir el archivo. Intenta de nuevo.')
      return
    }
    const visor = visorDe(m.tipo, m.rutaStorage)
    void registrarEvento({
      contentId: m.id, event: 'ver', outcome: 'abierto', viewer: visor,
      fileType: m.tipo, sizeBytes: m.tamañoKB ? m.tamañoKB * 1024 : null,
    })
    setViendo(m)
  }

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="space-y-9">
        <BotonVolver href="/" />

        <div id="tour-material">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zr-blue-mid">
            Repositorio
          </p>
          <h1 className="zr-display mt-3 text-4xl text-zr-text">Material de estudio</h1>
        </div>

        {/* Ruta de carpetas — tipo explorador de archivos */}
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            onClick={irARaiz}
            className={`font-semibold ${pilaCarpetas.length === 0 ? 'text-zr-text' : 'text-zr-blue-mid'}`}
          >
            Material
          </button>
          {moduloActual && modulos.length > 1 && (
            <span className="flex items-center gap-1.5">
              <span className="text-zr-text-muted">/</span>
              <button
                onClick={irAModulo}
                className={`font-semibold ${pilaCarpetas.length === 0 ? 'text-zr-text' : 'text-zr-blue-mid'}`}
              >
                Módulo {moduloActual.orden}
              </button>
            </span>
          )}
          {pilaCarpetas.map((c, i) => (
            <span key={c.id} className="flex items-center gap-1.5">
              <span className="text-zr-text-muted">/</span>
              <button
                onClick={() => volverA(i)}
                className={`font-semibold ${i === pilaCarpetas.length - 1 ? 'text-zr-text' : 'text-zr-blue-mid'}`}
              >
                {c.nombre}
              </button>
            </span>
          ))}
        </div>

        <div className="h-px bg-zr-border" />

        {cargando ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="zr-card flex items-center gap-3 p-4">
                <Bloque className="h-11 w-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Bloque className="h-4 w-2/3" />
                  <Bloque className="h-3 w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : bloqueado ? (
          <div className="zr-card p-8 text-center">
            <p className="text-base font-semibold text-zr-text">Material bloqueado</p>
            <p className="mt-2 text-sm text-zr-text-muted">
              Tienes un pago pendiente. Habla con administración para ponerte al día y recuperar el acceso.
            </p>
          </div>
        ) : !moduloActual && modulos.length > 1 ? (
          <div className="divide-y divide-zr-border/60">
            {modulos.map((m) => (
              <button
                key={m.id}
                onClick={() => abrirModulo(m)}
                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-zr-surface/60"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue-mid">
                  <IconoProgreso size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-zr-text">Módulo {m.orden} · {m.nombre}</span>
                  {m.esActual && <span className="text-xs text-zr-blue-mid">Módulo actual</span>}
                </span>
                <IconoChevron size={16} className="shrink-0 -rotate-90 text-zr-text-muted" />
              </button>
            ))}
          </div>
        ) : subcarpetas.length === 0 && materiales.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zr-blue/12 text-zr-blue-mid">
              <IconoCarpeta size={26} />
            </span>
            <p className="text-base font-bold text-zr-text">
              {pilaCarpetas.length === 0 ? 'Todavía no hay material' : 'Esta carpeta está vacía'}
            </p>
            {pilaCarpetas.length === 0 && (
              <p className="max-w-xs text-sm text-zr-text-muted">
                Tu profesor sube las guías aquí a medida que avanza el módulo.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {subcarpetas.length > 0 && (
              <div className="divide-y divide-zr-border/60">
                {subcarpetas.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => abrirCarpeta(c)}
                    className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-zr-surface/60"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zr-blue/12 text-zr-blue-mid">
                      <IconoCarpeta size={18} />
                    </span>
                    <span className="text-sm font-semibold text-zr-text">{c.nombre}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="divide-y divide-zr-border/60">
              {materiales.map((m) => (
                <div key={m.id} className="py-4 first:pt-0">
                  <div className="flex items-start gap-3">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${m.tipo === 'video' || m.tipo === 'audio' ? 'bg-zr-blue/12 text-zr-blue' : 'bg-zr-error/12 text-zr-error'}`}>
                      {m.tipo === 'video' || m.tipo === 'audio'
                        ? <IconoVideo size={20} />
                        : <IconoDocumento size={20} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1"><EtiquetaTipoArchivo tipo={m.tipo} nombre={m.rutaStorage} /></div>
                      <p className="break-words text-sm font-semibold text-zr-text">{m.titulo}</p>
                      <p className="mt-1 text-xs text-zr-text-muted">
                        {m.semana ? `Semana ${m.semana}` : ''}
                        {m.tamañoKB ? `${m.semana ? ' · ' : ''}${(m.tamañoKB / 1024).toFixed(1)} MB` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => ver(m)}
                      disabled={!m.rutaStorage}
                      className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-zr-blue text-sm font-bold text-white disabled:opacity-50"
                    >
                      Ver
                    </button>
                    {m.allowDownload && (
                      <button
                        onClick={() => descargar(m)}
                        disabled={descargando === m.id}
                        className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-zr-border text-sm font-bold text-zr-text disabled:opacity-50"
                      >
                        {descargando === m.id ? 'Descargando…' : 'Descargar'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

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

        {error && (
          <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
            {error}
          </p>
        )}

        <div className="space-y-2 rounded-lg border border-zr-blue/30 bg-zr-blue/10 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-zr-text">
            <IconoAviso size={18} className="text-zr-blue" />
            Consejo
          </p>
          <p className="text-sm text-zr-text-muted">
            Toca &ldquo;Ver&rdquo; para abrir el archivo dentro de la app con zoom y pantalla completa, sin necesitar otra app instalada. El botón &ldquo;Descargar&rdquo; aparece solo en los materiales donde tu profesor habilitó la descarga.
          </p>
        </div>
      </div>
    </div>
  )
}
