import { Batch } from '@/modules/batch/domain/entities/batch.entity'
import { BatchPageQueryDto } from '@/modules/batch/application/dtos/batch-page-query.dto'
import { UUID } from 'crypto'

export abstract class BatchRepository {
  abstract findAll(): Promise<Batch[]>
  abstract findPage(
    query: BatchPageQueryDto
  ): Promise<{ items: Batch[]; total: number }>
  abstract findAllByMonthAndYear(month: number, year: number): Promise<Batch[]>
  abstract findById(id: UUID): Promise<Batch | null>
  abstract create(batch: Batch): Promise<Batch>
  abstract delete(id: UUID): Promise<void>
}
