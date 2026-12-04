import { Inject, Injectable } from '@nestjs/common'
import { StaleStockByModelDto } from '@/modules/kpi/admin/application/dtos/product/stale-stock-by-model.dto'
import { ProductReadRepository } from '@/modules/kpi/admin/domain/repositories/product-read.repository'

@Injectable()
export class GetStaleStockByModelUseCase {
  constructor(
    @Inject('ProductReadRepository')
    private readonly productReadRepo: ProductReadRepository
  ) {}

  async execute(days: number): Promise<StaleStockByModelDto[]> {
    return this.productReadRepo.staleStockByModel(days)
  }
}
