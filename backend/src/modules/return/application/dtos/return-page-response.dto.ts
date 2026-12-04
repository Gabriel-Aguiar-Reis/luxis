import { GetAllReturnDto } from '@/modules/return/application/dtos/get-all-return.dto'
import { ApiProperty } from '@nestjs/swagger'

export class ReturnPageResponseDto {
  @ApiProperty({ type: [GetAllReturnDto] })
  items: GetAllReturnDto[]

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
}
