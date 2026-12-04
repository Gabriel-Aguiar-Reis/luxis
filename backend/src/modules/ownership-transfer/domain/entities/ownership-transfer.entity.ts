import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { ItemStatus } from '@/shared/domain/item-decision'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'

/** Peça de uma transferência, com a decisão tomada sobre ela. */
export class TransferItem {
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

export class OwnershipTransfer {
  @ApiProperty({
    description: 'The ID of the ownership transfer',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String
  })
  public readonly id: UUID

  @ApiProperty({
    description: 'The pieces of the transfer, each with its own decision',
    type: [TransferItem]
  })
  public items: TransferItem[]

  @ApiProperty({
    description: 'The ID of the from reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String
  })
  public fromResellerId: UUID

  @ApiProperty({
    description: 'The ID of the to reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String
  })
  public toResellerId: UUID

  @ApiProperty({
    description: 'The transfer date',
    example: '2023-10-01T12:00:00Z',
    type: Date
  })
  public transferDate: Date

  @ApiProperty({
    description:
      'The status of the ownership transfer (calculated from the pieces)',
    enum: OwnershipTransferStatus,
    example: OwnershipTransferStatus.PENDING,
    type: String
  })
  public status: OwnershipTransferStatus

  @ApiProperty({
    description: 'The finished transfer this one corrects (if any)',
    type: String,
    nullable: true
  })
  public correctsId: UUID | null

  constructor(
    id: UUID,
    items: TransferItem[],
    fromResellerId: UUID,
    toResellerId: UUID,
    transferDate: Date,
    status: OwnershipTransferStatus = OwnershipTransferStatus.PENDING,
    correctsId: UUID | null = null
  ) {
    this.id = id
    this.items = items
    this.fromResellerId = fromResellerId
    this.toResellerId = toResellerId
    this.transferDate = transferDate
    this.status = status
    this.correctsId = correctsId
  }

  /** Primeira peça (coluna legada `product_id`, usada pelos KPIs). */
  get productId(): UUID | undefined {
    return this.items[0]?.productId
  }
}
