import { ApiProperty } from '@nestjs/swagger'
import { GetBatchDto } from '@/modules/batch/application/dtos/get-batch.dto'

export class BatchPageResponseDto {
  @ApiProperty({ type: [GetBatchDto] })
  items: GetBatchDto[]

  @ApiProperty({ type: 'number', description: 'Total que atende aos filtros.' })
  total: number

  @ApiProperty({ type: 'number' })
  page: number

  @ApiProperty({ type: 'number' })
  limit: number
}
