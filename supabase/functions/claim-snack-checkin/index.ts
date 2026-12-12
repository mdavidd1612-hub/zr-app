import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * claim-snack-checkin -- QR estático de la cantina (CANTINA-ZR).
 *
 * Reglas (actualizadas dic. 2026, migración 249):
 * 1. Estudiantes: exige solvencia, clase hoy, asistencia registrada hoy,
 *    horario de su turno (o apertura manual de ZR Coffee) y 1 entrega por día
 *    en `attendance_events.snack_claimed_at`.
 * 2. Equipo de la academia (perfiles activos con rol en admin, direccion_academica,
 *    super_admin, vendedor, zr_coffee — por persona `profile_id`, sin duplicar
 *    por multi-rol): sin QR de asistencia, mismo horario activo de refrigerio
 *    (mañana o tarde) y 1 entrega por día en `staff_snack_claims`.
 * 3. Profesores: sin QR de asistencia; exige tener clase asignada hoy en
 *    `America/Caracas` (`profesor_clase_hoy`), horario de refrigerio de su turno
 *    y 1 entrega por día en `staff_snack_claims`.
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const CODIGO_CANTINA = 'CANTINA-ZR'

function errorResponse(code: string, message: string, status = 400) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function okResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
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

function fechaCaracasISO(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora)
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}`
}

function horaCaracasHHMM(ahora = new Date()): string {
  return ahora.toLocaleTimeString('en-GB', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

async function verificarVentanaTurno(
  admin: ReturnType<typeof adminClient>,
  hoy: string,
  horaActual: string,
  turno: string,
): Promise<{ ok: boolean; mensaje?: string }> {
  const { data: manual } = await admin
    .from('snack_overrides')
    .select('estado')
    .eq('checkin_date', hoy)
    .eq('turno', turno)
    .maybeSingle()

  if (manual?.estado === 'cerrado') {
    return { ok: false, mensaje: 'ZR Coffee cerró el refrigerio de este turno.' }
  }
  if (manual?.estado === 'abierto') {
    return { ok: true }
  }

  const sufijo = turno.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const leer = async (clave: string, porDefecto: string) => {
    if (sufijo !== 'manana') {
      const { data: propio } = await admin
        .from('system_config')
        .select('value')
        .eq('key', `${clave}.${sufijo}`)
        .maybeSingle()
      if (propio?.value) return propio.value as string
    }
    const { data: general } = await admin
      .from('system_config')
      .select('value')
      .eq('key', clave)
      .maybeSingle()
    return (general?.value as string) ?? porDefecto
  }

  const horaInicio = await leer('attendance.refrigerio_hora_inicio', '11:00')
  const horaFin = await leer('attendance.refrigerio_hora_fin', '11:30')

  if (horaActual < horaInicio || horaActual > horaFin) {
    return {
      ok: false,
      mensaje: `El refrigerio se escanea entre las ${horaInicio} y las ${horaFin}.`,
    }
  }
  return { ok: true }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { qrText } = await req.json()

    const match = typeof qrText === 'string' ? qrText.match(/^ZRSNACK\|(\S+)$/) : null
    if (!match || match[1] !== CODIGO_CANTINA) {
      return errorResponse('QR_INVALIDO', 'Este código no es de la cantina')
    }

    const user = userClient(req)
    const { data: { user: authUser }, error: authError } = await user.auth.getUser()
    if (authError || !authUser) {
      return errorResponse('NO_AUTORIZADO', 'Token inválido', 403)
    }

    const admin = adminClient()
    const ahora = new Date()
    const hoy = fechaCaracasISO(ahora)
    const horaActual = horaCaracasHHMM(ahora)

    const { data: perfil } = await admin
      .from('profiles')
      .select('id, full_name, role, status')
      .eq('id', authUser.id)
      .maybeSingle()

    if (!perfil || perfil.status !== 'activo') {
      return errorResponse('NO_AUTORIZADO', 'Tu cuenta no está activa para reclamar refrigerio.', 403)
    }

    // 1. Verificar si pertenece al equipo de la academia (por persona, sin importar multi-rol)
    const { data: esPersonalAcademia } = await admin.rpc('es_perfil_personal_academia', {
      p_profile_id: authUser.id,
    })

    if (esPersonalAcademia === true) {
      // Mismo horario activo de estudiantes (si cualquiera de los turnos está abierto)
      const [ventanaManana, ventanaTarde] = await Promise.all([
        verificarVentanaTurno(admin, hoy, horaActual, 'mañana'),
        verificarVentanaTurno(admin, hoy, horaActual, 'tarde'),
      ])
      if (!ventanaManana.ok && !ventanaTarde.ok) {
        return errorResponse(
          'FUERA_DE_HORARIO',
          ventanaManana.mensaje ?? 'El refrigerio no está abierto en este horario.',
        )
      }

      const { data: yaReclamo } = await admin
        .from('staff_snack_claims')
        .select('id')
        .eq('profile_id', authUser.id)
        .eq('claim_date', hoy)
        .maybeSingle()

      if (yaReclamo) {
        return errorResponse('REFRIGERIO_YA_ENTREGADO', 'Ya reclamaste tu refrigerio hoy')
      }

      const { error: insertError } = await admin
        .from('staff_snack_claims')
        .insert({
          profile_id: authUser.id,
          claim_date: hoy,
          claim_kind: 'personal',
          cohort_id: null,
          role_at_claim: perfil.role,
        })

      if (insertError) {
        if (insertError.code === '23505') {
          return errorResponse('REFRIGERIO_YA_ENTREGADO', 'Ya reclamaste tu refrigerio hoy')
        }
        throw insertError
      }

      return okResponse({ ok: true, tipo: 'personal', nombre: perfil.full_name })
    }

    // 2. Profesor: sin QR de asistencia; único requisito previo = tener clase asignada hoy
    if (perfil.role === 'profesor') {
      const { data: clasesHoy, error: errClase } = await admin.rpc('profesor_clase_hoy', {
        p_teacher_id: authUser.id,
        p_fecha: hoy,
      })
      if (errClase) throw errClase

      const claseHoy = Array.isArray(clasesHoy) ? clasesHoy[0] : clasesHoy
      if (!claseHoy) {
        return errorResponse(
          'SIN_CLASE_HOY',
          'No tienes clase asignada hoy para reclamar refrigerio.',
        )
      }

      const turnoClase = (claseHoy.turno as string | null) ?? 'mañana'
      const ventana = await verificarVentanaTurno(admin, hoy, horaActual, turnoClase)
      if (!ventana.ok) {
        return errorResponse('FUERA_DE_HORARIO', ventana.mensaje ?? 'Fuera del horario de refrigerio.')
      }

      const { data: yaReclamo } = await admin
        .from('staff_snack_claims')
        .select('id')
        .eq('profile_id', authUser.id)
        .eq('claim_date', hoy)
        .maybeSingle()

      if (yaReclamo) {
        return errorResponse('REFRIGERIO_YA_ENTREGADO', 'Ya reclamaste tu refrigerio hoy')
      }

      const { error: insertError } = await admin
        .from('staff_snack_claims')
        .insert({
          profile_id: authUser.id,
          claim_date: hoy,
          claim_kind: 'profesor',
          cohort_id: claseHoy.cohort_id ?? null,
          role_at_claim: 'profesor',
        })

      if (insertError) {
        if (insertError.code === '23505') {
          return errorResponse('REFRIGERIO_YA_ENTREGADO', 'Ya reclamaste tu refrigerio hoy')
        }
        throw insertError
      }

      return okResponse({ ok: true, tipo: 'profesor', nombre: perfil.full_name })
    }

    // 3. Estudiante: flujo original intacto (solvencia, cohorte, horario de turno, asistencia hoy)
    const { data: student } = await admin
      .from('students')
      .select('cohort_id, payment_status')
      .eq('id', authUser.id)
      .single()

    if (!student) {
      return errorResponse('NO_AUTORIZADO', 'Tu perfil no está habilitado para reclamar refrigerio', 403)
    }

    if (student.payment_status === 'no_solvente') {
      return errorResponse(
        'NO_SOLVENTE',
        'No estás solvente con los pagos de tu mensualidad, por favor conversar con la administradora.',
        403,
      )
    }
    if (!student.cohort_id) return errorResponse('SIN_COHORTE', 'Todavía no tienes cohorte asignada')

    const { data: cohorte } = await admin
      .from('cohorts')
      .select('turno')
      .eq('id', student.cohort_id)
      .single()
    const turno = (cohorte?.turno as string | null) ?? 'mañana'

    const ventana = await verificarVentanaTurno(admin, hoy, horaActual, turno)
    if (!ventana.ok) {
      return errorResponse('FUERA_DE_HORARIO', ventana.mensaje ?? 'Fuera del horario de refrigerio.')
    }

    const { data: session } = await admin
      .from('class_sessions')
      .select('id')
      .eq('cohort_id', student.cohort_id)
      .eq('session_date', hoy)
      .maybeSingle()
    if (!session) return errorResponse('SIN_CLASE_HOY', 'No tienes clase programada hoy')

    const { data: attendance } = await admin
      .from('attendance_events')
      .select('snack_claimed_at')
      .eq('session_id', session.id)
      .eq('student_id', authUser.id)
      .maybeSingle()
    if (!attendance) return errorResponse('NO_AUTORIZADO', 'Todavía no tienes asistencia registrada hoy')
    if (attendance.snack_claimed_at) return errorResponse('REFRIGERIO_YA_ENTREGADO', 'Ya reclamaste tu refrigerio hoy')

    const { error: updateError } = await admin
      .from('attendance_events')
      .update({ snack_claimed_at: new Date().toISOString(), snack_claimed_by: authUser.id })
      .eq('session_id', session.id)
      .eq('student_id', authUser.id)
    if (updateError) throw updateError

    return okResponse({ ok: true, tipo: 'estudiante', nombre: perfil.full_name })
  } catch (error) {
    console.error('claim-snack-checkin error:', error)
    return errorResponse('ERROR_INTERNO', error instanceof Error ? error.message : 'Error desconocido', 500)
  }
})
