import { UUID } from 'crypto'
import {
  Check,
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryColumn
} from 'typeorm'
import { OrderTypeOrmEntity } from '@/shared/infra/persistence/typeorm/order/order.typeorm.entity'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'

/** Item do pedido: o preço unitário é o do servidor no momento do pedido. */
@Entity('order_items')
@Check('CHK_order_items_quantity', `"quantity" >= 1`)
@Check(
  'CHK_order_items_availability',
  `"availability" IN ('UNKNOWN','HAVE','MISSING')`
)
@Check('CHK_order_items_retired', `"retired_quantity" BETWEEN 0 AND "quantity"`)
@Index('IDX_order_items_order_id', ['orderId'])
@Index('IDX_order_items_product_model_id', ['productModelId'])
export class OrderItemTypeOrmEntity {
  @PrimaryColumn('uuid')
  id: UUID

  @ForeignKey(() => OrderTypeOrmEntity, {
    name: 'FK_order_items_order',
    onDelete: 'CASCADE'
  })
  @Column('uuid', { name: 'order_id' })
  orderId: UUID

  @ForeignKey(() => ProductModelTypeOrmEntity, {
    name: 'FK_order_items_product_model'
  })
  @Column('uuid', { name: 'product_model_id' })
  productModelId: UUID

  @Column('integer', { name: 'quantity' })
  quantity: number

  @Column('numeric', { name: 'unit_price', precision: 10, scale: 2 })
  unitPrice: string

  @Column('varchar', { name: 'availability', length: 10, default: 'UNKNOWN' })
  availability: string

  @Column('integer', { name: 'retired_quantity', default: 0 })
  retiredQuantity: number
}
