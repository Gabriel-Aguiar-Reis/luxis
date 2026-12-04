import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsDate,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'

export const CUSTOMER_SORT_FIELDS = [
  'name',
  'phone',
  'purchaseCount',
  'totalSpent',
  'lastPurchase'
] as const
export type CustomerSortField = (typeof CUSTOMER_SORT_FIELDS)[number]

export class CustomerPageQueryDto {
  @ApiPropertyOptional({ type: 'number', default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({
    type: 'number',
    default: 50,
    minimum: 1,
    maximum: 200
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number

  @ApiPropertyOptional({
    description: 'Busca por nome ou telefone.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${CUSTOMER_SORT_FIELDS.join(', ')}.`,
    example: 'name:asc'
  })
  @IsOptional()
  @Matches(
    new RegExp(`^(${CUSTOMER_SORT_FIELDS.join('|')}):(asc|desc)$`, 'i'),
    { message: 'sort inválido' }
  )
  sort?: string

  @ApiPropertyOptional({ type: 'number', description: 'Compras mínimas.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minPurchases?: number

  @ApiPropertyOptional({ type: 'number', description: 'Compras máximas.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxPurchases?: number

  @ApiPropertyOptional({ type: 'number', description: 'Total gasto mínimo.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minSpent?: number

  @ApiPropertyOptional({ type: 'number', description: 'Total gasto máximo.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxSpent?: number

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  lastPurchaseFrom?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  lastPurchaseTo?: Date
}
