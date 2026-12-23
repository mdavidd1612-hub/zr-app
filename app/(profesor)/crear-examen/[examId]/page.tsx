'use client'

import { Select } from '@/components/ui/Select'
import { useRouter, useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PoliticaRemedialCampos, type PoliticaRemedial } from '@/components/ui/PoliticaRemedial'
import { QuestionEditor } from '@/components/QuestionEditor'
import { Encabezado, Regla, Seccion, Etiqueta } from '@/components/ui/Editorial'
import { BotonVolver } from '@/components/ui/BotonVolver'
import { ordenarCohortesPorPrioridad } from '@/lib/cohortes'
import { ModalEvaluacionAgregada } from '@/components/ui/ModalEvaluacionAgregada'
import { sumaPesoOcupado, mensajeSiExcedePeso } from '@/lib/peso-notas'
import { ImportarPreguntas } from '@/components/ui/ImportarPreguntas'
import type { PreguntaImportada } from '@/lib/importar-preguntas'
import { InputNota } from '@/components/ui/InputNota'
import { isoAInputLocal } from '@/lib/fecha-local'
import { mensajeError } from '@/lib/errores'

type TipoPregunta = 'opcion_multiple' | 'verdadero_falso' | 'redaccion_abierta'

interface Pregunta {
  id: string
  dbId?: string   // id real en la BD (si ya existía); undefined si es nueva
  type: TipoPregunta
  statement: string
  points: number
  options?: Array<{ key: string; text: string }>
  correct_answer?: unknown
  rubric?: string | null
}

const TIPOS: { valor: TipoPregunta; titulo: string; explicacion: string }[] = [
  { valor: 'opcion_multiple',   titulo: 'Opción múltiple',   explicacion: 'De 2 a 6 opciones. Se califica sola.' },
  { valor: 'verdadero_falso',   titulo: 'Verdadero o falso', explicacion: 'Dos opciones. Se califica sola.' },
  { valor: 'redaccion_abierta', titulo: 'Redacción abierta', explicacion: 'La calificas tú con una rúbrica.' },
]

const ETIQUETA_TIPO: Record<TipoPregunta, string> = {
  opcion_multiple: 'Opción múltiple',
  verdadero_falso: 'Verdadero/falso',
  redaccion_abierta: 'Redacción',
}

export default function EditarExamen() {
  const router = useRouter()
  const params = useParams()
  const examId = params.examId as string

  const [cargando, setCargando] = useState(true)
  const [titulo, setTitulo] = useState('')
  const [instrucciones, setInstrucciones] = useState('')
  const [moduloId, setModuloId] = useState('')
  const [modulos, setModulos] = useState<{ id: string; name: string }[]>([])
  const [cohorteId, setCohorteId] = useState('')
  const [cohortes, setCohortes] = useState<{ id: string; name: string }[]>([])
  const [puntajeMaximo, setPuntajeMaximo] = useState(20)
  const [duracion, setDuracion] = useState<number | ''>('')
  // Fecha propia del examen (pendiente de la reunión 7-nov-2026, §8.12).
  const [abreEl, setAbreEl] = useState('')
  const [cierraEl, setCierraEl] = useState('')
  // Modelo de evaluación (migración 176) -- mismos campos que "Crear examen".
  const [tipo, setTipo] = useState<'formativo' | 'certificacion'>('formativo')
  const [notaMinima, setNotaMinima] = useState<number | ''>(10)
  const [intentos, setIntentos] = useState<number | ''>(2)
  const [enfriamiento, setEnfriamiento] = useState<number | ''>(24)
  const [politicaRemedial, setPoliticaRemedial] = useState<PoliticaRemedial>('mejor')
  const [topeRemedial, setTopeRemedial] = useState<number | ''>(80)
  const [preguntasPorIntento, setPreguntasPorIntento] = useState<number | ''>('')
  // Fusión con Notas (H.33, migración 193): este % es lo que vale en la nota
  // del módulo -- se guarda junto con el resto del examen.
  const [peso, setPeso] = useState<number | ''>(0)
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false)
  const [preguntas, setPreguntas] = useState<Pregunta[]>([])
  const [editorAbierto, setEditorAbierto] = useState<TipoPregunta | null>(null)
  const [eligiendoTipo, setEligiendoTipo] = useState(false)
  const [importando, setImportando] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Preguntas eliminadas durante la edición (para borrarlas en la BD al guardar)
  const eliminadasRef = useRef<string[]>([])

  useEffect(() => {
    let vigente = true
    const supabase = createClient()

    async function cargar() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.replace('/login'); return }

      const [{ data: examen }, { data: mods }, { data: cohs }, { data: asig }, { data: pregs }] = await Promise.all([
        // Sin filtrar por teacher_id: la RLS (migración 165, is_admin_up())
        // ya permite a Dirección Académica/super_admin ver y editar
        // CUALQUIER examen, no solo los propios. El filtro .eq('teacher_id',
        // user.id) que había aquí los bloqueaba en el cliente aunque la base
        // sí los dejara entrar -- al entrar a un examen de certificación que
        // no era suyo, la consulta no devolvía nada y la pantalla los
        // regresaba a /crear-examen (bug real reportado por el coordinador,
        // 7-nov-2026). Para un profesor normal, la RLS sigue restringiendo
        // igual que antes (teacher_id propio o módulo que imparte).
        supabase.from('exams').select('*').eq('id', examId).single(),
        supabase.from('modules').select('id, name').order('order_index'),
        // Sin filtrar por dueño: la base entrega las cohortes de los programas donde
        // este profesor tiene módulos asignados (migración 150).
        supabase.from('cohorts').select('id, name').eq('status', 'activa'),
        supabase.from('teacher_module_assignments').select('module_id').eq('teacher_id', user.id),
        supabase.from('exam_questions').select('*').eq('exam_id', examId).order('order_index'),
      ])

      if (!vigente) return
      if (!examen) { router.replace('/crear-examen'); return }

      setTitulo(examen.title ?? '')
      setInstrucciones(examen.instructions ?? '')
      setModuloId(examen.module_id ?? '')
      setCohorteId(examen.cohort_id ?? '')
      setPuntajeMaximo(Number(examen.max_score) || 20)
      setDuracion(examen.duration_minutes ?? '')
      setAbreEl(isoAInputLocal(examen.opens_at))
      setCierraEl(isoAInputLocal(examen.closes_at))
      setTipo(examen.kind === 'certificacion' ? 'certificacion' : 'formativo')
      setNotaMinima(examen.passing_score != null ? Number(examen.passing_score) : 10)
      setIntentos(examen.max_attempts ?? 2)
      setEnfriamiento(examen.cooldown_hours ?? 24)
      setPoliticaRemedial((examen as { retake_policy?: PoliticaRemedial }).retake_policy ?? 'mejor')
      setTopeRemedial((examen as { retake_cap_pct?: number | null }).retake_cap_pct ?? 80)
      setPreguntasPorIntento(examen.questions_per_attempt ?? '')
      setPeso(examen.weight != null ? Number(examen.weight) : 0)
      // Solo los módulos que dicta (más el del propio examen); si no tiene asignados, todos.
      const suyos = new Set((asig ?? []).map((x) => x.module_id))
      setModulos(suyos.size > 0 ? (mods ?? []).filter((m) => suyos.has(m.id) || m.id === examen.module_id) : (mods ?? []))
      setCohortes(ordenarCohortesPorPrioridad(cohs ?? []))
      setPreguntas(
        (pregs ?? []).map((q) => ({
          id: `q${q.id}`,
          dbId: q.id,
          type: q.type as TipoPregunta,
          statement: q.statement,
          points: Number(q.points),
          options: q.options as Pregunta['options'],
          correct_answer: q.correct_answer,
          rubric: q.rubric,
        })),
      )
      setCargando(false)
    }

    cargar()
    return () => { vigente = false }
  }, [router, examId])

  const puntosAsignados = preguntas.reduce((s, q) => s + q.points, 0)
  const esSorteoBanco =
    preguntasPorIntento !== '' &&
    Number(preguntasPorIntento) >= 1 &&
    Number(preguntasPorIntento) < preguntas.length
  const todasValenIgual =
    preguntas.length > 0 && preguntas.every((q) => q.points === preguntas[0].points)
  const puntosEfectivosIntento = esSorteoBanco
    ? todasValenIgual
      ? Math.round(preguntas[0].points * Number(preguntasPorIntento) * 100) / 100
      : -1
    : puntosAsignados
  const puntosCuadran = puntosEfectivosIntento === puntajeMaximo
  const sePuedeGuardar = titulo.trim() !== '' && moduloId !== '' && preguntas.length > 0

  function agregarPregunta(datos: Omit<Pregunta, 'id'>) {
    if (editandoId) {
      setPreguntas((qs) =>
        qs.map((q) => q.id === editandoId ? { ...datos, id: editandoId, dbId: q.dbId } : q)
      )
      setEditandoId(null)
    } else {
      setPreguntas((qs) => [...qs, { id: `q${Date.now()}`, ...datos }])
    }
    setEditorAbierto(null)
  }

  function importarPreguntas(leidas: PreguntaImportada[]) {
    setPreguntas((qs) => [
      ...qs,
      ...leidas.map((p, i) => ({
        id: `qimp${Date.now()}-${i}`,
        type: p.type,
        statement: p.statement,
        points: p.points,
        options: p.options,
        correct_answer: p.correct_answer ?? undefined,
        rubric: p.rubric,
      })),
    ])
    setImportando(false)
  }

  function iniciarEdicion(pregunta: Pregunta) {
    setEditandoId(pregunta.id)
    setEditorAbierto(pregunta.type)
    setEligiendoTipo(false)
  }

  function eliminarPregunta(id: string) {
    const q = preguntas.find((p) => p.id === id)
    if (q?.dbId) eliminadasRef.current.push(q.dbId)
    setPreguntas((qs) => qs.filter((p) => p.id !== id))
  }

  async function guardar() {
    if (!sePuedeGuardar) return
    setError(null)

    const pesoNuevo = peso === '' ? 0 : peso

    // Pedido explícito del coordinador (reunión 7-nov-2026): una certificación
    // no tiene sentido que valga 0% -- una práctica sí puede.
    if (tipo === 'certificacion' && pesoNuevo <= 0) {
      setError('Una certificación tiene que valer más de 0% en la nota del módulo.')
      return
    }

    // Decisión del coordinador (20-nov-2026): el 2.º intento tiene tope (por
    // defecto 80 %). Si la nota mínima pasa ese tope, el remedial nunca podría
    // aprobar: no se deja guardar ese caso imposible.
    {
      const intentosN = intentos === '' ? (tipo === 'certificacion' ? 1 : 2) : intentos
      const topeN = topeRemedial === '' ? 80 : topeRemedial
      const minimaN = notaMinima === '' ? 10 : notaMinima
      const techo = Math.round(puntajeMaximo * topeN) / 100
      if (tipo === 'certificacion' && intentosN > 1 && minimaN > techo) {
        setError(`Con el tope del remedial (${topeN} %), lo máximo que se puede sacar en el 2.º intento es ${techo}. Baja la nota mínima a ${techo} o menos, o sube el tope.`)
        return
      }
    }

    setGuardando(true)

    const supabase = createClient()

    if (pesoNuevo > 0) {
      const { data: definicion } = await supabase
        .from('manual_exam_definitions')
        .select('id')
        .eq('source_exam_id', examId)
        .maybeSingle()
      const ocupado = await sumaPesoOcupado(supabase, moduloId, cohorteId || null, definicion?.id)
      const msg = mensajeSiExcedePeso(ocupado, pesoNuevo)
      if (msg) { setError(msg); setGuardando(false); return }
    }

    // 1. Actualizar metadatos del examen
    const { error: falloExamen } = await supabase
      .from('exams')
      .update({
        title: titulo.trim(),
        instructions: instrucciones.trim() || null,
        module_id: moduloId,
        cohort_id: cohorteId || null,
        max_score: puntajeMaximo,
        duration_minutes: duracion === '' ? null : duracion,
        opens_at: abreEl ? new Date(abreEl).toISOString() : null,
        closes_at: cierraEl ? new Date(cierraEl).toISOString() : null,
        kind: tipo,
        passing_score: tipo === 'certificacion' ? (notaMinima === '' ? 10 : notaMinima) : 10,
        max_attempts: intentos === '' ? (tipo === 'certificacion' ? 1 : 2) : intentos,
        cooldown_hours: enfriamiento === '' ? 24 : enfriamiento,
        retake_policy: politicaRemedial as never,
        retake_cap_pct: (topeRemedial === '' ? null : topeRemedial) as never,
        questions_per_attempt:
          preguntasPorIntento === '' || Number(preguntasPorIntento) >= preguntas.length
            ? null
            : Math.max(1, Number(preguntasPorIntento)),
        weight: peso === '' ? 0 : peso,
      })
      .eq('id', examId)

    if (falloExamen) {
      setError(mensajeError(falloExamen.message))
      setGuardando(false)
      return
    }

    // 2. Borrar preguntas eliminadas
    if (eliminadasRef.current.length > 0) {
      await supabase.from('exam_questions').delete().in('id', eliminadasRef.current)
      eliminadasRef.current = []
    }

    // 3. Upsert de preguntas (insertar nuevas, actualizar existentes)
    const preguntasParaUpsert = preguntas.map((q, i) => ({
      ...(q.dbId ? { id: q.dbId } : {}),
      exam_id: examId,
      order_index: i + 1,
      type: q.type,
      statement: q.statement,
      points: q.points,
      options: q.options ?? null,
      correct_answer: (q.correct_answer ?? null) as never,
      rubric: q.rubric ?? null,
    }))

    // Se separan existentes (con id) y nuevas (sin id): mezclarlas en un solo
    // upsert hace que PostgREST mande id = null para las nuevas y la base
    // rechace todo ("null value in column id of relation exam_questions",
    // reportado por el profesor Arjona el 18-nov-2026).
    const existentes = preguntasParaUpsert.filter((q) => 'id' in q)
    const nuevas = preguntasParaUpsert.filter((q) => !('id' in q))

    if (existentes.length > 0) {
      const { error: falloExist } = await supabase
        .from('exam_questions')
        .upsert(existentes as typeof preguntasParaUpsert, { onConflict: 'id' })
      if (falloExist) {
        setError(mensajeError(falloExist.message))
        setGuardando(false)
        return
      }
    }
    if (nuevas.length > 0) {
      const { error: falloNuevas } = await supabase
        .from('exam_questions')
        .insert(nuevas)
      if (falloNuevas) {
        setError(mensajeError(falloNuevas.message))
        setGuardando(false)
        return
      }
    }

    setGuardando(false)
    setMostrarConfirmacion(true)
  }

  if (cargando) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-zr-text-muted">Cargando examen…</p>
      </div>
    )
  }

  return (
    <div className="space-y-11 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-10">
      <BotonVolver href="/crear-examen" />

      <Encabezado
        sobretitulo="Docencia"
        titulo="Editar examen"
        descripcion="Los cambios se guardan como borrador. Publica cuando los puntos cuadren."
      />

      <Regla delay={60} />

      {/* 01 — DATOS */}
      <Seccion numero={1} titulo="Datos del examen" delay={120}>
        <div className="zr-card space-y-5 p-6">
          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">Título</label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">
              Instrucciones <span className="font-normal text-zr-text-muted">(opcional)</span>
            </label>
            <textarea
              value={instrucciones}
              onChange={(e) => setInstrucciones(e.target.value)}
              className="min-h-20 w-full resize-none rounded-lg border border-zr-border bg-zr-bg px-4 py-3 text-base text-zr-text focus:border-zr-blue focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Módulo</label>
              <Select
                value={moduloId}
                onChange={(e) => setModuloId(e.target.value)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              >
                {modulos.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Programa</label>
              <Select
                value={cohorteId}
                onChange={(e) => setCohorteId(e.target.value)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              >
                <option value="">Todos los programas</option>
                {cohortes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">Puntaje máximo</label>
              <InputNota value={puntajeMaximo} onChange={(v) => setPuntajeMaximo(v === '' ? 0 : v)} min={1} className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none" />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                Duración <span className="font-normal text-zr-text-muted">(min)</span>
              </label>
              <input
                type="number" min={1} value={duracion}
                onChange={(e) => setDuracion(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="Sin límite"
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
            </div>
          </div>

          {/* Fecha propia del examen (pendiente de la reunión 7-nov-2026). */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                Se abre <span className="font-normal text-zr-text-muted">(opcional)</span>
              </label>
              <input
                type="datetime-local" value={abreEl}
                onChange={(e) => setAbreEl(e.target.value)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-zr-text-muted">Antes de esta fecha, el examen se ve bloqueado.</p>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                Se cierra <span className="font-normal text-zr-text-muted">(opcional)</span>
              </label>
              <input
                type="datetime-local" value={cierraEl}
                onChange={(e) => setCierraEl(e.target.value)}
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base text-zr-text focus:border-zr-blue focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-zr-text-muted">Pasada esta fecha, ya no se puede empezar un intento.</p>
            </div>
          </div>

          {/* Modelo de evaluación (migración 176) -- mismo bloque que "Crear examen". */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-zr-text">¿Qué tipo de examen es?</label>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTipo('formativo')}
                className={`rounded-lg border p-4 text-left transition-colors ${
                  tipo === 'formativo' ? 'border-zr-blue bg-zr-blue/8' : 'border-zr-border bg-zr-bg'
                }`}
              >
                <p className="text-sm font-bold text-zr-text">Práctica</p>
                <p className="mt-1 text-xs text-zr-text-muted">No bloquea nada. El estudiante practica.</p>
              </button>
              <button
                type="button"
                onClick={() => setTipo('certificacion')}
                className={`rounded-lg border p-4 text-left transition-colors ${
                  tipo === 'certificacion' ? 'border-zr-blue bg-zr-blue/8' : 'border-zr-border bg-zr-bg'
                }`}
              >
                <p className="text-sm font-bold text-zr-text">Certificación</p>
                <p className="mt-1 text-xs text-zr-text-muted">Hay que aprobarlo para abrir la unidad siguiente.</p>
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {tipo === 'certificacion' && (
              <div>
                <label className="mb-2 block text-sm font-semibold text-zr-text">
                  Nota mínima <span className="font-normal text-zr-text-muted">(sobre {puntajeMaximo})</span>
                </label>
                <InputNota value={notaMinima} onChange={setNotaMinima} min={1} max={puntajeMaximo} className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none" />
              </div>
            )}
            {/* Pedido explícito del coordinador (8-nov-2026): una certificación
                siempre es un solo intento -- no se preguntan estos dos campos. */}
            {(
              <>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zr-text">{tipo === 'certificacion' ? 'Intentos (el 2.º es el remedial)' : 'Intentos'}</label>
                  <input
                    type="number" min={1} value={intentos}
                    onChange={(e) => setIntentos(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zr-text">
                    Espera entre intentos <span className="font-normal text-zr-text-muted">(h)</span>
                  </label>
                  <input
                    type="number" min={0} value={enfriamiento}
                    onChange={(e) => setEnfriamiento(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none"
                  />
                </div>
            {(intentos === '' || Number(intentos) > 1) && (
              <PoliticaRemedialCampos
                politica={politicaRemedial}
                onPolitica={setPoliticaRemedial}
                tope={topeRemedial}
                onTope={setTopeRemedial}
              />
            )}
              </>
            )}
            <div>
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                % que vale en la nota del módulo
              </label>
              <InputNota value={peso} onChange={setPeso} min={0} max={100} className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-base tabular-nums text-zr-text focus:border-zr-blue focus:outline-none" />
              <p className="mt-1.5 text-xs text-zr-text-muted">
                Este examen ya es una evaluación en Notas -- no hay que crearla ahí aparte.
              </p>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-2 block text-sm font-semibold text-zr-text">
                Preguntas por intento <span className="font-normal text-zr-text-muted">(opcional: banco aleatorio)</span>
              </label>
              <input
                type="number"
                min={1}
                value={preguntasPorIntento}
                onChange={(e) =>
                  setPreguntasPorIntento(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))
                }
                placeholder="Dejar vacío para mostrar todas las preguntas"
                className="w-full rounded-lg border border-zr-border bg-zr-bg px-4 py-3.5 text-sm tabular-nums text-zr-text placeholder-zr-text-muted focus:border-zr-blue focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-zr-text-muted">
                Si cargas más preguntas en el banco y eliges cuántas sortear aquí (todas con igual puntaje), cada intento mostrará una selección aleatoria distinta.
              </p>
            </div>
          </div>
        </div>
      </Seccion>

      {/* 02 — PREGUNTAS */}
      <Seccion numero={2} titulo="Preguntas" delay={200}>
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-5 py-4 ${
          puntosCuadran
            ? 'border-zr-success/30 bg-zr-success/10 text-zr-success'
            : 'border-zr-error/30 bg-zr-error/10 text-zr-error'
        }`}>
          <p className="text-sm font-bold">
            {esSorteoBanco
              ? `Sorteo activo (${preguntasPorIntento} de ${preguntas.length} preg.): ${
                  todasValenIgual ? `${puntosEfectivosIntento} / ${puntajeMaximo} pts por intento` : 'ponle el mismo puntaje a todas las preguntas del banco'
                }`
              : `Puntos asignados: ${puntosAsignados} / ${puntajeMaximo}`}
          </p>
          {!puntosCuadran && !esSorteoBanco && (
            <p className="text-xs font-medium">
              {puntosAsignados < puntajeMaximo ? `Faltan ${puntajeMaximo - puntosAsignados}` : `Sobran ${puntosAsignados - puntajeMaximo}`}
            </p>
          )}
        </div>

        {preguntas.length > 0 && !editorAbierto && (
          <div className="space-y-3">
            {preguntas.map((q, i) => (
              <div key={q.id} className="zr-card space-y-3 p-5">
                <div className="flex items-start gap-4">
                  <span className="zr-metric w-8 shrink-0 pt-0.5 text-lg text-zr-blue">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-zr-text">{q.statement}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Etiqueta tono="info">{ETIQUETA_TIPO[q.type]}</Etiqueta>
                      <Etiqueta tono="neutro">{q.points} pts</Etiqueta>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-3 border-t border-zr-border pt-3">
                  <button
                    onClick={() => iniciarEdicion(q)}
                    className="rounded px-3 py-1.5 text-sm font-semibold text-zr-blue transition-colors hover:bg-zr-blue/8"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => eliminarPregunta(q.id)}
                    className="rounded px-3 py-1.5 text-sm font-semibold text-zr-text-muted transition-colors hover:text-zr-error"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {editorAbierto ? (
          <QuestionEditor
            type={editorAbierto}
            onSave={agregarPregunta}
            onCancel={() => { setEditorAbierto(null); setEditandoId(null) }}
            initialData={editandoId ? preguntas.find((q) => q.id === editandoId) as never : undefined}
            modoEdicion={!!editandoId}
          />
        ) : eligiendoTipo ? (
          <div className="zr-card space-y-3 p-5">
            <p className="text-sm font-semibold text-zr-text">¿Qué tipo de pregunta?</p>
            {TIPOS.map((t) => (
              <button
                key={t.valor}
                onClick={() => { setEditorAbierto(t.valor); setEligiendoTipo(false) }}
                className="w-full rounded-lg border border-zr-border bg-zr-bg p-4 text-left transition-colors hover:border-zr-blue/45"
              >
                <p className="text-base font-semibold text-zr-text">{t.titulo}</p>
                <p className="mt-1 text-sm text-zr-text-muted">{t.explicacion}</p>
              </button>
            ))}
            <button onClick={() => setEligiendoTipo(false)} className="w-full rounded-lg px-4 py-3 text-sm font-semibold text-zr-text-muted">
              Cancelar
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              onClick={() => setEligiendoTipo(true)}
              className="w-full rounded-lg border border-dashed border-zr-border px-6 py-5 text-sm font-semibold text-zr-blue transition-colors hover:border-zr-blue/45 hover:bg-zr-blue/5"
            >
              + Agregar pregunta
            </button>
            <button
              onClick={() => setImportando(true)}
              className="w-full rounded-lg px-4 py-2 text-xs font-bold text-zr-text-muted"
            >
              Importar preguntas desde Word/Excel/CSV
            </button>
          </div>
        )}
      </Seccion>

      <div className="space-y-4">
        {error && (
          <p className="rounded-lg border border-zr-error/30 bg-zr-error/12 px-4 py-3 text-sm font-medium text-zr-error">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => router.push('/crear-examen')}
            className="flex-1 rounded-lg border border-zr-border px-6 py-4 text-base font-semibold text-zr-text"
          >
            Cancelar
          </button>
          <button
            onClick={guardar}
            disabled={!sePuedeGuardar || guardando}
            className="flex-1 rounded-lg bg-zr-blue px-6 py-4 text-base font-bold text-white transition-colors hover:bg-zr-blue-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {mostrarConfirmacion && (
        <ModalEvaluacionAgregada
          peso={typeof peso === 'number' ? peso : 0}
          modo="actualizada"
          onCerrar={() => router.push('/crear-examen')}
        />
      )}

      {importando && (
        <ImportarPreguntas onImportar={importarPreguntas} onCerrar={() => setImportando(false)} />
      )}
    </div>
  )
}
