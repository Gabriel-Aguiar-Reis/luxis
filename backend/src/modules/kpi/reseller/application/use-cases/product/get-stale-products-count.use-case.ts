import { Inject, Injectable } from '@nestjs/common'
import { UUID } from 'crypto'
import { ProductReadRepository } from '@/modules/kpi/reseller/domain/repositories/product-read.repository'

@Injectable()
export class GetStaleProductsCountUseCase {
  constructor(
    @Inject('ProductReadRepository')
    private readonly productReadRepository: ProductReadRepository
  ) {}

  async execute(resellerId: UUID, days: number): Promise<number> {
    return this.productReadRepository.staleProductsCount(resellerId, days)
  }
}
