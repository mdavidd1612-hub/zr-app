/**
 * Sistema narrativo y de progresión para los Casos Sintéticos de ZR Mecademy:
 * "Bitácora de Taller · Órdenes de Trabajo (OT)".
 *
 * Diseñado para estudiantes de 15 a 25+ años: tono de taller profesional real,
 * amigable, didáctico y cero infantil. Ningún caso altera las notas académicas;
 * construye criterio diagnóstico ("medir antes de desarmar"), constancia diaria
 * y dominio práctico del contenido real visto en cada módulo.
 */

export interface RangoTecnico {
  clave: string
  titulo: string
  lema: string
  minXp: number
  siguienteXp: number | null
  siguienteTitulo: string | null
  progresoPct: number
  faltanXp: number
}

const ESCALERA_RANGOS: { clave: string; titulo: string; lema: string; minXp: number }[] = [
  {
    clave: 'aprendiz',
    titulo: 'Aprendiz de Banco',
    lema: 'Observa y mide antes de soltar el primer tornillo.',
    minXp: 0,
  },
  {
    clave: 'auxiliar',
    titulo: 'Auxiliar de Diagnóstico',
    lema: 'Ya distingues síntomas reales de simples suposiciones.',
    minXp: 120,
  },
  {
    clave: 'tecnico',
    titulo: 'Técnico de Taller',
    lema: 'Mides con criterio y evitas cambiar piezas a ciegas.',
    minXp: 320,
  },
  {
    clave: 'especialista',
    titulo: 'Especialista ZR',
    lema: 'Resuelves fallas complejas con método profesional.',
    minXp: 700,
  },
  {
    clave: 'maestro',
    titulo: 'Maestro de Diagnóstico',
    lema: 'Referente técnico en banco, taller y pista.',
    minXp: 1300,
  },
]

export function calcularRangoTecnico(xpTotal: number): RangoTecnico {
  const xp = Math.max(0, Math.floor(xpTotal || 0))
  let idx = 0
  for (let i = 0; i < ESCALERA_RANGOS.length; i++) {
    if (xp >= ESCALERA_RANGOS[i].minXp) idx = i
  }
  const actual = ESCALERA_RANGOS[idx]
  const sig = ESCALERA_RANGOS[idx + 1] ?? null

  if (!sig) {
    return {
      clave: actual.clave,
      titulo: actual.titulo,
      lema: actual.lema,
      minXp: actual.minXp,
      siguienteXp: null,
      siguienteTitulo: null,
      progresoPct: 100,
      faltanXp: 0,
    }
  }

  const tramo = Math.max(1, sig.minXp - actual.minXp)
  const avance = Math.min(tramo, Math.max(0, xp - actual.minXp))
  return {
    clave: actual.clave,
    titulo: actual.titulo,
    lema: actual.lema,
    minXp: actual.minXp,
    siguienteXp: sig.minXp,
    siguienteTitulo: sig.titulo,
    progresoPct: Math.round((avance / tramo) * 100),
    faltanXp: Math.max(0, sig.minXp - xp),
  }
}

export const INSIGNIAS_OFICIO: Record<string, { titulo: string; detalle: string }> = {
  primer_caso: {
    titulo: 'Primera OT cerrada',
    detalle: 'Completaste tu primera orden de diagnóstico en banco.',
  },
  racha_3: {
    titulo: '3 turnos seguidos',
    detalle: 'Tres días activos entrenando criterio técnico.',
  },
  racha_7: {
    titulo: 'Semana de taller completa',
    detalle: 'Siete días seguidos manteniendo el ritmo.',
  },
  experto_5: {
    titulo: '5 órdenes resueltas',
    detalle: 'Cinco casos cerrados en tu bitácora.',
  },
  experto_15: {
    titulo: '15 órdenes resueltas',
    detalle: 'Quince casos cerrados con constancia.',
  },
  diagnostico_certero: {
    titulo: 'Ojo clínico',
    detalle: 'Acertaste tanto la primera medición como la causa raíz.',
  },
}

export function codigoOrdenTrabajo(indice: number, ordenModulo?: number | null): string {
  const pref = ordenModulo && ordenModulo > 0 ? String(ordenModulo).padStart(2, '0') : 'ZR'
  const num = String((indice ?? 0) + 1).padStart(2, '0')
  return `OT-${pref}${num}`
}

export function etiquetaDificultadCaso(dif?: string | null): {
  nombre: string
  xpTexto: string
  tonoCls: string
} {
  if (dif === 'basica') {
    return {
      nombre: 'Nivel base',
      xpTexto: '+20 XP',
      tonoCls: 'border-zr-success/35 bg-zr-success/12 text-[#4ADE80]',
    }
  }
  if (dif === 'avanzada') {
    return {
      nombre: 'Reto de maestro',
      xpTexto: '+40 XP',
      tonoCls: 'border-zr-warning/35 bg-zr-warning/12 text-[#FACC15]',
    }
  }
  return {
    nombre: 'Caso de taller',
    xpTexto: '+25 XP',
    tonoCls: 'border-zr-blue-mid/40 bg-zr-blue/15 text-zr-blue-light',
  }
}
