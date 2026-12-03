import { UUID } from 'crypto'
import { Column, Entity, ForeignKey, Index, PrimaryColumn } from 'typeorm'
import { SaleTypeOrmEntity } from '@/shared/infra/persistence/typeorm/sale/sale.typeorm.entity'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'

@Entity('sale_products')
@Index('IDX_sale_products_product_id', ['productId'])
export class SaleProductTypeOrmEntity {
  @ForeignKey(() => SaleTypeOrmEntity, {
    name: 'FK_sale_products_sale',
    onDelete: 'CASCADE'
  })
  @PrimaryColumn('uuid', { name: 'sale_id' })
  saleId: UUID

  @ForeignKey(() => ProductTypeOrmEntity, {
    name: 'FK_sale_products_product',
    onDelete: 'RESTRICT'
  })
  @PrimaryColumn('uuid', { name: 'product_id' })
  productId: UUID

  @Column('int', { name: 'position' })
  position: number
}
