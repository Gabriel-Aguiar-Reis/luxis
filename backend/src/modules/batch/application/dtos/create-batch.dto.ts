import {
  ArrayNotEmpty,
  IsArray,
  IsDate,
  IsNotEmpty,
  IsUUID,
  ValidateNested
} from 'class-validator'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'
import { ProductEntryDto } from '@/modules/batch/application/dtos/product-entry-dto'

import { Type } from 'class-transformer'

export class CreateBatchDto {
  @ApiProperty({
    description: 'The arrival date of the batch',
    example: '2023-10-01T12:00:00Z',
    type: Date,
    required: true
  })
  @Type(() => Date)
  @IsDate()
  @IsNotEmpty()
  arrivalDate: Date

  @ApiProperty({
    description: 'The ID of the supplier',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    required: true
  })
  @IsUUID()
  @IsNotEmpty()
  supplierId: UUID

  @ApiProperty({
    description: 'The items of the batch',
    example: [
      {
        modelName: 'Model Name',
        categoryId: '123e4567-e89b-12d3-a456-426614174000',
        quantity: 1,
        unitCost: '100.00',
        salePrice: '100.00',
        modelId: '123e4567-e89b-12d3-a456-426614174000'
      }
    ],
    type: [ProductEntryDto],
    required: true
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Informe pelo menos um item no lote.' })
  @ValidateNested({ each: true })
  @Type(() => ProductEntryDto)
  entries: ProductEntryDto[]
}
