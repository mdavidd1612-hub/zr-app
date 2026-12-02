import { describe, expect, it } from 'vitest'
import {
  filtrarEvaluacionesPorCohorte,
  sumarPesoEvaluacionesPorCohorte,
  type EvaluacionConCohorte,
} from '../../lib/notas/evaluaciones-cohorte'

const evaluaciones: EvaluacionConCohorte[] = [
  { id: 'a1', moduleId: 'm1', cohortId: 'cohorte-a', pesoPct: 40 },
  { id: 'a2', moduleId: 'm1', cohortId: 'cohorte-a', pesoPct: 40 },
  { id: 'b1', moduleId: 'm1', cohortId: 'cohorte-b', pesoPct: 20 },
  { id: 'shared', moduleId: 'm1', cohortId: null, pesoPct: 10 },
  { id: 'other-module', moduleId: 'm2', cohortId: 'cohorte-a', pesoPct: 15 },
]

describe('evaluaciones separadas por cohorte', () => {
  it('no suma porcentajes de otra cohorte aunque comparta el módulo', () => {
    expect(sumarPesoEvaluacionesPorCohorte(evaluaciones, 'm1', 'cohorte-a')).toBe(90)
    expect(sumarPesoEvaluacionesPorCohorte(evaluaciones, 'm1', 'cohorte-b')).toBe(30)
  })

  it('incluye definiciones compartidas y excluye otros módulos', () => {
    expect(sumarPesoEvaluacionesPorCohorte(evaluaciones, 'm1', 'cohorte-a')).toBe(90)
  })

  it('al editar excluye el propio porcentaje antes de sumar el nuevo', () => {
    expect(sumarPesoEvaluacionesPorCohorte(evaluaciones, 'm1', 'cohorte-a', 'a1')).toBe(50)
  })

  it('el historial por cohorte y módulo no muestra evaluaciones de otra cohorte', () => {
    const result = filtrarEvaluacionesPorCohorte(
      evaluaciones,
      'cohorte-a',
      'm1',
      new Set(['m1', 'm2']),
    )
    expect(result.map((e) => e.id)).toEqual(['a1', 'a2', 'shared'])
  })

  it('el historial por cohorte sin módulo incluye los módulos de esa cohorte y compartidos', () => {
    const result = filtrarEvaluacionesPorCohorte(
      evaluaciones,
      'cohorte-a',
      '',
      new Set(['m1', 'm2']),
    )
    expect(result.map((e) => e.id)).toEqual(['a1', 'a2', 'shared', 'other-module'])
  })

  it('sin filtro de cohorte conserva el comportamiento de ver todas las cohortes', () => {
    const result = filtrarEvaluacionesPorCohorte(evaluaciones, '', 'm1', new Set())
    expect(result.map((e) => e.id)).toEqual(['a1', 'a2', 'b1', 'shared'])
  })
})
