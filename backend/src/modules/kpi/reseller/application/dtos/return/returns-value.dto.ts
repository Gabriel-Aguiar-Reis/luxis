import { ApiProperty } from '@nestjs/swagger'

export class ReturnsValueDto {
  @ApiProperty({
    description: 'The total value (sum of sale prices) of the returned pieces',
    example: '230.50',
    type: String
  })
  public totalValue: string
}
