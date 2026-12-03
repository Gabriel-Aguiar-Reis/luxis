import { SaleStatus } from '@/modules/sale/domain/enums/sale-status.enum'

export class SaleStatusManager {
  private static readonly validTransitions: Record<SaleStatus, SaleStatus[]> = {
    [SaleStatus.PENDING]: [
      SaleStatus.CONFIRMED,
      SaleStatus.CANCELLED,
      SaleStatus.INSTALLMENTS_PENDING,
      SaleStatus.INSTALLMENTS_PAID
    ],
    [SaleStatus.CONFIRMED]: [
      SaleStatus.INSTALLMENTS_PENDING,
      SaleStatus.INSTALLMENTS_PAID,
      SaleStatus.CANCELLED
    ],
    // Cancelar uma venda já confirmada (cliente desistiu/devolveu) devolve as
    // peças ao estoque de quem vendeu — ver UpdateSaleStatusUseCase.restoreStock
    [SaleStatus.INSTALLMENTS_PENDING]: [
      SaleStatus.INSTALLMENTS_PAID,
      SaleStatus.INSTALLMENTS_OVERDUE,
      SaleStatus.CANCELLED
    ],
    [SaleStatus.INSTALLMENTS_PAID]: [SaleStatus.CANCELLED],
    [SaleStatus.INSTALLMENTS_OVERDUE]: [
      SaleStatus.INSTALLMENTS_PENDING,
      SaleStatus.INSTALLMENTS_PAID,
      SaleStatus.CANCELLED
    ],
    [SaleStatus.CANCELLED]: []
  }

  static canTransition(from: SaleStatus, to: SaleStatus): boolean {
    return this.validTransitions[from]?.includes(to)
  }
}
