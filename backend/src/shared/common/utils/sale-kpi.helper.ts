import { ObjectLiteral, SelectQueryBuilder } from 'typeorm'
import { SaleStatus } from '@/modules/sale/domain/enums/sale-status.enum'

/**
 * Vendas que contam como faturamento/venda efetiva nos KPIs. Ficam de fora
 * as pendentes (ainda não confirmadas) e as canceladas.
 */
export const BILLING_SALE_STATUSES: SaleStatus[] = [
  SaleStatus.CONFIRMED,
  SaleStatus.INSTALLMENTS_PENDING,
  SaleStatus.INSTALLMENTS_PAID,
  SaleStatus.INSTALLMENTS_OVERDUE
]

export function onlyBillableSales<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias = 'sale'
): SelectQueryBuilder<T> {
  return qb.andWhere(`${alias}.status IN (:...billableSaleStatuses)`, {
    billableSaleStatuses: BILLING_SALE_STATUSES
  })
}

/** Fragmento SQL cru equivalente, para consultas escritas à mão. */
export const BILLABLE_SALE_STATUS_SQL = BILLING_SALE_STATUSES.map(
  (status) => `'${status}'`
).join(', ')

/**
 * Extrai ano e mês (mês 0-11) de uma data de venda sem depender do fuso do
 * servidor: colunas `date` chegam como 'AAAA-MM-DD'.
 */
export function yearAndMonthOf(saleDate: Date | string): {
  year: number
  month: number
} {
  if (typeof saleDate === 'string') {
    return {
      year: Number(saleDate.slice(0, 4)),
      month: Number(saleDate.slice(5, 7)) - 1
    }
  }
  return { year: saleDate.getUTCFullYear(), month: saleDate.getUTCMonth() }
}
