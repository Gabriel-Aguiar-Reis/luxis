import { IsCurrency, IsOptional, IsString } from 'class-validator'
import { ApiProperty } from '@nestjs/swagger'
export class UpdateProductDto {
  @ApiProperty({
    description: 'The unit cost of the product',
    example: '100.00',
    type: String,
    required: false
  })
  @IsString()
  @IsOptional()
  @IsCurrency({ allow_negatives: false, require_decimal: true })
  unitCost?: string

  @ApiProperty({
    description: 'The sale price of the product',
    example: '100.00',
    type: String,
    required: false
  })
  @IsString()
  @IsOptional()
  @IsCurrency({ allow_negatives: false, require_decimal: true })
  salePrice?: string
}
