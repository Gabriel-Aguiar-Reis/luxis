import { UUID } from 'crypto'
import { Column, Entity, ForeignKey, Index, PrimaryColumn } from 'typeorm'
import { InventoryTypeOrmEntity } from '@/shared/infra/persistence/typeorm/inventory/inventory.typeorm.entity'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'

@Entity('inventory_products')
@Index('IDX_inventory_products_product_id', ['productId'])
export class InventoryProductTypeOrmEntity {
  @ForeignKey(() => InventoryTypeOrmEntity, {
    name: 'FK_inventory_products_inventory',
    onDelete: 'CASCADE'
  })
  @PrimaryColumn('uuid', { name: 'reseller_id' })
  resellerId: UUID

  @ForeignKey(() => ProductTypeOrmEntity, {
    name: 'FK_inventory_products_product',
    onDelete: 'RESTRICT'
  })
  @PrimaryColumn('uuid', { name: 'product_id' })
  productId: UUID

  @Column('timestamp', { name: 'assigned_at', default: () => 'now()' })
  assignedAt: Date
}
