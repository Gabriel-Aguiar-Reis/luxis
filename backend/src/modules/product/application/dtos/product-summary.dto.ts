import { ApiProperty } from '@nestjs/swagger'
import { UUID } from 'crypto'

/** Contagem e somas das peças de um modelo num status (agregado no banco). */
export class ProductSummaryRowDto {
  @ApiProperty({ type: String })
  modelId: UUID

  @ApiProperty({ enum: ['IN_STOCK', 'ASSIGNED', 'SOLD'] })
  status: string

  @ApiProperty({ type: 'number' })
  count: number

  @ApiProperty({ type: String, example: '1250.00' })
  totalCost: string

  @ApiProperty({ type: String, example: '2500.00' })
  totalSalePrice: string
}
