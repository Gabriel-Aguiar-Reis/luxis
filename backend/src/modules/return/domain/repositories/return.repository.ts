import { Return } from '@/modules/return/domain/entities/return.entity'
import { ReturnStatus } from '@/modules/return/domain/enums/return-status.enum'
import { UUID } from 'crypto'
import { ReturnPageQueryDto } from '@/modules/return/application/dtos/return-page-query.dto'

export type ReturnPage = {
  items: Return[]
  total: number
  statusCounts: Record<string, number>
}

export interface ReturnRepository {
  /** `scopeResellerId` restringe a consulta aos registros de uma revendedora. */
  findPage(
    query: ReturnPageQueryDto,
    scopeResellerId?: UUID
  ): Promise<ReturnPage>
  create(returnEntity: Return): Promise<Return>
  findAll(): Promise<Return[]>
  findById(id: UUID): Promise<Return | null>
  findByResellerId(resellerId: UUID): Promise<Return[]>
  update(returnEntity: Return): Promise<Return>
  updateStatus(id: UUID, status: ReturnStatus): Promise<Return>
  delete(id: UUID): Promise<void>
}
