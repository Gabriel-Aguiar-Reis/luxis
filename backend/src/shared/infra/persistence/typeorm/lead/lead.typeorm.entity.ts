import { UUID } from 'crypto'
import {
  Check,
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryColumn
} from 'typeorm'
import { CustomerTypeOrmEntity } from '@/shared/infra/persistence/typeorm/customer/customer.typeorm.entity'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'

/** numeric volta como string do driver. */
const distanceTransformer = {
  to: (value?: number | null) => value ?? null,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? null : Number(value)
}

/**
 * Pedido de contato da cliente do site (lead). `reseller_id` nulo =
 * atendido pela administração. `distance_km` é interna: nunca sai em endpoint.
 */
@Entity('leads')
@Check(
  'CHK_leads_assigned_by',
  `"assigned_by" IN ('NEAREST','ROUND_ROBIN','FALLBACK_ADMIN')`
)
@Check(
  'CHK_leads_status',
  `"status" IN ('NEW','CONTACTED','SOLD','LOST','EXPIRED')`
)
@Index('UQ_leads_code', ['code'], { unique: true })
@Index('IDX_leads_reseller_status', ['resellerId', 'status'])
@Index('IDX_leads_customer_id', ['customerId'])
@Index('IDX_leads_created_at', ['createdAt'])
@Index('IDX_leads_customer_model_created', [
  'customerId',
  'productModelId',
  'createdAt'
])
export class LeadTypeOrmEntity {
  @PrimaryColumn('uuid')
  id: UUID

  @Column('varchar', { name: 'code', length: 6 })
  code: string

  @ForeignKey(() => CustomerTypeOrmEntity, {
    name: 'FK_leads_customer',
    onDelete: 'CASCADE'
  })
  @Column('uuid', { name: 'customer_id' })
  customerId: UUID

  @ForeignKey(() => ProductModelTypeOrmEntity, {
    name: 'FK_leads_product_model',
    onDelete: 'CASCADE'
  })
  @Column('uuid', { name: 'product_model_id' })
  productModelId: UUID

  @ForeignKey(() => UserTypeOrmEntity, {
    name: 'FK_leads_reseller',
    onDelete: 'SET NULL'
  })
  @Column('uuid', { name: 'reseller_id', nullable: true })
  resellerId: UUID | null

  @Column('varchar', { name: 'assigned_by', length: 20 })
  assignedBy: string

  @Column('numeric', {
    name: 'distance_km',
    precision: 7,
    scale: 2,
    nullable: true,
    transformer: distanceTransformer
  })
  distanceKm: number | null

  @Column('varchar', { name: 'status', length: 20, default: 'NEW' })
  status: string

  @Column('timestamp', { name: 'wa_opened_at', nullable: true })
  waOpenedAt: Date | null

  @Column('timestamp', { name: 'contacted_at', nullable: true })
  contactedAt: Date | null

  @Column('timestamp', { name: 'created_at', default: () => 'now()' })
  createdAt: Date

  @Column('timestamp', { name: 'updated_at', default: () => 'now()' })
  updatedAt: Date
}
