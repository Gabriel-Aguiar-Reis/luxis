import { ParamsWithMandatoryPeriodDto } from '@/shared/common/dtos/params-with-mandatory-period.dto'
import { Repository } from 'typeorm'
import { ReturnTypeOrmEntity } from '@/shared/infra/persistence/typeorm/return/return.typeorm.entity'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { baseWhere } from '@/shared/common/utils/query-builder.helper'
import { sumMoney } from '@/shared/common/utils/money.helper'
import { TotalReturnsInPeriodDto } from '@/modules/kpi/admin/application/dtos/return/total-returns-in-period.dto'

export async function totalReturnsInPeriod(
  returnRepo: Repository<ReturnTypeOrmEntity>,
  productRepo: Repository<ProductTypeOrmEntity>,
  qParams: ParamsWithMandatoryPeriodDto
): Promise<TotalReturnsInPeriodDto> {
  const qb = returnRepo
    .createQueryBuilder('return')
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

  // Uma peça aparece em uma devolução só; ainda assim contamos cada id uma vez.
  const productIds = [...new Set(rows.flatMap((row) => row.productIds ?? []))]
  let totalValue = '0.00'
  if (productIds.length > 0) {
    const products = await productRepo
      .createQueryBuilder('product')
      .where('product.id IN (:...productIds)', { productIds })
      .select(['product.sale_price as "salePrice"'])
      .getRawMany<{ salePrice: string | null }>()
    totalValue = sumMoney(products.map((product) => product.salePrice))
  }

  return {
    start: qParams.start,
    end: qParams.end,
    totalReturns: rows.length,
    totalValue
  }
}
