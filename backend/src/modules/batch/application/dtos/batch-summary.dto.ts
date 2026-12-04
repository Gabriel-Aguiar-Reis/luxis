import { ApiProperty } from '@nestjs/swagger'
import { UUID } from 'crypto'

/** Lote sem as peças: o bastante para totais, KPIs e listas de fornecedores. */
export class BatchSummaryDto {
  @ApiProperty({ type: String })
  id: UUID

  @ApiProperty({ type: String, format: 'date-time' })
  arrivalDate: Date

  @ApiProperty({ type: String })
  supplierId: UUID

  @ApiProperty({ type: String })
  supplierName: string

  @ApiProperty({ type: 'number', description: 'Peças do lote.' })
  totalItems: number

  @ApiProperty({ type: String, example: '1224.00' })
  totalCost: string

  @ApiProperty({ type: 'number', description: 'Modelos distintos no lote.' })
  modelCount: number
}
