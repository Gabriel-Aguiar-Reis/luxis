import { PaymentMethod } from '@/modules/sale/domain/enums/payment-method.enum'
import { SaleStatus } from '@/modules/sale/domain/enums/sale-status.enum'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsArray,
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'
import { UUID } from 'crypto'

export const SALE_SORT_FIELDS = [
  'saleDate',
  'totalAmount',
  'status',
  'paymentMethod',
  'customerName',
  'resellerName'
] as const
export type SaleSortField = (typeof SALE_SORT_FIELDS)[number]

/** Aceita `a,b` ou `a&a=b` e entrega sempre uma lista. */
const toList = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined
  const raw = Array.isArray(value) ? value : [value]
  return raw.flatMap((item) => String(item).split(',')).filter(Boolean)
}

export class SalePageQueryDto {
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
    description: 'Busca por nome do cliente ou da revendedora.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${SALE_SORT_FIELDS.join(', ')}.`,
    example: 'saleDate:desc'
  })
  @IsOptional()
  @Matches(new RegExp(`^(${SALE_SORT_FIELDS.join('|')}):(asc|desc)$`, 'i'), {
    message: 'sort inválido'
  })
  sort?: string

  @ApiPropertyOptional({ enum: SaleStatus, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(SaleStatus, { each: true })
  status?: SaleStatus[]

  @ApiPropertyOptional({ enum: PaymentMethod, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(PaymentMethod, { each: true })
  paymentMethod?: PaymentMethod[]

  @ApiPropertyOptional({ type: [String], description: 'Ids de revendedoras.' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  resellerId?: UUID[]

  @ApiPropertyOptional({ type: [String], description: 'Ids de clientes.' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  customerId?: UUID[]

  @ApiPropertyOptional({ type: 'number', description: 'Total mínimo.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minTotal?: number

  @ApiPropertyOptional({ type: 'number', description: 'Total máximo.' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxTotal?: number

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  soldFrom?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  soldTo?: Date
}
