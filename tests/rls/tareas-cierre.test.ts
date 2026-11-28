import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!
const PASS = 'Prueba123!'

const admin = createClient(URL, SERVICE_KEY)

async function entrar() {
  const cliente = createClient(URL, ANON)
  const { data, error } = await cliente.auth.signInWithPassword({
    email: 'V-30000001@estudiante.zrmecademy.com',
    password: PASS,
  })
  if (error) throw error
  return { cliente, id: data.user!.id }
}

describe('Cierre de tareas — el estudiante deja de entregar, el personal sigue calificando', () => {
  let estudiante: Awaited<ReturnType<typeof entrar>>
  let unidadCerrada = ''
  let unidadAbierta = ''
  let tareaUnidadCerrada = ''
  let tareaVencida = ''
  const rutasPrueba: string[] = []

  beforeAll(async () => {
    estudiante = await entrar()
    const { data: fila, error } = await admin
      .from('students').select('cohort_id, cohorts(current_module_id)')
      .eq('id', estudiante.id).single()
    if (error || !fila) throw error ?? new Error('No se encontró la cohorte del estudiante')

    const cohorte = fila as unknown as { cohort_id: string; cohorts: { current_module_id: string } }
    const moduleId = cohorte.cohorts.current_module_id
    const { data: ultima } = await admin.from('units')
      .select('order_index').eq('module_id', moduleId)
      .order('order_index', { ascending: false }).limit(1).maybeSingle()
    const base = (ultima?.order_index ?? 0) + 10

    const { data: cerrada, error: errorCerrada } = await admin.from('units').insert({
      module_id: moduleId,
      cohort_id: cohorte.cohort_id,
      title: 'Prueba — unidad cerrada para entregas',
      order_index: base,
      open_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      manual_status: 'cerrada',
    }).select('id').single()
    if (errorCerrada || !cerrada) throw errorCerrada ?? new Error('No se pudo crear unidad cerrada')
    unidadCerrada = cerrada.id

    const { data: abierta, error: errorAbierta } = await admin.from('units').insert({
      module_id: moduleId,
      cohort_id: cohorte.cohort_id,
      title: 'Prueba — unidad abierta con tarea vencida',
      order_index: base + 1,
      open_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    }).select('id').single()
    if (errorAbierta || !abierta) throw errorAbierta ?? new Error('No se pudo crear unidad abierta')
    unidadAbierta = abierta.id

    const { data: tarea1, error: errorTarea1 } = await admin.from('assignments').insert({
      unit_id: unidadCerrada,
      title: 'Prueba — tarea en unidad cerrada',
    }).select('id').single()
    if (errorTarea1 || !tarea1) throw errorTarea1 ?? new Error('No se pudo crear tarea cerrada')
    tareaUnidadCerrada = tarea1.id

    const { data: tarea2, error: errorTarea2 } = await admin.from('assignments').insert({
      unit_id: unidadAbierta,
      title: 'Prueba — primera entrega tardía',
      due_at: new Date(Date.now() - 60 * 1000).toISOString(),
    }).select('id').single()
    if (errorTarea2 || !tarea2) throw errorTarea2 ?? new Error('No se pudo crear tarea vencida')
    tareaVencida = tarea2.id
  })

  afterAll(async () => {
    if (rutasPrueba.length) await admin.storage.from('tareas').remove(rutasPrueba)
    if (tareaUnidadCerrada) await admin.from('assignments').delete().eq('id', tareaUnidadCerrada)
    if (tareaVencida) await admin.from('assignments').delete().eq('id', tareaVencida)
    if (unidadCerrada) await admin.from('units').delete().eq('id', unidadCerrada)
    if (unidadAbierta) await admin.from('units').delete().eq('id', unidadAbierta)
    if (estudiante) await estudiante.cliente.auth.signOut()
  })

  it('permite consultar la tarea cerrada, pero rechaza tanto la subida como el INSERT de entrega', async () => {
    const { data: visible } = await estudiante.cliente.from('assignments')
      .select('id').eq('id', tareaUnidadCerrada)
    expect(visible).toHaveLength(1)

    const { error: insertError } = await estudiante.cliente.from('submissions').insert({
      assignment_id: tareaUnidadCerrada,
      student_id: estudiante.id,
      file_path: `${estudiante.id}/${tareaUnidadCerrada}-cierre.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 100,
    })
    expect(insertError).not.toBeNull()
    expect(insertError?.message).toContain('unidad está cerrada')

    const ruta = `${estudiante.id}/${tareaUnidadCerrada}-${crypto.randomUUID()}.pdf`
    const { error: storageError } = await estudiante.cliente.storage.from('tareas')
      .upload(ruta, new Blob(['%PDF-1.4\n']), { contentType: 'application/pdf' })
    if (!storageError) rutasPrueba.push(ruta)
    expect(storageError).not.toBeNull()
  })

  it('conserva la primera entrega tardía mientras la unidad siga abierta y bloquea su reemplazo', async () => {
    const primeraRuta = `${estudiante.id}/${tareaVencida}-${crypto.randomUUID()}.pdf`
    const { error: storageError } = await estudiante.cliente.storage.from('tareas')
      .upload(primeraRuta, new Blob(['%PDF-1.4\n']), { contentType: 'application/pdf' })
    expect(storageError).toBeNull()
    rutasPrueba.push(primeraRuta)

    const { error: primeraEntregaError } = await estudiante.cliente.from('submissions').insert({
      assignment_id: tareaVencida,
      student_id: estudiante.id,
      file_path: primeraRuta,
      mime_type: 'application/pdf',
      size_bytes: 100,
    })
    expect(primeraEntregaError).toBeNull()

    const segundoArchivo = `${estudiante.id}/${tareaVencida}-${crypto.randomUUID()}.pdf`
    const { error: reemplazoStorageError } = await estudiante.cliente.storage.from('tareas')
      .upload(segundoArchivo, new Blob(['%PDF-1.4\n']), { contentType: 'application/pdf' })
    expect(reemplazoStorageError).not.toBeNull()

    const { error: reemplazoError } = await estudiante.cliente.from('submissions').insert({
      assignment_id: tareaVencida,
      student_id: estudiante.id,
      file_path: segundoArchivo,
      mime_type: 'application/pdf',
      size_bytes: 100,
    })
    expect(reemplazoError).not.toBeNull()
    expect(reemplazoError?.message).toContain('no puedes reemplazar')
  })
})
