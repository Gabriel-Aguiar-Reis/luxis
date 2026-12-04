import { Column, Entity, PrimaryColumn, Index } from 'typeorm'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { UUID } from 'crypto'

@Entity('ownership_transfers')
@Index('IDX_ownership_transfers_from_reseller_id', ['fromResellerId'])
@Index('IDX_ownership_transfers_to_reseller_id', ['toResellerId'])
@Index('IDX_ownership_transfers_status', ['status'])
export class OwnershipTransferTypeOrmEntity {
  @PrimaryColumn('uuid')
  id: UUID

  @Column('uuid', { name: 'product_id' })
  productId: UUID

  @Column('uuid', { name: 'from_reseller_id' })
  fromResellerId: UUID

  @Column('uuid', { name: 'to_reseller_id' })
  toResellerId: UUID

  @Column('date', { name: 'transfer_date' })
  transferDate: Date

  @Column('uuid', { name: 'corrects_id', nullable: true })
  correctsId: UUID | null

  @Column('enum', { name: 'status', enum: OwnershipTransferStatus })
  status: OwnershipTransferStatus
}
