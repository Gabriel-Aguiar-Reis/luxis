import { Repository } from 'typeorm'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import { BatchTypeOrmEntity } from '@/shared/infra/persistence/typeorm/batch/batch.typeorm.entity'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { StaleStockByModelDto } from '@/modules/kpi/admin/application/dtos/product/stale-stock-by-model.dto'

/** Peças paradas no estoque central, agrupadas por modelo no banco. */
export async function productsInStockForMoreThanXDaysByModel(
  productRepo: Repository<ProductTypeOrmEntity>,
  days: number
): Promise<StaleStockByModelDto[]> {
  const rows = await productRepo
    .createQueryBuilder('product')
    .innerJoin(BatchTypeOrmEntity, 'batch', 'batch.id = product.batch_id')
    .innerJoin(
      ProductModelTypeOrmEntity,
      'productModel',
      'productModel.id = product.model_id'
    )
    .where('product.status = :status', { status: ProductStatus.IN_STOCK })
    .andWhere('batch.arrival_date < NOW() - make_interval(days => :days)', {
      days
    })
    .select('product.model_id', 'modelId')
    .addSelect('productModel.name', 'modelName')
    .addSelect('COUNT(*)', 'count')
    .addSelect('COALESCE(SUM(product.sale_price), 0)', 'value')
    .groupBy('product.model_id')
    .addGroupBy('productModel.name')
    .orderBy('COUNT(*)', 'DESC')
    .addOrderBy('SUM(product.sale_price)', 'DESC')
    .getRawMany<{
      modelId: string
      modelName: string
      count: string
      value: string
    }>()
  return rows.map((row) => ({
    modelId: row.modelId,
    modelName: row.modelName,
    count: Number(row.count),
    value: Number(row.value).toFixed(2)
  }))
}
