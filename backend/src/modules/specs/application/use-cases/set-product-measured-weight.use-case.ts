import { Inject, Injectable } from '@nestjs/common'
import { UUID } from 'crypto'
import { BatchItemSpecRepository } from '@/modules/specs/domain/repositories/batch-item-spec.repository'
import { assertWeightG } from '@/modules/specs/domain/services/assert-spec-values'

@Injectable()
export class SetProductMeasuredWeightUseCase {
  constructor(
    @Inject('BatchItemSpecRepository')
    private readonly repository: BatchItemSpecRepository
  ) {}

  async execute(
    productId: UUID,
    measuredWeightG: number | null
  ): Promise<void> {
    assertWeightG(measuredWeightG, 'Peso da peça')
    await this.repository.setProductMeasuredWeight(productId, measuredWeightG)
  }
}
