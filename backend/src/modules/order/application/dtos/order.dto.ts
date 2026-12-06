import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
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
  Min,
  ValidateNested
} from 'class-validator'
import { OrderAssignedBy } from '@/modules/order/domain/enums/order-assigned-by.enum'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'
import {
  ORDER_SEARCH_MAX_LENGTH,
  ORDER_SORTS,
  OrderSort
} from '@/modules/order/domain/services/order-search'

/** Limites do carrinho: itens distintos e quantidade por item. */
export const MAX_ORDER_ITEMS = 20
export const MAX_ORDER_ITEM_QUANTITY = 20

/** Padrão do slug do catálogo (minúsculas, dígitos e hífens). */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Status que o PATCH aceita (EXPIRED só nasce na rotina; NEW é o ponto de partida). */
export const SETTABLE_ORDER_STATUSES = [
  OrderStatus.CONTACTED,
  OrderStatus.CONFIRMED,
  OrderStatus.LOST
] as const

export class CreateOrderItemDto {
  @ApiProperty({
    description: 'Slug da peça no catálogo público',
    example: 'brinco-ouro-perola',
    maxLength: 80
  })
  @IsString()
  @MaxLength(80)
  @Matches(SLUG_PATTERN, { message: 'slug inválido' })
  slug: string

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 20, example: 1 })
  @IsInt()
  @Min(1)
  @Max(MAX_ORDER_ITEM_QUANTITY)
  quantity: number
}

export class CreateOrderDto {
  @ApiProperty({
    type: () => [CreateOrderItemDto],
    minItems: 1,
    maxItems: MAX_ORDER_ITEMS,
    description:
      'Carrinho: o preço nunca vem do cliente, o servidor cota cada item.'
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ORDER_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[]
}

/** Resposta pública do pedido: NADA além disto (o número só vai dentro do waUrl). */
export class PublicOrderDto {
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

export class OrderPageQueryDto {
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
export class ResellerOrderPageQueryDto extends OrderPageQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus
}

export class AdminOrderPageQueryDto extends OrderPageQueryDto {
  @ApiPropertyOptional({
    description:
      'Texto: código do order, nome da peça ou nome da cliente (contém, sem diferenciar maiúsculas)',
    maxLength: ORDER_SEARCH_MAX_LENGTH
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(ORDER_SEARCH_MAX_LENGTH)
  search?: string

  @ApiPropertyOptional({
    enum: ORDER_SORTS,
    default: 'createdAt',
    description:
      'createdAt = mais novos primeiro; status = NEW antes dos demais'
  })
  @IsOptional()
  @IsIn(ORDER_SORTS)
  sort?: OrderSort

  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus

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

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: SETTABLE_ORDER_STATUSES,
    description: 'Novo status: NEW → CONTACTED → CONFIRMED ou LOST'
  })
  @IsIn(SETTABLE_ORDER_STATUSES)
  status: OrderStatus
}

export class OrderStatusResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus
}

/** Contato da cliente: aparece SÓ para a revendedora dona do pedido. */
export class OrderCustomerContactDto {
  @ApiProperty({ example: 'Maria Souza' })
  name: string

  @ApiProperty({ type: String, nullable: true, example: '11987654321' })
  phone: string | null
}

export class ResellerOrderDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'K7M2QX' })
  code: string

  @ApiProperty({ example: 'Brinco Ouro Pérola' })
  productName: string

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date

  @ApiProperty({ type: OrderCustomerContactDto })
  customer: OrderCustomerContactDto
}

export class ResellerOrderPageDto {
  @ApiProperty({ type: [ResellerOrderDto] })
  items: ResellerOrderDto[]

  @ApiProperty({ type: 'number' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}

/** Cliente na visão da administração: CPF só mascarado, nunca cifra/hash. */
export class AdminOrderCustomerDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'Maria Souza' })
  name: string

  @ApiProperty({ type: String, nullable: true })
  email: string | null

  @ApiProperty({ type: String, nullable: true, example: '***.***.***-25' })
  cpfMask: string | null
}

export class AdminOrderDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id: string

  @ApiProperty({ example: 'K7M2QX' })
  code: string

  @ApiProperty({ example: 'Brinco Ouro Pérola' })
  productName: string

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus

  @ApiProperty({ enum: ['RESELLER', 'ADMIN'] })
  assignedTo: 'RESELLER' | 'ADMIN'

  @ApiProperty({
    enum: OrderAssignedBy,
    description: 'Como o pedido chegou ao destinatário (dado interno, só admin)'
  })
  assignedBy: OrderAssignedBy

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

  @ApiProperty({ type: AdminOrderCustomerDto })
  customer: AdminOrderCustomerDto
}

export class AdminOrderPageDto {
  @ApiProperty({ type: [AdminOrderDto] })
  items: AdminOrderDto[]

  @ApiProperty({ type: 'number' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}
