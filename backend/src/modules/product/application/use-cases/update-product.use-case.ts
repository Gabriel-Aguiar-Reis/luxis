import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { Product } from '@/modules/product/domain/entities/product.entity'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { UpdateProductDto } from '@/modules/product/application/dtos/update-product.dto'
import { UUID } from 'crypto'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { Currency } from '@/shared/common/value-object/currency.vo'

@Injectable()
export class UpdateProductUseCase {
  constructor(
    @Inject('ProductRepository') private readonly productRepo: ProductRepository
  ) {}

  async execute(id: UUID, input: UpdateProductDto): Promise<Product> {
    let product = await this.productRepo.findById(id)
    if (!product) {
      throw new NotFoundException('Peça não encontrada.')
    }
    if (product.status === ProductStatus.SOLD) {
      throw new ConflictException(
        `A peça ${product.serialNumber.getValue()} já foi vendida e não pode ser alterada.`
      )
    }
    product! = new Product(
      product.id,
      product.serialNumber,
      product.modelId,
      product.batchId,
      input.unitCost ? new Currency(input.unitCost) : product.unitCost,
      input.salePrice ? new Currency(input.salePrice) : product.salePrice,
      product.status
    )

    return await this.productRepo.update(product)
  }
}
