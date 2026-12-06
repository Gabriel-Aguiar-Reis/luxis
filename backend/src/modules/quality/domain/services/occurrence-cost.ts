import { OccurrenceStatus } from '@/modules/quality/domain/enums/occurrence-status.enum'
import { QualityOutcome } from '@/modules/quality/domain/enums/quality-outcome.enum'

export interface OccurrenceCostInput {
  outcome: QualityOutcome | null
  status: OccurrenceStatus
  unitCost: number
  rebathCost: number
  refundAmount: number | null
}

const round2 = (value: number): number => Math.round(value * 100) / 100

/**
 * Custo com o fornecedor de UMA ocorrência (tabela fechada):
 * REBATHED = custo do rebanho; EXCHANGED = 0; REFUNDED = custo da peça menos o
 * reembolso; UNRESOLVED_LOSS = custo da peça; pendente (OPEN) e CANCELLED = 0.
 * Nunca altera `products.unit_cost`.
 */
export function occurrenceCost(input: OccurrenceCostInput): number {
  if (input.status !== OccurrenceStatus.CLOSED || input.outcome === null) {
    return 0
  }
  switch (input.outcome) {
    case QualityOutcome.REBATHED:
      return round2(input.rebathCost ?? 0)
    case QualityOutcome.EXCHANGED:
      return 0
    case QualityOutcome.REFUNDED:
      return round2(input.unitCost - (input.refundAmount ?? 0))
    case QualityOutcome.UNRESOLVED_LOSS:
      return round2(input.unitCost)
    default:
      return 0
  }
}
