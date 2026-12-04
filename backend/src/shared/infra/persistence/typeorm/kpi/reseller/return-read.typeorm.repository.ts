import { Injectable } from '@nestjs/common'
import { Repository } from 'typeorm'
import { UUID } from 'crypto'
import { ParamsDto } from '@/shared/common/dtos/params.dto'
import { ReturnReadRepository } from '@/modules/kpi/reseller/domain/repositories/return-read.repository'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { baseWhere } from '@/shared/common/utils/query-builder.helper'
import { InjectRepository } from '@nestjs/typeorm'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { sumMoney } from '@/shared/common/utils/money.helper'

@Injectable()
export class ReturnReadTypeormRepository implements ReturnReadRepository {
  constructor(
    @InjectRepository(ReturnTypeOrmEntity)
    private readonly returnRepo: Repository<ReturnTypeOrmEntity>,
    @InjectRepository(ProductTypeOrmEntity)
    private readonly productRepo: Repository<ProductTypeOrmEntity>
  ) {}

  async returnsMadeByResellerId(
    resellerId: UUID,
    qParams: ParamsDto
  ): Promise<number> {
    const qb = this.returnRepo
      .createQueryBuilder('return')
      .where('return.reseller_id = :resellerId', { resellerId })

    const filteredReturns = baseWhere(
      qb,
      qParams,
      'return.created_at'
    ).andWhere("return.status NOT IN ('REJECTED', 'CANCELLED')")

    return await filteredReturns.getCount()
  }

  async returnsValueMadeByResellerId(
    resellerId: UUID,
    qParams: ParamsDto
  ): Promise<string> {
    const qb = this.returnRepo
      .createQueryBuilder('return')
      .where('return.reseller_id = :resellerId', { resellerId })
      .select([
        `COALESCE((SELECT array_agg(ri.product_id) FROM return_items ri WHERE ri.return_id = return.id AND ri.status NOT IN ('REJECTED', 'CANCELLED')), ARRAY[]::uuid[]) as "productIds"`
      ])
    // Agregado do período todo: limit/page não valem aqui.
    const rows = await baseWhere(
      qb,
      { start: qParams.start, end: qParams.end },
      'return.created_at'
    )
      .andWhere("return.status NOT IN ('REJECTED', 'CANCELLED')")
      .getRawMany<{
        productIds: string[] | null
      }>()

    const productIds = [...new Set(rows.flatMap((row) => row.productIds ?? []))]
    if (productIds.length === 0) return '0.00'

    const products = await this.productRepo
      .createQueryBuilder('product')
      .where('product.id IN (:...productIds)', { productIds })
      .select(['product.sale_price as "salePrice"'])
      .getRawMany<{ salePrice: string | null }>()
    return sumMoney(products.map((product) => product.salePrice))
  }
}
