import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { UUID } from 'crypto'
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
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class PreviewOrderConfirmationUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository,
    @Inject(PRICING_SERVICE)
    private readonly pricing: PricingService
  ) {}

  /**
   * Compara, por item, o preço do pedido com o atual do modelo (mesmo modelo
   * arquivado). Pedido de outra revendedora ou inexistente: o MESMO 404 do
   * detalhe. Pedido migrado nunca marca mudança.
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
    const lines = diffConfirmation(
      order.items.map((i) => ({
        id: i.id,
        productModelId: i.productModelId,
        name: detail.itemNames[i.productModelId] ?? '',
        quantity: i.quantity,
        unitPrice: i.unitPrice
      })),
      current,
      order.migrated
    )
    return { lines, ...summarizeConfirmation(lines) }
  }
}
