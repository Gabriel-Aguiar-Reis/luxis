import { BatchItemSpecDto } from '@/modules/specs/application/dto/batch-item-spec.dto'
import { BatchItemSpecRow } from '@/modules/specs/domain/repositories/batch-item-spec.repository'
import { evaluateItemSpec } from '@/modules/specs/domain/services/evaluate-item-spec'

export function toBatchItemSpecDto(row: BatchItemSpecRow): BatchItemSpecDto {
  return {
    ...row,
    evaluation: evaluateItemSpec({
      agreedWeightG: row.agreedWeightG,
      agreedPlatingMilesimos: row.agreedPlatingMilesimos,
      agreedBaseMetal: row.agreedBaseMetal,
      tolerancePct: row.tolerancePct,
      effectiveAvgWeightG: row.effectiveAvgWeightG,
      declaredPlatingMilesimos: row.declaredPlatingMilesimos,
      declaredBaseMetal: row.declaredBaseMetal
    })
  }
}
