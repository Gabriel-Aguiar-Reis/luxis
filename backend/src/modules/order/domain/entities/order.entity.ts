import { UUID } from 'crypto'
import { OrderAssignedBy } from '@/modules/order/domain/enums/order-assigned-by.enum'
import { OrderStatus } from '@/modules/order/domain/enums/order-status.enum'

/**
 * Pedido: pedido de contato de uma cliente do site por uma peça (modelo).
 * `resellerId` nulo = atendido pela administração. Também é o sujeito CASL
 * `Pedido` (a revendedora só lê/atualiza os próprios). `distanceKm` é interna:
 * nenhum DTO de resposta a expõe.
 */
export class Order {
  constructor(
    public readonly id: UUID,
    public readonly code: string,
    public readonly customerId: UUID,
    public readonly productModelId: UUID,
    public readonly resellerId: UUID | null,
    public readonly assignedBy: OrderAssignedBy,
    public readonly distanceKm: number | null,
    public readonly status: OrderStatus,
    public readonly waOpenedAt: Date | null,
    public readonly contactedAt: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}
}
