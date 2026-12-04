import { GetSaleDto } from '@/modules/sale/application/dtos/get-sale.dto'
import { ApiProperty } from '@nestjs/swagger'

export class SalePageTotalsDto {
  @ApiProperty({ type: String, example: '2417.80' })
  totalAmount: string
}

export class SalePageResponseDto {
  @ApiProperty({ type: [GetSaleDto] })
  items: GetSaleDto[]

  @ApiProperty({ type: 'number', description: 'Total que atende aos filtros.' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description:
      'Quantidade por status, sem aplicar o filtro de status (para as abas).'
  })
  statusCounts: Record<string, number>

  @ApiProperty({ type: SalePageTotalsDto })
  totals: SalePageTotalsDto
}
