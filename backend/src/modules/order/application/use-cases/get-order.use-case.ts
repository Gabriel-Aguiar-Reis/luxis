import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import {
  OrderDetailDto,
  OrderNearbyHolderDto
} from '@/modules/order/application/dtos/order.dto'
import { OrderItemAvailability } from '@/modules/order/domain/enums/order-item-availability.enum'
import {
  ORDER_REPOSITORY,
  OrderRepository
} from '@/modules/order/domain/repositories/order.repository'
import { SiteSettingsRepository } from '@/modules/site-settings/domain/repositories/site-settings.repository'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/** Centavos inteiros: preço e quantidade pequenos, sem erro de ponto flutuante. */
const toCents = (price: string): number => Math.round(Number(price) * 100)
const fromCents = (cents: number): string => (cents / 100).toFixed(2)

@Injectable()
export class GetOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository,
    @Inject('SiteSettingsRepository')
    private readonly siteSettings: SiteSettingsRepository
  ) {}

  /**
   * Detalhe do pedido. A revendedora só lê o que é dela: pedido de outra
   * revendedora, da administração ou inexistente dá o MESMO 404 (igual ao
   * `updateStatus`); a administração lê qualquer um. O telefone da cliente sai
   * porque quem lê é a dona do pedido (ou a administração); e-mail e CPF nunca.
   * `nearby` só vem nos itens MISSING e traz nome e peças, nada mais.
   */
  async execute(user: UserPayload, id: string): Promise<OrderDetailDto> {
    const detail = await this.orders.findDetail(id)
    if (
      !detail ||
      (user.role === Role.RESELLER && detail.order.resellerId !== user.id)
    ) {
      throw new NotFoundException('Order not found')
    }
    const { order } = detail

    const missing = [
      ...new Set(
        order.items
          .filter((i) => i.availability === OrderItemAvailability.MISSING)
          .map((i) => i.productModelId)
      )
    ]
    const nearbyByModel = new Map<string, OrderNearbyHolderDto[]>()
    if (missing.length > 0) {
      const { radiusKm } = await this.siteSettings.get()
      const rows = await this.orders.nearbyHolders({
        customerId: order.customerId,
        excludeResellerId: order.resellerId,
        modelIds: missing,
        radiusKm
      })
      for (const r of rows) {
        const list = nearbyByModel.get(r.modelId) ?? []
        list.push({ resellerName: r.resellerName, units: r.units })
        nearbyByModel.set(r.modelId, list)
      }
    }

    let totalCents = 0
    const items = order.items.map((i) => {
      const discountCents = toCents(i.discount)
      const lineCents = toCents(i.unitPrice) * i.quantity - discountCents
      totalCents += lineCents
      return {
        id: i.id,
        productModelId: i.productModelId,
        name: detail.itemNames[i.productModelId] ?? '',
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discount: i.discount,
        lineTotal: fromCents(lineCents),
        basePrice: i.basePrice,
        promotion:
          i.promotionId && detail.promotionNames[i.promotionId]
            ? { name: detail.promotionNames[i.promotionId] }
            : null,
        availability: i.availability,
        retiredQuantity: i.retiredQuantity,
        nearby:
          i.availability === OrderItemAvailability.MISSING
            ? (nearbyByModel.get(i.productModelId) ?? [])
            : []
      }
    })

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      migrated: order.migrated,
      customer: {
        id: detail.customerId,
        name: detail.customerName,
        phone: detail.customerPhone
      },
      assignedTo: order.resellerId ? 'RESELLER' : 'ADMIN',
      total: fromCents(totalCents),
      items,
      appliedRules: order.appliedRules.map((r) => ({
        name: r.name,
        code: r.code,
        discount: r.discount
      }))
    }
  }
}
