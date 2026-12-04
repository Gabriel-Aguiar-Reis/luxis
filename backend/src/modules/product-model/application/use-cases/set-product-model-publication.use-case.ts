import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'

@Injectable()
export class SetProductModelPublicationUseCase {
  constructor(
    @Inject('ProductModelRepository')
    private readonly productModelRepository: ProductModelRepository
  ) {}

  async execute(id: UUID, published: boolean): Promise<ProductModel> {
    const model = await this.productModelRepository.findById(id)
    if (!model) {
      throw new NotFoundException('Product model not found')
    }
    if (published) model.publish(new Date())
    else model.unpublish()

    return await this.productModelRepository.update(model)
  }
}
