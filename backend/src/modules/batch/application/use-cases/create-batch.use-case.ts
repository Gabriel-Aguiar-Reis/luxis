import { Injectable, Inject } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { CreateBatchDto } from '@/modules/batch/application/dtos/create-batch.dto'
import { Batch } from '@/modules/batch/domain/entities/batch.entity'
import { BatchFactory } from '@/modules/batch/domain/services/batch.factory'
import { GetBatchQtyByMonthUseCase } from '@/modules/batch/application/use-cases/get-batch-qty-by-month.use-case'
import * as crypto from 'crypto'
import { IProductEntryResolver } from '@/modules/batch/domain/services/product-entry-resolver.interface'
import { BatchTypeOrmEntity } from '@/shared/infra/persistence/typeorm/batch/batch.typeorm.entity'
import { BatchMapper } from '@/shared/infra/persistence/typeorm/batch/mappers/batch.mapper'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { ProductMapper } from '@/shared/infra/persistence/typeorm/product/mappers/product.mapper'

@Injectable()
export class CreateBatchUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource,

    private readonly getBatchQtyByMonthUseCase: GetBatchQtyByMonthUseCase,

    @Inject('ProductEntryResolver')
    private readonly productEntryResolver: IProductEntryResolver
  ) {}

  async execute(input: CreateBatchDto): Promise<Batch> {
    const batchId = crypto.randomUUID()
    const batchIndex = await this.getBatchQtyByMonthUseCase.execute(
      input.arrivalDate
    )

    const resolvedEntries = await Promise.all(
      input.entries.map((entry) => this.productEntryResolver.resolve(entry))
    )

    const { batch, products } = BatchFactory.create(
      batchId,
      input.arrivalDate,
      input.supplierId,
      resolvedEntries,
      batchIndex
    )

    // Lote e peças são gravados juntos: ou entra tudo ou nada.
    await this.dataSource.transaction(async (manager) => {
      await manager.save(BatchTypeOrmEntity, BatchMapper.toTypeOrm(batch))
      await manager.save(
        ProductTypeOrmEntity,
        products.map((product) => ProductMapper.toTypeOrm(product))
      )
    })

    return batch
  }
}
