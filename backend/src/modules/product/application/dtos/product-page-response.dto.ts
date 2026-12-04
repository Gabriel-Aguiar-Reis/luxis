import { ProductResponseDto } from '@/modules/product/application/dtos/product-response.dto'
import { ApiProperty } from '@nestjs/swagger'

export class ProductPageTotalsDto {
  @ApiProperty({ type: String, example: '1024.00' })
  unitCost: string

  @ApiProperty({ type: String, example: '2417.80' })
  salePrice: string
}

export class ProductPageResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  items: ProductResponseDto[]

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
      'Quantidade por status, sem aplicar o filtro de status (para as abas).',
    example: { IN_STOCK: 22, ASSIGNED: 20, SOLD: 20 }
  })
  statusCounts: Record<string, number>

  @ApiProperty({
    type: ProductPageTotalsDto,
    description: 'Somas do conjunto filtrado (todas as páginas).'
  })
  totals: ProductPageTotalsDto
}
