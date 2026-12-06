import { UUID } from 'crypto'
import { OrderItemAvailability } from '@/modules/order/domain/enums/order-item-availability.enum'

/** Item do pedido: modelo, quantidade e preço unitário gravado pelo servidor. */
export class OrderItem {
  constructor(
    public readonly id: UUID,
    public readonly productModelId: UUID,
    public readonly quantity: number,
    public readonly unitPrice: string,
    public readonly availability: OrderItemAvailability,
    public readonly retiredQuantity: number
  ) {}
}
