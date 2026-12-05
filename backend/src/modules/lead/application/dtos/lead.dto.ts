import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min
} from 'class-validator'
import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import {
  LEAD_SEARCH_MAX_LENGTH,
  LEAD_SORTS,
  LeadSort
} from '@/modules/lead/domain/services/lead-search'

/** Padrão do slug do catálogo (minúsculas, dígitos e hífens). */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Status que o PATCH aceita (EXPIRED só nasce na rotina; NEW é o ponto de partida). */
export const SETTABLE_LEAD_STATUSES = [
  LeadStatus.CONTACTED,
  LeadStatus.SOLD,
  LeadStatus.LOST
] as const

export class CreateLeadDto {
  @ApiProperty({
    description: 'Slug da peça no catálogo público',
    example: 'brinco-ouro-perola',
    maxLength: 80
  })
  @IsString()
  @MaxLength(80)
  @Matches(SLUG_PATTERN, { message: 'slug inválido' })
  slug: string
}

/** Resposta pública do lead: NADA além disto (o número só vai dentro do waUrl). */
export class PublicLeadDto {
  @ApiProperty({
    description: 'Código curto do pedido (consta na mensagem do WhatsApp)',
    example: 'K7M2QX'
  })
  code: string

  @ApiProperty({
    description: 'Link do WhatsApp (wa.me) com a mensagem pronta',
    example: 'https://wa.me/5511987654321?text=Ol%C3%A1...'
  })
  waUrl: string

  @ApiProperty({
    description: 'Quem atenderá: uma revendedora ou a administração',
    enum: ['RESELLER', 'ADMIN']
  })
  assignedTo: 'RESELLER' | 'ADMIN'
}

export class LeadPageQueryDto {
  @ApiPropertyOptional({ type: 'number', default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({
    type: 'number',
    default: 20,
    minimum: 1,
    maximum: 100
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

/** Página da revendedora: filtro opcional por status (aplicado no banco). */
export class ResellerLeadPageQueryDto extends LeadPageQueryDto {
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus
}

export class AdminLeadPageQueryDto extends LeadPageQueryDto {
  @ApiPropertyOptional({
    description:
      'Texto: código do lead, nome da peça ou nome da cliente (contém, sem diferenciar maiúsculas)',
    maxLength: LEAD_SEARCH_MAX_LENGTH
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(LEAD_SEARCH_MAX_LENGTH)
  search?: string

  @ApiPropertyOptional({
    enum: LEAD_SORTS,
    default: 'createdAt',
    description:
      'createdAt = mais novos primeiro; status = NEW antes dos demais'
  })
  @IsOptional()
  @IsIn(LEAD_SORTS)
  sort?: LeadSort

  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  resellerId?: string

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start?: Date

  @ApiPropertyOptional({ type: 'string', format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end?: Date
}

export class UpdateLeadStatusDto {
  @ApiProperty({
    enum: SETTABLE_LEAD_STATUSES,
    description: 'Novo status: NEW → CONTACTED → SOLD ou LOST'
  })
  @IsIn(SETTABLE_LEAD_STATUSES)
  status: LeadStatus
}

export class LeadStatusResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ enum: LeadStatus })
  status: LeadStatus
}

/** Contato da cliente: aparece SÓ para a revendedora dona do lead. */
export class LeadCustomerContactDto {
  @ApiProperty({ example: 'Maria Souza' })
  name: string

  @ApiProperty({ type: String, nullable: true, example: '11987654321' })
  phone: string | null
}

export class ResellerLeadDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'K7M2QX' })
  code: string

  @ApiProperty({ example: 'Brinco Ouro Pérola' })
  productName: string

  @ApiProperty({ enum: LeadStatus })
  status: LeadStatus

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date

  @ApiProperty({ type: LeadCustomerContactDto })
  customer: LeadCustomerContactDto
}

export class ResellerLeadPageDto {
  @ApiProperty({ type: [ResellerLeadDto] })
  items: ResellerLeadDto[]

  @ApiProperty({ type: 'number' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}

/** Cliente na visão da administração: CPF só mascarado, nunca cifra/hash. */
export class AdminLeadCustomerDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'Maria Souza' })
  name: string

  @ApiProperty({ type: String, nullable: true })
  email: string | null

  @ApiProperty({ type: String, nullable: true, example: '***.***.***-25' })
  cpfMask: string | null
}

export class AdminLeadDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'K7M2QX' })
  code: string

  @ApiProperty({ example: 'Brinco Ouro Pérola' })
  productName: string

  @ApiProperty({ enum: LeadStatus })
  status: LeadStatus

  @ApiProperty({ enum: ['RESELLER', 'ADMIN'] })
  assignedTo: 'RESELLER' | 'ADMIN'

  @ApiProperty({
    enum: LeadAssignedBy,
    description: 'Como o lead chegou ao destinatário (dado interno, só admin)'
  })
  assignedBy: LeadAssignedBy

  @ApiProperty({
    type: 'number',
    nullable: true,
    example: 12.4,
    description:
      'Distância aproximada em km até a revendedora (dado interno, só admin); null sem revendedora'
  })
  distanceKm: number | null

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resellerId: string | null

  @ApiProperty({ type: String, nullable: true })
  resellerName: string | null

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  contactedAt: Date | null

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  waOpenedAt: Date | null

  @ApiProperty({ type: AdminLeadCustomerDto })
  customer: AdminLeadCustomerDto
}

export class AdminLeadPageDto {
  @ApiProperty({ type: [AdminLeadDto] })
  items: AdminLeadDto[]

  @ApiProperty({ type: 'number' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}
