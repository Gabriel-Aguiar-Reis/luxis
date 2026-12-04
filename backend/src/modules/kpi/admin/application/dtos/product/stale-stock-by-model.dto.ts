import { ApiProperty } from '@nestjs/swagger'

export class StaleStockByModelDto {
  @ApiProperty({ type: String })
  modelId: string

  @ApiProperty({ type: String })
  modelName: string

  @ApiProperty({ type: 'number', description: 'Peças paradas do modelo.' })
  count: number

  @ApiProperty({
    type: String,
    example: '1224.00',
    description: 'Preço de venda somado.'
  })
  value: string
}
