import { Customer } from '@/modules/customer/domain/entities/customer.entity'
import { ApiProperty } from '@nestjs/swagger'

export class CustomerPageItemDto extends Customer {
  @ApiProperty({
    type: 'number',
    description: 'Compras válidas (vendas não canceladas).'
  })
  purchaseCount: number

  @ApiProperty({ type: String, example: '1250.00' })
  totalSpent: string

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Data da última compra válida.'
  })
  lastPurchase: string | null
}

export class CustomerPageResponseDto {
  @ApiProperty({ type: [CustomerPageItemDto] })
  items: CustomerPageItemDto[]

  @ApiProperty({ type: 'number', description: 'Total que atende aos filtros.' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}
