import { OwnershipTransferStatus } from '@/modules/ownership-transfer/domain/enums/ownership-transfer-status.enum'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsArray,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'
import { UUID } from 'crypto'

export const OWNERSHIP_TRANSFER_SORT_FIELDS = [
  'transferDate',
  'status',
  'fromResellerName',
  'toResellerName',
  'serialNumber',
  'salePrice'
] as const
export type OwnershipTransferSortField =
  (typeof OWNERSHIP_TRANSFER_SORT_FIELDS)[number]

/** Aceita `a,b` ou `a&a=b` e entrega sempre uma lista. */
const toList = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined
  const raw = Array.isArray(value) ? value : [value]
  return raw.flatMap((item) => String(item).split(',')).filter(Boolean)
}

export class OwnershipTransferPageQueryDto {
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
    description: 'Busca por número de série, modelo ou nome das revendedoras.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${OWNERSHIP_TRANSFER_SORT_FIELDS.join(', ')}.`,
    example: 'transferDate:desc'
  })
  @IsOptional()
  @Matches(
    new RegExp(
      `^(${OWNERSHIP_TRANSFER_SORT_FIELDS.join('|')}):(asc|desc)$`,
      'i'
    ),
    {
      message: 'sort inválido'
    }
  )
  sort?: string

  @ApiPropertyOptional({ enum: OwnershipTransferStatus, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(OwnershipTransferStatus, { each: true })
  status?: OwnershipTransferStatus[]

  @ApiPropertyOptional({ type: [String], description: 'Ids de revendedoras.' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  fromResellerId?: UUID[]

  @ApiPropertyOptional({ type: [String], description: 'Ids de revendedoras.' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  toResellerId?: UUID[]

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  transferredFrom?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  transferredTo?: Date
}
