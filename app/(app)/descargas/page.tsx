'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { EstadoVacio } from '@/components/ui/EstadoVacio'
import { TarjetaHero } from '@/components/ui/TarjetaHero'
import { TextoRico } from '@/components/ui/TextoRico'
import { VisorMaterial } from '@/components/ui/VisorMaterial'
import { IconoDocumento, IconoChevron } from '@/components/ui/Iconos'
import { iconoDeMaterial } from '@/components/ui/IconoMaterial'
import {
  listarDescargas, leerArchivoLocal, borrarDescarga, precachearEntornoOffline, mb,
  type UnidadGuardada,
} from '@/lib/offline-unidades'
import type { TipoMaterial } from '@/lib/material'

/**
 * Sin conexión: lo que el estudiante descargó, leído dentro de la app y sin
 * internet. Esta pantalla no consulta la base de datos: todo sale de IndexedDB
 * (`lib/offline-unidades.ts`). No registra "material visto": ese avance se
 * cuenta cuando lo abre con internet.
 */

type Item = UnidadGuardada['items'][number]

function DescargasInterno() {
  const searchParams = useSearchParams()
  const unidadSolicitada = searchParams.get('unidad')

  const [unidades, setUnidades] = useState<UnidadGuardada[]>([])
  const [cargando, setCargando] = useState(true)
  const [unidad, setUnidad] = useState<UnidadGuardada | null>(null)
  const [item, setItem] = useState<Item | null>(null)
  const [archivo, setArchivo] = useState<{ blob: Blob; storagePath: string } | null>(null)
  const [archivoFaltante, setArchivoFaltante] = useState(false)
  const [enLinea, setEnLinea] = useState(true)

  useEffect(() => {
    const actualizar = () => setEnLinea(navigator.onLine)
    actualizar()
    window.addEventListener('online', actualizar)
    window.addEventListener('offline', actualizar)
    return () => {
      window.removeEventListener('online', actualizar)
      window.removeEventListener('offline', actualizar)
    }
  }, [])

  async function refrescar() {
    const lista = await listarDescargas().catch(() => [])
    setUnidades(lista)
    if (unidadSolicitada) {
      const encontrada = lista.find((u) => u.unitId === unidadSolicitada) ?? null
      if (encontrada) setUnidad(encontrada)
    }
    setCargando(false)
  }

  useEffect(() => {
    void refrescar()
    // Al entrar con internet, mantiene caliente el caché del SW (HTML + chunks + worker PDF).
    precachearEntornoOffline()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidadSolicitada])

  async function abrir(it: Item) {
    setItem(it)
    setArchivo(null)
    setArchivoFaltante(false)
    if (it.hayArchivo) {
      const a = await leerArchivoLocal(it.id).catch(() => null)
      if (a) setArchivo({ blob: a.blob, storagePath: a.storagePath })
      else setArchivoFaltante(true)
    }
  }

  // Lector de un material descargado
  if (unidad && item) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => { setItem(null); setArchivo(null); setArchivoFaltante(false) }}
            className="min-h-11 text-sm font-bold text-zr-blue"
          >
            ← {unidad.titulo}
          </button>
          <h1 className="zr-display text-2xl text-zr-text">{item.titulo}</h1>
          {item.esTexto ? (
            <div className="zr-card p-5"><TextoRico texto={item.cuerpoTexto ?? ''} /></div>
          ) : archivo ? (
            <VisorMaterial
              contentItemId={item.id}
              tipo={(item.tipo ?? 'pdf') as TipoMaterial}
              storagePath={archivo.storagePath}
              archivoLocal={archivo.blob}
              registrarProgreso={false}
            />
          ) : archivoFaltante ? (
            <div className="zr-card space-y-2 p-6 text-center">
              <p className="text-base font-bold text-zr-text">No se encontró la copia local</p>
              <p className="text-sm text-zr-text-muted">
                Vuelve a descargar esta unidad cuando tengas internet para leer este archivo sin conexión.
              </p>
            </div>
          ) : (
            <div className="zr-skel h-64 w-full rounded-xl" />
          )}
        </div>
      </div>
    )
  }

  // Contenido de una unidad descargada
  if (unidad) {
    return (
      <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setUnidad(null)}
            className="min-h-11 text-sm font-bold text-zr-blue"
          >
            ← Sin conexión
          </button>
          <h1 className="zr-display text-2xl text-zr-text">{unidad.titulo}</h1>
          <p className="text-xs text-zr-text-muted">
            Descargada el {new Date(unidad.savedAt).toLocaleDateString('es-VE', { day: 'numeric', month: 'long', timeZone: 'America/Caracas' })} · {mb(unidad.bytes)}
          </p>
          {unidad.items.length === 0 ? (
            <div className="zr-card p-6 text-center text-sm text-zr-text-muted">
              Esta unidad no tiene archivos guardados sin conexión.
            </div>
          ) : (
            <div className="space-y-2">
              {unidad.items.map((it) => {
                const Icono = iconoDeMaterial(it.esTexto ? null : it.tipo)
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => void abrir(it)}
                    className="zr-card flex min-h-14 w-full items-center gap-3 p-4 text-left"
                  >
                    <span className="text-zr-blue-mid"><Icono size={20} /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-zr-text">{it.titulo}</span>
                    <IconoChevron size={16} className="-rotate-90 text-zr-text-muted" />
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-zr-bg px-5 pb-28 pt-[calc(3.5rem+env(safe-area-inset-top))]">
      <div className="space-y-7">
        <BotonVolver href="/unidades" />
        <TarjetaHero
          sobretitulo={enLinea ? 'Unidades' : 'Modo sin conexión'}
          titulo="Sin conexión"
          texto={
            enLinea
              ? 'Las unidades que descargaste, para leerlas aunque no haya internet. Se descargan desde cada unidad.'
              : 'No tienes internet ahora, pero puedes abrir aquí todas las unidades que descargaste en este dispositivo.'
          }
          icono={<IconoDocumento size={24} />}
        />
        {cargando ? (
          <div className="space-y-3">
            <div className="zr-skel h-24 w-full rounded-2xl" />
            <div className="zr-skel h-24 w-full rounded-2xl" />
          </div>
        ) : unidades.length === 0 ? (
          <EstadoVacio
            Icono={IconoDocumento}
            titulo="No has descargado nada"
            explicacion="Cuando tengas internet, entra a una unidad y toca “Descargar unidad” para dejarla disponible aquí sin conexión."
          />
        ) : (
          <div className="space-y-3">
            {unidades.map((u) => (
              <div key={u.unitId} className="zr-card space-y-3 p-5">
                <button
                  type="button"
                  onClick={() => setUnidad(u)}
                  className="flex min-h-11 w-full items-center gap-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold text-zr-text">{u.titulo}</span>
                    <span className="block text-xs text-zr-text-muted">
                      {u.items.length} material{u.items.length === 1 ? '' : 'es'} · {mb(u.bytes)}
                    </span>
                  </span>
                  <IconoChevron size={16} className="-rotate-90 text-zr-text-muted" />
                </button>
                <button
                  type="button"
                  onClick={async () => { await borrarDescarga(u.unitId); await refrescar() }}
                  className="min-h-11 text-xs font-bold text-zr-error"
                >
                  Quitar descarga
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Descargas() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-zr-bg px-5 pt-[calc(3.5rem+env(safe-area-inset-top))]"><div className="zr-skel h-40 w-full rounded-2xl" /></div>}>
      <DescargasInterno />
    </Suspense>
  )
}
