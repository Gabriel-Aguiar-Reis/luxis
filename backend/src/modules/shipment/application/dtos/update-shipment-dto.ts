import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsUUID
} from 'class-validator'
import { UUID } from 'crypto'
import { ApiProperty } from '@nestjs/swagger'

export class UpdateShipmentDto {
  @ApiProperty({
    description: 'The ID of the reseller',
    example: '123e4567-e89b-12d3-a456-426614174000',
    type: String,
    required: false
  })
  @IsUUID()
  @IsOptional()
  resellerId?: UUID

  @ApiProperty({
    description: 'The IDs of the products',
    example: [
      '123e4567-e89b-12d3-a456-426614174000',
      '123e4567-e89b-12d3-a456-426614174001'
    ],
    type: [String],
    required: false
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Selecione pelo menos uma peça.' })
  @IsUUID('all', {
    each: true,
    message: 'Identificador de peça inválido.'
  })
  @ArrayUnique({ message: 'Há peças repetidas na lista.' })
  @IsOptional()
  productIds?: UUID[]
}
