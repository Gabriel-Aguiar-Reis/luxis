import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDate,
  IsOptional,
  IsUUID
} from 'class-validator'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'

export class CreateOwnershipTransferDto {
  @ApiProperty({
    description: 'The IDs of the products to transfer (one or more)',
    type: [String],
    example: ['123e4567-e89b-12d3-a456-426614174000'],
    required: true
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  productIds: UUID[]

  @ApiProperty({
    description: 'The ID of the from reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    required: false
  })
  @IsUUID()
  @IsOptional()
  fromResellerId?: UUID

  @ApiProperty({
    description: 'The ID of the to reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    required: true
  })
  @IsUUID()
  toResellerId: UUID

  @ApiProperty({
    description: 'The transfer date',
    example: '2023-10-01T12:00:00Z',
    type: Date,
    required: false
  })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  transferDate?: Date

  @ApiProperty({
    description:
      'A finished transfer this one corrects (the pieces go back to who gave them)',
    type: String,
    required: false
  })
  @IsUUID()
  @IsOptional()
  correctsId?: UUID
}
