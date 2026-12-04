import { Sale } from '@/modules/sale/domain/entities/sale.entity'
import { UUID } from 'crypto'
import { SalePageQueryDto } from '@/modules/sale/application/dtos/sale-page-query.dto'

export type SalePage = {
  items: Sale[]
  total: number
  statusCounts: Record<string, number>
  totals: { totalAmount: string }
}

/** Vendas que valem (sem pendentes e canceladas) por dia, nos últimos 6 meses. */
export type SaleDailyRow = {
  /** Dia da venda, `AAAA-MM-DD`. */
  day: string
  resellerId: string
  resellerName: string
  count: number
  totalAmount: string
  pieces: number
}

/** Totais por status, sem recorte de data (a receber, atrasadas, a confirmar). */
export type SaleStatusRow = {
  status: string
  count: number
  totalAmount: string
  /** Saldo a receber das parcelas em aberto. */
  outstanding: string
  /** Vendas com saldo maior que zero. */
  openCount: number
}

export type SaleOverdueItem = {
  id: string
  customerId: string | null
  customerName: string
  resellerName: string
  saleDate: string
  outstanding: string
}

export type SaleSummary = {
  daily: SaleDailyRow[]
  byStatus: SaleStatusRow[]
  /** As atrasadas de maior saldo (para o card de KPI). */
  topOverdue: SaleOverdueItem[]
}

export type CustomerPurchaseFacts = {
  /** Compras por cliente, sem canceladas. */
  customers: {
    customerId: string
    first: string
    last: string
    count: number
    total: string
  }[]
  /** Cliente e dia de compra (distintos), nos últimos 6 meses. */
  recent: { customerId: string; day: string }[]
}

export abstract class SaleRepository {
  abstract summarize(scopeResellerId?: UUID): Promise<SaleSummary>
  abstract customerFacts(scopeResellerId?: UUID): Promise<CustomerPurchaseFacts>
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
