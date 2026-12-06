import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
import { Order } from '@/modules/order/domain/entities/order.entity'
import { OrderConfirmationPreviewDto } from '@/modules/order/application/dtos/order.dto'
import {
  ORDER_REPOSITORY,
  OrderRepository
} from '@/modules/order/domain/repositories/order.repository'
import {
  diffConfirmation,
  summarizeConfirmation
} from '@/modules/order/domain/services/order-confirmation'
import { PRICING_SERVICE } from '@/modules/pricing/domain/pricing.types'
import { PricingService } from '@/modules/pricing/application/services/pricing.service'
import {
  PROMOTION_REPOSITORY,
  PromotionRepository
} from '@/modules/promotion/domain/repositories/promotion.repository'
import { remainingUnits } from '@/shared/infra/persistence/typeorm/usage-limit'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class PreviewOrderConfirmationUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository,
    @Inject(PRICING_SERVICE)
    private readonly pricing: PricingService,
    @Inject(PROMOTION_REPOSITORY)
    private readonly promotions: PromotionRepository
  ) {}

  /**
   * Compara, por item, o preço do pedido com o atual do modelo (mesmo modelo
   * arquivado). Pedido de outra revendedora ou inexistente: o MESMO 404 do
   * detalhe. Pedido migrado nunca marca mudança.
   *
   * Item de promoção: decide como a confirmação, mas SEM consumir. `restam` =
   * limite − consumido − reservado por OUTROS pedidos (a consulta exclui o
   * próprio pedido: a reserva dele é dele). Itens do mesmo alvo abatem do
   * mesmo saldo, na ordem do pedido. Cabe → o preço do pedido segue valendo;
   * não cabe → preço base atual e `limitExhausted`.
   */
  async execute(
    user: UserPayload,
    id: string
  ): Promise<OrderConfirmationPreviewDto> {
    const detail = await this.orders.findDetail(id)
    if (
      !detail ||
      (user.role === Role.RESELLER && detail.order.resellerId !== user.id)
    ) {
      throw new NotFoundException('Order not found')
    }
    const { order } = detail
    const current = await this.pricing.currentPrices([
      ...new Set(order.items.map((i) => i.productModelId as UUID))
    ])
    const state = await this.promotionStates(order)
    const lines = diffConfirmation(
      order.items.map((i) => ({
        id: i.id,
        productModelId: i.productModelId,
        name: detail.itemNames[i.productModelId] ?? '',
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        promotionState: state.get(i.id)
      })),
      current,
      order.migrated
    )
    return { lines, ...summarizeConfirmation(lines) }
  }

  private async promotionStates(
    order: Order
  ): Promise<Map<string, 'KEPT' | 'EXHAUSTED'>> {
    const states = new Map<string, 'KEPT' | 'EXHAUSTED'>()
    const targetIds = [
      ...new Set(
        order.items.flatMap((i) =>
          i.promotionTargetId ? [i.promotionTargetId] : []
        )
      )
    ]
    if (targetIds.length === 0) return states
    const usage = await this.promotions.findTargetUsage(targetIds, order.id)
    const left = new Map<string, number | null>(
      usage.map((u) => [
        u.targetId,
        remainingUnits(u.unitLimit, u.unitsConsumed, u.reserved)
      ])
    )
    for (const item of order.items) {
      if (!item.promotionTargetId) continue
      const units = item.quantity - item.retiredQuantity
      const remaining = left.get(item.promotionTargetId) ?? null
      if (remaining === null || units <= 0) {
        states.set(item.id, 'KEPT')
      } else if (units <= remaining) {
        states.set(item.id, 'KEPT')
        left.set(item.promotionTargetId, remaining - units)
      } else {
        states.set(item.id, 'EXHAUSTED')
      }
    }
    return states
  }
}
