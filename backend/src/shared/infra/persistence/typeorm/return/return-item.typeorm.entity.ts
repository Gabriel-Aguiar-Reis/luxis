import { Column, Entity, Index, PrimaryColumn } from 'typeorm'
import { UUID } from 'crypto'

@Entity('return_items')
@Index('IDX_return_items_product_id', ['productId'])
export class ReturnItemTypeOrmEntity {
  @PrimaryColumn('uuid', { name: 'return_id' })
  returnId: UUID

  @PrimaryColumn('uuid', { name: 'product_id' })
  productId: UUID

  @Column('varchar', { name: 'status', default: 'PENDING' })
  status: string

  @Column('varchar', { name: 'reason', nullable: true })
  reason: string | null

  @Column('uuid', { name: 'decided_by', nullable: true })
  decidedBy: UUID | null

  @Column('timestamp', { name: 'decided_at', nullable: true })
  decidedAt: Date | null
}
