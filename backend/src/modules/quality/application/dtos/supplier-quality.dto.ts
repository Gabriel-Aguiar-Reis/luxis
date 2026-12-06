import { ApiProperty } from '@nestjs/swagger'
import { UUID } from 'crypto'

export class SupplierQualityDto {
  @ApiProperty() supplierId: UUID
  @ApiProperty() supplierName: string
  @ApiProperty({ description: 'Ocorrências não canceladas' })
  occurrences: number
  @ApiProperty() openCount: number
  @ApiProperty({ description: 'Abertas com primeiro envio há mais de 30 dias' })
  overdueCount: number
  @ApiProperty() rebathedCount: number
  @ApiProperty() exchangedCount: number
  @ApiProperty() refundedCount: number
  @ApiProperty() lostCount: number
  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Média de dias entre o primeiro envio e o desfecho (fechadas com envio; perda direta sem remessa fica de fora)'
  })
  averageDaysToResolve: number | null
  @ApiProperty({ description: 'Custo total com o fornecedor (tabela fechada)' })
  totalCost: number
}
