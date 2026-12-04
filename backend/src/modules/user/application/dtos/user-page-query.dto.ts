import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserStatus } from '@/modules/user/domain/enums/user-status.enum'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'

export const USER_SORT_FIELDS = [
  'fullName',
  'email',
  'phone',
  'role',
  'status'
] as const
export type UserSortField = (typeof USER_SORT_FIELDS)[number]

/** Aceita `a,b` ou `a&a=b` e entrega sempre uma lista. */
const toList = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined
  const raw = Array.isArray(value) ? value : [value]
  return raw.flatMap((item) => String(item).split(',')).filter(Boolean)
}

export class UserPageQueryDto {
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
    description: 'Busca por nome, e-mail ou telefone.',
    maxLength: 80
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string

  @ApiPropertyOptional({
    description: `Ordenação "campo:asc|desc". Campos: ${USER_SORT_FIELDS.join(', ')}.`,
    example: 'fullName:asc'
  })
  @IsOptional()
  @Matches(new RegExp(`^(${USER_SORT_FIELDS.join('|')}):(asc|desc)$`, 'i'), {
    message: 'sort inválido'
  })
  sort?: string

  @ApiPropertyOptional({ enum: UserStatus, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(UserStatus, { each: true })
  status?: UserStatus[]

  @ApiPropertyOptional({ enum: Role, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(Role, { each: true })
  role?: Role[]
}
