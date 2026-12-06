import { UUID } from 'crypto'
import { Column, Entity, ForeignKey, Index, PrimaryColumn } from 'typeorm'
import { CartRuleTypeOrmEntity } from '@/shared/infra/persistence/typeorm/cart-rule/cart-rule.typeorm.entity'
import { OrderTypeOrmEntity } from '@/shared/infra/persistence/typeorm/order/order.typeorm.entity'

/** Foto da regra aplicada ao pedido: código e nome sobrevivem à regra. */
@Entity('order_applied_rules')
@Index('IDX_order_applied_rules_order_id', ['orderId'])
export class OrderAppliedRuleTypeOrmEntity {
  @PrimaryColumn('uuid')
  id: UUID

  @ForeignKey(() => OrderTypeOrmEntity, {
    name: 'FK_order_applied_rules_order',
    onDelete: 'CASCADE'
  })
  @Column('uuid', { name: 'order_id' })
  orderId: UUID

  @ForeignKey(() => CartRuleTypeOrmEntity, {
    name: 'FK_order_applied_rules_rule',
    onDelete: 'SET NULL'
  })
  @Column('uuid', { name: 'rule_id', nullable: true })
  ruleId: UUID | null

  @Column('text', { name: 'code', nullable: true })
  code: string | null

  @Column('varchar', { name: 'name' })
  name: string

  @Column('numeric', { name: 'total_discount', precision: 12, scale: 2 })
  totalDiscount: string
}
