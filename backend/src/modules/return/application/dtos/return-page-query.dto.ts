import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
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

export const RETURN_SORT_FIELDS = [
  'createdAt',
  'status',
  'resellerName',
  'itemCount'
] as const
export type ReturnSortField = (typeof RETURN_SORT_FIELDS)[number]

/** Aceita `a,b` ou `a&a=b` e entrega sempre uma lista. */
const toList = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined
  const raw = Array.isArray(value) ? value : [value]
  return raw.flatMap((item) => String(item).split(',')).filter(Boolean)
}

export class ReturnPageQueryDto {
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
    description: 'Busca por nome da revendedora, série ou modelo das peças.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${RETURN_SORT_FIELDS.join(', ')}.`,
    example: 'createdAt:desc'
  })
  @IsOptional()
  @Matches(new RegExp(`^(${RETURN_SORT_FIELDS.join('|')}):(asc|desc)$`, 'i'), {
    message: 'sort inválido'
  })
  sort?: string

  @ApiPropertyOptional({ enum: ReturnStatus, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(ReturnStatus, { each: true })
  status?: ReturnStatus[]

  @ApiPropertyOptional({ type: [String], description: 'Ids de revendedoras.' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  resellerId?: UUID[]

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  createdFrom?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  createdTo?: Date
}
