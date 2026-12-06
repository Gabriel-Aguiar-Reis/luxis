import { Inject, Injectable } from '@nestjs/common'
import { SupplierQualityDto } from '@/modules/quality/application/dtos/supplier-quality.dto'
import { OccurrenceStatus } from '@/modules/quality/domain/enums/occurrence-status.enum'
import { QualityOutcome } from '@/modules/quality/domain/enums/quality-outcome.enum'
import { SupplierQualityQueryRepository } from '@/modules/quality/domain/repositories/supplier-quality.repository'
import { occurrenceCost } from '@/modules/quality/domain/services/occurrence-cost'

const round2 = (value: number): number => Math.round(value * 100) / 100

@Injectable()
export class GetSupplierQualitySummaryUseCase {
  constructor(
    @Inject('SupplierQualityQueryRepository')
    private readonly repository: SupplierQualityQueryRepository
  ) {}

  /**
   * Resumo por fornecedor (o do lote da peça); fornecedor sem ocorrência não
   * entra. Demora média: só ocorrências fechadas que tiveram envio; a perda
   * direta sem remessa não tem "ida" e fica fora da média.
   */
  async execute(): Promise<SupplierQualityDto[]> {
    const rows = await this.repository.findRows()
    const bySupplier = new Map<
      string,
      { dto: SupplierQualityDto; days: number[]; cost: number }
    >()
    for (const row of rows) {
      let entry = bySupplier.get(row.supplierId)
      if (!entry) {
        entry = {
          dto: {
            supplierId: row.supplierId,
            supplierName: row.supplierName,
            occurrences: 0,
            openCount: 0,
            overdueCount: 0,
            rebathedCount: 0,
            exchangedCount: 0,
            refundedCount: 0,
            lostCount: 0,
            averageDaysToResolve: null,
            totalCost: 0
          },
          days: [],
          cost: 0
        }
        bySupplier.set(row.supplierId, entry)
      }
      const { dto } = entry
      dto.occurrences += 1
      entry.cost += occurrenceCost(row)
      if (row.status === OccurrenceStatus.OPEN) {
        dto.openCount += 1
        if (row.overdue) dto.overdueCount += 1
      } else if (row.status === OccurrenceStatus.CLOSED) {
        if (row.outcome === QualityOutcome.REBATHED) dto.rebathedCount += 1
        if (row.outcome === QualityOutcome.EXCHANGED) dto.exchangedCount += 1
        if (row.outcome === QualityOutcome.REFUNDED) dto.refundedCount += 1
        if (row.outcome === QualityOutcome.UNRESOLVED_LOSS) dto.lostCount += 1
        if (row.daysToResolve !== null) entry.days.push(row.daysToResolve)
      }
    }
    return [...bySupplier.values()]
      .map(({ dto, days, cost }) => ({
        ...dto,
        totalCost: round2(cost),
        averageDaysToResolve: days.length
          ? round2(days.reduce((a, b) => a + b, 0) / days.length)
          : null
      }))
      .sort((a, b) => a.supplierName.localeCompare(b.supplierName))
  }
}
