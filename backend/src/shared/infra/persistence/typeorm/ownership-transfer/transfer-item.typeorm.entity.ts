import { Column, Entity, Index, PrimaryColumn } from 'typeorm'
import { UUID } from 'crypto'

@Entity('transfer_items')
@Index('IDX_transfer_items_product_id', ['productId'])
export class TransferItemTypeOrmEntity {
  @PrimaryColumn('uuid', { name: 'transfer_id' })
  transferId: UUID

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
