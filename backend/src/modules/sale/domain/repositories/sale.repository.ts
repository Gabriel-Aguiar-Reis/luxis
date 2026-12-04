import { Sale } from '@/modules/sale/domain/entities/sale.entity'
import { UUID } from 'crypto'
import { SalePageQueryDto } from '@/modules/sale/application/dtos/sale-page-query.dto'

export type SalePage = {
  items: Sale[]
  total: number
  statusCounts: Record<string, number>
  totals: { totalAmount: string }
}

export abstract class SaleRepository {
  abstract findAll(): Promise<Sale[]>
  abstract findById(id: UUID): Promise<Sale | null>
  abstract findByResellerId(resellerId: UUID): Promise<Sale[]>
  /** `scopeResellerId` restringe a consulta às vendas de uma revendedora. */
  abstract findPage(
    query: SalePageQueryDto,
    scopeResellerId?: UUID
  ): Promise<SalePage>
  abstract create(sale: Sale): Promise<Sale>
  abstract update(sale: Sale): Promise<Sale>
  abstract delete(id: UUID): Promise<void>
}
