import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested
} from 'class-validator'
import { UUID } from 'crypto'
import { ItemStatus } from '@/shared/domain/item-decision'

/** Decisões possíveis sobre uma peça (as demais situações são calculadas). */
export enum ItemDecisionStatus {
  ACCEPTED = ItemStatus.ACCEPTED,
  REJECTED = ItemStatus.REJECTED,
  CANCELLED = ItemStatus.CANCELLED
}

export class ItemDecisionDto {
  @ApiProperty({
    type: String,
    description: 'The product the decision is about'
  })
  @IsUUID()
  productId: UUID

  @ApiProperty({ enum: ItemDecisionStatus, enumName: 'ItemDecisionStatus' })
  @IsEnum(ItemDecisionStatus)
  status: ItemDecisionStatus

  @ApiProperty({ required: false, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string
}

export class DecideItemsDto {
  @ApiProperty({ type: [ItemDecisionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ItemDecisionDto)
  decisions: ItemDecisionDto[]
}
