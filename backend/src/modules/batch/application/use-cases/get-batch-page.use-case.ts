import { Inject, Injectable } from '@nestjs/common'
import { BatchPageQueryDto } from '@/modules/batch/application/dtos/batch-page-query.dto'
import { BatchPageResponseDto } from '@/modules/batch/application/dtos/batch-page-response.dto'
import { GetAllBatchUseCase } from '@/modules/batch/application/use-cases/get-all-batch.use-case'
import { BatchRepository } from '@/modules/batch/domain/repositories/batch.repository'

@Injectable()
export class GetBatchPageUseCase {
  constructor(
    @Inject('BatchRepository')
    private readonly repository: BatchRepository,
    private readonly shipmentEnricher: GetAllBatchUseCase
  ) {}

  async execute(query: BatchPageQueryDto): Promise<BatchPageResponseDto> {
    const page = await this.repository.findPage(query)
    return {
      items: await this.shipmentEnricher.enrich(page.items),
      total: page.total,
      page: query.page ?? 1,
      limit: query.limit ?? 50
    }
  }
}
