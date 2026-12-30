import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * generar-casos · Actualizado en v2.15 para soportar DOS modos:
 *  1. mode = 'banco': genera un lote (5, 10 o 15) de casos técnicos basados en
 *     el módulo (nombre, resumen corto/largo, competencias y títulos de unidades)
 *     y los guarda en `practice_cases` como borrador IA listos para que el
 *     profesor/Dirección los revise, apruebe y programe por día.
 *  2. Modo clásico (sin mode='banco'): cron diario que genera 1 caso en `ai_cases`.
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

function errorResponse(code: string, message: string, status = 400) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function okResponse(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function userClient(req: Request) {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } },
  )
}

function adminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
}

const NOMBRE_DIA = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes']

interface CasoBancoIA {
  title?: string
  vehicle_context?: string
  difficulty?: string
  scenario?: string
  symptoms?: string[]
  mc_options?: { key: string; text: string }[]
  mc_correct_key?: string
  measure_options?: { key: string; text: string }[]
  measure_correct_key?: string
  correct_diagnosis?: string
  solution_explanation?: string
  reference_hypothesis?: string
  reference_measurements?: string
  reference_reasoning?: string
}

async function llamarLLM(apiKey: string, prompt: string, maxTokens = 2400): Promise<string | null> {
  for (let intento = 1; intento <= 2; intento++) {
    const respuesta = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'meta/llama-3.2-11b-vision-instruct',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.65,
        max_tokens: maxTokens,
      }),
    })
    if (!respuesta.ok) {
      console.error(`generar-casos: intento ${intento}, NVIDIA respondió`, respuesta.status, await respuesta.text())
      continue
    }
    const cuerpo = await respuesta.json()
    const texto = cuerpo.choices?.[0]?.message?.content
    if (texto) return String(texto)
  }
  return null
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { moduleId, weekday, mode, cantidad, cohortId } = body as {
      moduleId?: string
      weekday?: number
      mode?: string
      cantidad?: number
      cohortId?: string | null
    }

    if (!moduleId) {
      return errorResponse('DATOS_INVALIDOS', 'Falta moduleId')
    }

    const cronSecret = req.headers.get('x-cron-secret')
    const esCron = Boolean(cronSecret) && cronSecret === Deno.env.get('CRON_SECRET')

    let generatedBy: string | null = null
    if (!esCron) {
      const user = userClient(req)
      const { data: { user: authUser }, error: authError } = await user.auth.getUser()
      if (authError || !authUser) return errorResponse('NO_AUTORIZADO', 'Token inválido', 403)

      const [{ data: perfil }, { data: rolesExtra }] = await Promise.all([
        user.from('profiles').select('role').eq('id', authUser.id).single(),
        user.from('profile_roles').select('role').eq('profile_id', authUser.id),
      ])
      const roles = [perfil?.role, ...(rolesExtra ?? []).map((r: { role: string }) => r.role)]
      if (!roles.some((r) => ['profesor', 'admin', 'super_admin', 'direccion_academica'].includes(r ?? ''))) {
        return errorResponse('NO_AUTORIZADO', 'Solo personal puede generar casos', 403)
      }
      generatedBy = authUser.id
    }

    const admin = adminClient()
    const { data: modulo } = await admin
      .from('modules')
      .select('id, name, description, resumen_largo, competencias')
      .eq('id', moduleId)
      .single()

    if (!modulo) return errorResponse('MODULO_NO_ENCONTRADO', 'El módulo no existe')

    const apiKey = Deno.env.get('NVIDIA_API_KEY')
    if (!apiKey) return errorResponse('SIN_CONFIGURAR', 'Falta la clave NVIDIA_API_KEY en el servidor', 500)

    // =========================================================================
    // MODO BANCO: Genera lote de casos IA en `practice_cases` (borradores)
    // =========================================================================
    if (mode === 'banco') {
      if (!generatedBy) return errorResponse('NO_AUTORIZADO', 'Se requiere usuario autenticado', 403)

      const totalPedir = Math.min(15, Math.max(1, Number(cantidad) || 5))
      // Pedimos en tandas de hasta 5 para evitar respuestas truncadas en el LLM
      const tandas: number[] = []
      let restante = totalPedir
      while (restante > 0) {
        const lote = Math.min(5, restante)
        tandas.push(lote)
        restante -= lote
      }

      const [{ data: comps }, { data: units }, { data: materiales }] = await Promise.all([
        admin.from('module_competencies').select('titulo, semana').eq('module_id', moduleId).order('semana').order('orden'),
        admin.from('units').select('id, title, description').eq('module_id', moduleId).order('order_index').limit(12),
        admin
          .from('content_items')
          .select('title, type, description, original_name, week_number, extracted_text')
          .eq('module_id', moduleId)
          .neq('approval_status', 'rechazado')
          .order('week_number', { ascending: true, nullsFirst: false })
          .limit(20),
      ])

      const unitIds = (units ?? []).map((u: { id: string }) => u.id)
      const { data: tareas } = unitIds.length > 0
        ? await admin.from('assignments').select('title, instructions').in('unit_id', unitIds).limit(10)
        : { data: [] as { title: string; instructions?: string | null }[] }

      const compsTabla = (comps ?? [])
        .map((c: { titulo: string; semana?: number | null }) => `- ${c.titulo}${c.semana ? ` (sem. ${c.semana})` : ''}`)
      const compsArray = Array.isArray(modulo.competencias)
        ? (modulo.competencias as string[]).map((t) => `- ${t}`)
        : []
      const textoComps = [...compsTabla, ...compsArray].join('\n')
      const textoUnits = (units ?? [])
        .map((u: { title: string; description?: string | null }) => `- ${u.title}${u.description ? `: ${u.description.slice(0, 140)}` : ''}`)
        .join('\n')
      const textoMateriales = (materiales ?? [])
        .map((m: { title: string; type: string; description?: string | null; original_name?: string | null; week_number?: number | null; extracted_text?: string | null }) => {
          const sem = m.week_number ? ` [Sem ${m.week_number}]` : ''
          const det = m.description
            ? `: ${m.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, m.type === 'texto' ? 500 : 180)}`
            : ''
          const ext = m.extracted_text
            ? ` | Extracto: ${m.extracted_text.replace(/\s+/g, ' ').trim().slice(0, 600)}`
            : ''
          return `- (${m.type})${sem} ${m.title}${det}${ext}`
        })
        .join('\n')
      const textoTareas = (tareas ?? [])
        .map((t: { title: string; instructions?: string | null }) => `- ${t.title}${t.instructions ? `: ${t.instructions.slice(0, 140)}` : ''}`)
        .join('\n')

      const insertados: string[] = []

      for (let t = 0; t < tandas.length; t++) {
        const n = tandas[t]
        const promptBanco = `Eres un instructor senior de mecánica automotriz en Venezuela (ZR Mecademy).
Genera EXACTAMENTE ${n} casos prácticos de diagnóstico automotriz REALISTAS Y VARIADOS (tanda ${t + 1} de ${tandas.length}) basados en este módulo y su material cargado:

Módulo: ${modulo.name}
Resumen corto: ${modulo.description ?? 'Sin resumen'}
Resumen extenso: ${(modulo.resumen_largo ?? '').slice(0, 600)}
${textoComps ? `Competencias del módulo:\n${textoComps}` : ''}
${textoUnits ? `Unidades del módulo:\n${textoUnits}` : ''}
${textoMateriales ? `Guías, presentaciones y materiales cargados en el módulo:\n${textoMateriales.slice(0, 3600)}` : ''}
${textoTareas ? `Tareas prácticas asignadas:\n${textoTareas.slice(0, 800)}` : ''}

Reglas:
- Español claro de Venezuela (sin jerga rara ni marcas inventadas).
- Cada caso debe incentivar a aplicar lo visto en este módulo.
- Alterna dificultad: "basica", "media", "avanzada".
- Incluye 4 opciones para diagnóstico principal (mc_options con keys A, B, C, D) y 4 opciones para "¿qué medirías/harías primero?" (measure_options con keys A, B, C, D).
- Responde EXCLUSIVAMENTE un arreglo JSON válido (sin texto antes ni después):
[
  {
    "title": "Título corto y claro",
    "vehicle_context": "Ej. Sedán 1.6L MPFI · batería 12.4V",
    "difficulty": "basica",
    "scenario": "Escenario realista de 2 a 4 líneas",
    "symptoms": ["Síntoma 1", "Síntoma 2", "Síntoma 3"],
    "mc_options": [{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],
    "mc_correct_key": "B",
    "measure_options": [{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],
    "measure_correct_key": "A",
    "correct_diagnosis": "Causa raíz concreta",
    "solution_explanation": "Cómo se solucionó en taller y por qué",
    "reference_hypothesis": "Hipótesis principal esperada",
    "reference_measurements": "Secuencia correcta de comprobaciones",
    "reference_reasoning": "Razonamiento técnico breve"
  }
]`

        const crudo = await llamarLLM(apiKey, promptBanco, 2800)
        if (!crudo) continue

        let lista: CasoBancoIA[] = []
        try {
          const match = crudo.match(/\[[\s\S]*\]/)
          lista = JSON.parse(match ? match[0] : crudo)
        } catch {
          console.error('generar-casos banco: JSON inválido en tanda', t + 1)
          continue
        }

        if (!Array.isArray(lista)) continue

        const rows = lista
          .filter((c) => c && c.title && c.scenario && String(c.scenario).trim().length >= 10)
          .map((c) => {
            const dif = c.difficulty === 'basica' || c.difficulty === 'avanzada' ? c.difficulty : 'media'
            return {
              module_id: moduleId,
              cohort_id: cohortId || null,
              kind: 'sintetico',
              source_type: 'ia',
              status: 'borrador',
              difficulty: dif,
              xp_reward: dif === 'avanzada' ? 40 : dif === 'basica' ? 20 : 25,
              title: String(c.title).trim().slice(0, 175),
              vehicle_context: c.vehicle_context ? String(c.vehicle_context).trim() : null,
              scenario: String(c.scenario).trim(),
              symptoms: Array.isArray(c.symptoms) ? c.symptoms.map(String).filter(Boolean).slice(0, 6) : [],
              mc_options: Array.isArray(c.mc_options) ? c.mc_options.slice(0, 4) : [],
              mc_correct_key: c.mc_correct_key ? String(c.mc_correct_key).toUpperCase().slice(0, 1) : 'A',
              measure_options: Array.isArray(c.measure_options) ? c.measure_options.slice(0, 4) : [],
              measure_correct_key: c.measure_correct_key ? String(c.measure_correct_key).toUpperCase().slice(0, 1) : 'A',
              correct_diagnosis: String(c.correct_diagnosis ?? '').trim(),
              solution_explanation: String(c.solution_explanation ?? '').trim(),
              reference_hypothesis: String(c.reference_hypothesis ?? '').trim(),
              reference_measurements: String(c.reference_measurements ?? '').trim(),
              reference_reasoning: String(c.reference_reasoning ?? '').trim(),
              is_prototype: true,
              created_by: generatedBy,
            }
          })

        if (rows.length > 0) {
          const { data: saved, error: errIns } = await admin
            .from('practice_cases')
            .insert(rows)
            .select('id')
          if (!errIns && saved) {
            insertados.push(...saved.map((r: { id: string }) => r.id))
          } else if (errIns) {
            console.error('generar-casos banco: error al insertar', errIns.message)
          }
        }
      }

      if (insertados.length === 0) {
        return errorResponse('IA_NO_DISPONIBLE', 'No se pudieron generar los casos en este momento. Intenta nuevamente.', 502)
      }

      return okResponse({ ok: true, generados: insertados.length, ids: insertados })
    }

    // =========================================================================
    // MODO CLÁSICO (Cron diario -> `ai_cases`)
    // =========================================================================
    if (!weekday || weekday < 1 || weekday > 5) {
      return errorResponse('DATOS_INVALIDOS', 'Falta weekday (1-5)')
    }

    const prompt = `Eres un instructor de mecánica automotriz. Genera UN caso corto de diagnóstico para estudiantes de 15 a 25 años, para el ${NOMBRE_DIA[weekday]}, relacionado con el módulo "${modulo.name}"${modulo.description ? ` (${modulo.description})` : ''}.

Reglas estrictas:
- Conceptual, sin cifras ni medidas exactas.
- El caso: un escenario breve (2-4 líneas), 2 preguntas de opción múltiple con 4 opciones cada una (la primera opción SIEMPRE es la correcta, luego reordena los índices), una pregunta de reflexión de respuesta libre, y una referencia con: qué es la respuesta correcta y por qué, por qué las otras 3 opciones de cada pregunta NO son correctas (agrupado, 3 líneas), y una idea final de una línea.
- Español de Venezuela, tono cercano, sin tecnicismos innecesarios.

Responde SOLO con un objeto JSON con esta forma exacta, sin explicación adicional:
{"titulo": "...", "escenario": "...", "preguntas": [{"pregunta": "...", "opciones": ["...","...","...","..."], "correcta": 0}, {"pregunta": "...", "opciones": ["...","...","...","..."], "correcta": 0}], "reflexion": "...", "referencia": {"que": "...", "porQueNo": ["...","...","..."], "quedaClaro": "..."}}`

    const texto = await llamarLLM(apiKey, prompt, 700)
    if (!texto) {
      return errorResponse('IA_NO_DISPONIBLE', 'No se pudo generar el caso ahora mismo', 502)
    }

    let caso: Record<string, unknown> | null = null
    try {
      const match = texto.match(/\{[\s\S]*\}/)
      caso = JSON.parse(match ? match[0] : texto)
    } catch {
      return errorResponse('IA_RESPUESTA_INVALIDA', 'La IA no devolvió un formato válido', 502)
    }

    if (!caso) {
      return errorResponse('IA_NO_DISPONIBLE', 'No se pudo generar el caso ahora mismo', 502)
    }

    const { error: guardarError } = await admin.from('ai_cases').upsert({
      module_id: moduleId,
      weekday,
      titulo: (caso.titulo as string) ?? `Caso del ${NOMBRE_DIA[weekday]}`,
      escenario: (caso.escenario as string) ?? '',
      preguntas: caso.preguntas ?? [],
      reflexion: (caso.reflexion as string) ?? '',
      referencia: caso.referencia ?? {},
      generated_by: generatedBy,
    }, { onConflict: 'module_id,weekday' })

    if (guardarError) {
      console.error('generar-casos: fallo al guardar', guardarError.message)
      return errorResponse('ERROR_GUARDANDO', 'El caso se generó pero no se pudo guardar', 500)
    }

    return okResponse({ ok: true })
  } catch (error) {
    console.error('generar-casos error:', error)
    return errorResponse('ERROR_INTERNO', error instanceof Error ? error.message : 'Error desconocido', 500)
  }
})
