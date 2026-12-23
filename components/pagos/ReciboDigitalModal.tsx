'use client'

import { CANALES_PAGO, TIPOS_PAGO, fmtTasa, fmtUSD, fmtVES, type CanalPago, type TipoPago } from '@/lib/bcv'
import { IconoCerrar, IconoCheck } from '@/components/ui/Iconos'

export interface DatosReciboZRCash {
  folio: string
  nombreEstudiante: string
  cedulaEstudiante: string
  programa?: string | null
  fechaPago: string
  periodo: string
  tipoPago: TipoPago
  concepto?: string | null
  canal: CanalPago
  bancoOrigen?: string | null
  referencia?: string | null
  montoUsd: number
  montoVes: number
  tasaBcv: number
}

export function ReciboDigitalModal({
  datos,
  onClose,
}: {
  datos: DatosReciboZRCash | null
  onClose: () => void
}) {
  if (!datos) return null

  const etiquetaTipo = TIPOS_PAGO.find((t) => t.id === datos.tipoPago)?.label ?? datos.tipoPago
  const etiquetaCanal = CANALES_PAGO.find((c) => c.id === datos.canal)?.label ?? datos.canal

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#111111]/15 bg-white text-[#111111] shadow-2xl sm:rounded-3xl"
      >
        {/* Cabecera ZR Cash */}
        <div className="flex items-start justify-between gap-3 bg-[#FFE600] p-5 text-[#111111]">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-zr-cash-192.png"
              alt="ZR Cash"
              width={42}
              height={42}
              className="h-10.5 w-10.5 rounded-xl ring-2 ring-[#111111]/15"
            />
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#111111]/75">
                Comprobante verificado
              </p>
              <h3 className="text-lg font-black tracking-tight text-[#111111]">
                Recibo Digital ZR Cash
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar recibo"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111]/10 text-[#111111] hover:bg-[#111111]/20"
          >
            <IconoCerrar size={16} />
          </button>
        </div>

        {/* Sello y Monto */}
        <div className="border-b border-dashed border-zinc-300 bg-[#111111] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
              <IconoCheck size={14} />
              VALIDADO POR ADMINISTRACIÓN
            </span>
            <span className="font-mono text-xs font-bold text-[#FFE600]">{datos.folio}</span>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-3">
            <p className="text-3xl font-black tabular-nums text-white">{fmtUSD(datos.montoUsd)}</p>
            <p className="text-sm font-extrabold tabular-nums text-[#FFE600]">
              {fmtVES(datos.montoVes)}
            </p>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            Tasa oficial BCV aplicada ({datos.fechaPago}): {fmtTasa(datos.tasaBcv)} / $
          </p>
        </div>

        {/* Detalles del recibo */}
        <div className="space-y-2.5 p-5 text-xs">
          <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
            <span className="text-zinc-500">Estudiante</span>
            <span className="text-right font-bold text-[#111111]">{datos.nombreEstudiante}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
            <span className="text-zinc-500">Cédula</span>
            <span className="font-bold tabular-nums text-[#111111]">{datos.cedulaEstudiante || '—'}</span>
          </div>
          {datos.programa && (
            <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
              <span className="text-zinc-500">Programa / Corte</span>
              <span className="text-right font-bold text-[#111111]">{datos.programa}</span>
            </div>
          )}
          <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
            <span className="text-zinc-500">Concepto</span>
            <span className="text-right font-bold text-[#111111]">
              {datos.concepto || etiquetaTipo} ({datos.periodo})
            </span>
          </div>
          <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
            <span className="text-zinc-500">Método</span>
            <span className="text-right font-semibold text-[#111111]">
              {etiquetaCanal}
              {datos.bancoOrigen ? ` · ${datos.bancoOrigen}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2">
            <span className="text-zinc-500">Referencia bancaria</span>
            <span className="font-mono font-bold text-[#111111]">{datos.referencia || 'Taquilla'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-zinc-500">Fecha del pago</span>
            <span className="font-bold text-[#111111]">{datos.fechaPago}</span>
          </div>

          <div className="flex gap-2 pt-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-11 flex-1 rounded-full bg-[#111111] text-xs font-black text-[#FFE600] hover:bg-zinc-800"
            >
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-full border border-zinc-300 px-5 text-xs font-bold text-[#111111]"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
