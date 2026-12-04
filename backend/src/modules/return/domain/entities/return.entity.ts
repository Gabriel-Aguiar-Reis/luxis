import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { ItemStatus } from '@/shared/domain/item-decision'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'

/** Peça de uma devolução, com a decisão tomada sobre ela. */
export class ReturnItem {
  @ApiProperty({ description: 'The ID of the product', type: String })
  public readonly productId: UUID

  @ApiProperty({ enum: ItemStatus, enumName: 'ItemStatus', type: String })
  public status: ItemStatus

  @ApiProperty({ type: String, nullable: true })
  public reason: string | null

  @ApiProperty({ type: String, nullable: true })
  public decidedBy: UUID | null

  @ApiProperty({ type: Date, nullable: true })
  public decidedAt: Date | null

  constructor(
    productId: UUID,
    status: ItemStatus = ItemStatus.PENDING,
    reason: string | null = null,
    decidedBy: UUID | null = null,
    decidedAt: Date | null = null
  ) {
    this.productId = productId
    this.status = status
    this.reason = reason
    this.decidedBy = decidedBy
    this.decidedAt = decidedAt
  }
}

export class Return {
  @ApiProperty({
    description: 'The ID of the return',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String
  })
  public readonly id: UUID

  @ApiProperty({
    description: 'The ID of the reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String
  })
  public readonly resellerId: UUID

  @ApiProperty({
    description: 'The pieces being returned, each with its own decision',
    type: [ReturnItem]
  })
  public items: ReturnItem[]

  @ApiProperty({
    description: 'The status of the return',
    enum: ReturnStatus,
    example: ReturnStatus.PENDING,
    type: String
  })
  public status: ReturnStatus

  @ApiProperty({
    description: 'The creation date of the return',
    example: '2024-01-01',
    type: Date
  })
  public readonly createdAt: Date

  constructor(
    id: UUID,
    resellerId: UUID,
    items: ReturnItem[],
    status: ReturnStatus,
    createdAt: Date
  ) {
    this.id = id
    this.resellerId = resellerId
    this.items = items
    this.status = status
    this.createdAt = createdAt
  }

  get productIds(): UUID[] {
    return this.items.map((item) => item.productId)
  }
}
