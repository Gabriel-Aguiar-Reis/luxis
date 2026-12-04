import { ApiProperty } from '@nestjs/swagger'
import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { ItemStatus } from '@/shared/domain/item-decision'
import { UUID } from 'crypto'

export class OwnershipTransferItemDto {
  @ApiProperty({ description: 'The ID of the product', type: String })
  productId: UUID

  @ApiProperty({
    description: 'The serial number of the product',
    type: String
  })
  serialNumber: string

  @ApiProperty({
    description:
      'The name of the product model (null if the model was removed)',
    type: String,
    nullable: true
  })
  modelName: string | null

  @ApiProperty({
    description:
      'The sale price of the product (null if the product was removed)',
    example: '150.00',
    type: String,
    nullable: true
  })
  salePrice: string | null

  @ApiProperty({
    description: 'The decision taken on this piece',
    enum: ItemStatus,
    enumName: 'ItemStatus',
    type: String
  })
  status: ItemStatus

  @ApiProperty({
    description: 'Why the piece was rejected or cancelled',
    type: String,
    nullable: true
  })
  reason: string | null
}

export class OwnershipTransferWithSerialDto {
  @ApiProperty({
    description: 'The ID of the ownership transfer',
    type: String
  })
  id: UUID

  @ApiProperty({
    description: 'The pieces of the transfer, each with its own status',
    type: [OwnershipTransferItemDto]
  })
  products: OwnershipTransferItemDto[]

  @ApiProperty({ description: 'The ID of the from reseller', type: String })
  fromResellerId: UUID

  @ApiProperty({ description: 'The name of the from reseller', type: String })
  fromResellerName: string

  @ApiProperty({ description: 'The ID of the to reseller', type: String })
  toResellerId: UUID

  @ApiProperty({ description: 'The name of the to reseller', type: String })
  toResellerName: string

  @ApiProperty({ description: 'The transfer date', type: Date })
  transferDate: Date

  @ApiProperty({
    description: 'The status of the ownership transfer (calculated)',
    enum: OwnershipTransferStatus,
    type: String
  })
  status: OwnershipTransferStatus

  @ApiProperty({
    description: 'The finished transfer this one corrects (if any)',
    type: String,
    nullable: true
  })
  correctsId: UUID | null

  @ApiProperty({
    description: 'The transfer that corrected this one (if any)',
    type: String,
    nullable: true
  })
  correctedById: UUID | null
}
