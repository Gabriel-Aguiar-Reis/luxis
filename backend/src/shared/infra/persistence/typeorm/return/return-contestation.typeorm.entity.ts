import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn
} from 'typeorm'
import { UUID } from 'crypto'

@Entity('return_contestations')
@Index('IDX_return_contestations_return_id', ['returnId'])
@Index('IDX_return_contestations_status', ['status'])
export class ReturnContestationTypeOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: UUID

  @Column('uuid', { name: 'return_id' })
  returnId: UUID

  @Column('uuid', { name: 'reseller_id' })
  resellerId: UUID

  @Column('varchar', { name: 'reason' })
  reason: string

  @Column('varchar', { name: 'status', default: 'OPEN' })
  status: 'OPEN' | 'RESOLVED'

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date

  @Column('timestamp', { name: 'resolved_at', nullable: true })
  resolvedAt: Date | null

  @Column('uuid', { name: 'resolved_by', nullable: true })
  resolvedBy: UUID | null

  @Column('varchar', { name: 'resolution_note', nullable: true })
  resolutionNote: string | null
}
