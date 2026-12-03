import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { UUID } from 'crypto'
import { Column, Entity, PrimaryGeneratedColumn, Index } from 'typeorm'
@Entity('returns')
@Index('IDX_returns_reseller_id', ['resellerId'])
@Index('IDX_returns_status', ['status'])
export class ReturnTypeOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: UUID

  @Column('uuid', { name: 'reseller_id' })
  resellerId: UUID

  @Column('uuid', { array: true, name: 'product_ids' })
  productIds: UUID[]

  @Column('timestamp', {
    name: 'created_at',
    default: () => 'CURRENT_TIMESTAMP'
  })
  createdAt: Date

  @Column('enum', { name: 'status', enum: ReturnStatus })
  status: ReturnStatus
}
