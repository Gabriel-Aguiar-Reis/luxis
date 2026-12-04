import { Inject, Injectable } from '@nestjs/common'
import { BatchRepository } from '@/modules/batch/domain/repositories/batch.repository'
import { BatchSummaryDto } from '@/modules/batch/application/dtos/batch-summary.dto'

@Injectable()
export class GetBatchSummaryUseCase {
  constructor(
    @Inject('BatchRepository')
    private readonly repository: BatchRepository
  ) {}

  async execute(): Promise<BatchSummaryDto[]> {
    return this.repository.findSummaries()
  }
}
