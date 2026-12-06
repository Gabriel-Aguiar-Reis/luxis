import { UUID } from 'crypto'
import {
  Check,
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryColumn
} from 'typeorm'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'

@Entity('promotions')
@Check('CHK_promotions_kind', `"kind" IN ('FIXED_PRICE','PERCENT_OFF')`)
@Check('CHK_promotions_window', `"ends_at" > "starts_at"`)
@Index('IDX_promotions_window', ['startsAt', 'endsAt'])
export class PromotionTypeOrmEntity {
  @PrimaryColumn('uuid')
  id: UUID

  @Column('varchar', { name: 'name' })
  name: string

  @Column('varchar', { name: 'kind', length: 16 })
  kind: string

  @Column('timestamptz', { name: 'starts_at' })
  startsAt: Date

  @Column('timestamptz', { name: 'ends_at' })
  endsAt: Date

  @Column('timestamptz', { name: 'ended_at', nullable: true })
  endedAt: Date | null

  @ForeignKey(() => UserTypeOrmEntity, { name: 'FK_promotions_created_by' })
  @Column('uuid', { name: 'created_by' })
  createdBy: UUID

  @Column('timestamptz', { name: 'created_at', default: () => 'now()' })
  createdAt: Date
}
