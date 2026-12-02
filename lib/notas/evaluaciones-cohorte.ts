export interface EvaluacionConCohorte {
  id: string
  moduleId: string
  cohortId: string | null
  pesoPct: number
}

/**
 * Filtra por cohorte y módulo. Las definiciones sin cohorte son evaluaciones
 * compartidas/sincronizadas y permanecen visibles en las cohortes compatibles.
 */
export function filtrarEvaluacionesPorCohorte<T extends EvaluacionConCohorte>(
  evaluaciones: T[],
  cohorteId: string,
  moduloId: string,
  idsModulosDeCohorte: Set<string>,
): T[] {
  return evaluaciones.filter((evaluacion) => {
    if (
      cohorteId &&
      evaluacion.cohortId !== null &&
      evaluacion.cohortId !== cohorteId
    ) {
      return false
    }
    if (moduloId) return evaluacion.moduleId === moduloId
    if (cohorteId) return idsModulosDeCohorte.has(evaluacion.moduleId)
    return true
  })
}

/**
 * Calcula el peso ya ocupado por un módulo dentro de una cohorte concreta.
 * Las filas compartidas (cohortId null) cuentan; las de otras cohortes no.
 * Al editar, se excluye la definición que se está modificando.
 */
export function sumarPesoEvaluacionesPorCohorte(
  evaluaciones: EvaluacionConCohorte[],
  moduloId: string,
  cohorteId: string,
  excluirId: string | null = null,
): number {
  return evaluaciones
    .filter(
      (evaluacion) =>
        evaluacion.moduleId === moduloId &&
        (evaluacion.cohortId === cohorteId || evaluacion.cohortId === null) &&
        evaluacion.id !== excluirId,
    )
    .reduce((total, evaluacion) => total + evaluacion.pesoPct, 0)
}
