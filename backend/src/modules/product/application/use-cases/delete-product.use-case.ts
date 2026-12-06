import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { ProductRepository } from '@/modules/product/domain/repositories/product.repository'
import { DataSource } from 'typeorm'
import { UUID } from 'crypto'

@Injectable()
export class DeleteProductUseCase {
  constructor(
    @Inject('ProductRepository')
    private readonly productRepo: ProductRepository,
    @Inject('DataSource') private readonly dataSource: DataSource
  ) {}

  async execute(id: UUID): Promise<void> {
    const product = await this.productRepo.findById(id)
    if (!product) {
      throw new NotFoundException('Peça não encontrada.')
    }
    if (product.status !== ProductStatus.IN_STOCK) {
      throw new ConflictException(
        `A peça ${product.serialNumber.getValue()} não está no estoque central e não pode ser excluída.`
      )
    }
    const history: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM quality_occurrences WHERE product_id = $1 LIMIT 1`,
      [id]
    )
    if (history.length > 0) {
      throw new ConflictException(
        'Esta peça tem ocorrência de qualidade registrada; não pode ser excluída.'
      )
    }
    return this.productRepo.delete(id)
  }
}
