import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'

export const BATCH_SORT_FIELDS = [
  'arrivalDate',
  'supplierName',
  'totalItems',
  'totalCost'
] as const
export type BatchSortField = (typeof BATCH_SORT_FIELDS)[number]

export class BatchPageQueryDto {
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
    description: 'Busca pelo nome do fornecedor.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${BATCH_SORT_FIELDS.join(', ')}.`,
    example: 'arrivalDate:desc'
  })
  @IsOptional()
  @Matches(new RegExp(`^(${BATCH_SORT_FIELDS.join('|')}):(asc|desc)$`, 'i'), {
    message: 'sort inválido'
  })
  sort?: string

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  arrivalFrom?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  arrivalTo?: Date
}
