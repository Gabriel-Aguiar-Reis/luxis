import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable
} from '@nestjs/common'
import {
  MAX_ORDER_ITEM_QUANTITY,
  MAX_ORDER_ITEMS,
  PublicOrderDto
} from '@/modules/order/application/dtos/order.dto'
import {
  PRICING_SERVICE,
  type CartLine
} from '@/modules/pricing/domain/pricing.types'
import type { PricingService } from '@/modules/pricing/application/services/pricing.service'
import { CustomerStatus } from '@/modules/customer/domain/enums/customer-status.enum'
import { CustomerRepository } from '@/modules/customer/domain/repositories/customer.repository'
import {
  ORDER_REPOSITORY,
  OrderRepository
} from '@/modules/order/domain/repositories/order.repository'
import {
  buildWaUrl,
  normalizeWhatsapp
} from '@/modules/order/domain/services/order-whatsapp'
import { SiteSettingsRepository } from '@/modules/site-settings/domain/repositories/site-settings.repository'
import { CustomerPrincipal } from '@/shared/infra/auth/customer/customer-principal'

/** Janela em que o mesmo pedido (cliente + carrinho) devolve o pedido existente. */
export const ORDER_IDEMPOTENCY_WINDOW_MS = 10 * 60_000

/**
 * 409 `PROFILE_INCOMPLETE`: o código vai em `error` (o filtro global usa o nome
 * da exceção) e a mensagem é genérica, igual para cliente sem perfil e com
 * perfil pela metade.
 */
export class ProfileIncompleteException extends ConflictException {
  constructor() {
    super('Complete seu cadastro para continuar.')
    this.name = 'PROFILE_INCOMPLETE'
  }
}

/**
 * 409 `ITEMS_UNAVAILABLE`: algum item do carrinho não está à venda (fora do
 * catálogo ou sem preço). `unavailableSlugs` diz quais; o filtro global repassa.
 */
export class ItemsUnavailableException extends ConflictException {
  constructor(public readonly unavailableSlugs: string[]) {
    super({
      message: 'Alguns itens não estão mais disponíveis.',
      unavailableSlugs
    })
    this.name = 'ITEMS_UNAVAILABLE'
  }
}

export interface CreateOrderLineInput {
  slug: string
  quantity: number
}

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject('CustomerRepository')
    private readonly customers: CustomerRepository,
    @Inject('SiteSettingsRepository')
    private readonly siteSettings: SiteSettingsRepository,
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository,
    @Inject(PRICING_SERVICE)
    private readonly pricing: Pick<PricingService, 'quoteForCheckout'>
  ) {}

  async execute(
    principal: CustomerPrincipal,
    items: CreateOrderLineInput[]
  ): Promise<PublicOrderDto> {
    const customer = await this.customers.findByCognitoSub(principal.sub)
    if (!customer || customer.status !== CustomerStatus.ACTIVE) {
      throw new ProfileIncompleteException()
    }

    const wanted = this.sumBySlug(items)

    const models = await this.orders.findModelsBySlugs([...wanted.keys()])
    const bySlug = new Map(models.map((m) => [m.slug, m]))
    const unavailable = new Set<string>(
      [...wanted.keys()].filter((slug) => !bySlug.has(slug))
    )
    // o preço é sempre o do servidor; modelo fora do catálogo ou sem preço sai em `unavailable`
    // na ordem em que a cliente pediu: a consulta não tem ORDER BY e o texto do WhatsApp lista só os 5 primeiros
    const cartLines: CartLine[] = [...wanted.keys()].flatMap((slug) => {
      const m = bySlug.get(slug)
      return m
        ? [{ productModelId: m.modelId, quantity: wanted.get(slug) as number }]
        : []
    })
    // o reenvio do mesmo carrinho reaproveita (ou expira) o pedido aberto da
    // cliente na janela: a reserva dele não conta contra a nova cotação
    const quote = await this.pricing.quoteForCheckout(cartLines, new Date(), {
      customerId: customer.id,
      since: new Date(Date.now() - ORDER_IDEMPOTENCY_WINDOW_MS)
    })
    const slugOf = new Map(models.map((m) => [m.modelId, m.slug]))
    for (const id of quote.unavailable) {
      const slug = slugOf.get(id)
      if (slug) unavailable.add(slug)
    }
    if (unavailable.size > 0) {
      // na ordem em que a cliente pediu
      throw new ItemsUnavailableException(
        [...wanted.keys()].filter((slug) => unavailable.has(slug))
      )
    }
    const nameOf = new Map(models.map((m) => [m.modelId, m.name]))

    // Lido a cada pedido: mudar raio/faixa/WhatsApp vale já no pedido seguinte.
    const settings = await this.siteSettings.get()
    const hasCoords =
      typeof customer.lat === 'number' && typeof customer.lng === 'number'

    const routed = await this.orders.routeAndCreate({
      customerId: customer.id,
      lines: quote.lines.map((l) => ({
        productModelId: l.productModelId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        basePrice: l.basePrice,
        promotionId: l.promotionId,
        promotionTargetId: l.promotionTargetId
      })),
      customerCoords: hasCoords
        ? { lat: customer.lat as number, lng: customer.lng as number }
        : null,
      radiusKm: settings.radiusKm,
      tieBandKm: settings.tieBandKm,
      idempotencyWindowMs: ORDER_IDEMPOTENCY_WINDOW_MS
    })

    // Revendedora com telefone que não vira WhatsApp (ou pedido da administração):
    // o número é o da administração.
    const resellerNumber = routed.order.resellerId
      ? normalizeWhatsapp(routed.resellerPhone)
      : null
    const number = resellerNumber ?? settings.adminWhatsapp
    return {
      code: routed.order.code,
      waUrl: buildWaUrl(
        number,
        quote.lines.map((l) => ({
          name: nameOf.get(l.productModelId) as string,
          modelId: l.productModelId,
          quantity: l.quantity
        })),
        routed.order.code
      ),
      assignedTo: resellerNumber ? 'RESELLER' : 'ADMIN'
    }
  }

  /**
   * Soma slugs repetidos ANTES dos limites (20 itens distintos, 1..20 por item):
   * repetir o mesmo item não fura a quantidade máxima.
   */
  private sumBySlug(items: CreateOrderLineInput[]): Map<string, number> {
    const wanted = new Map<string, number>()
    for (const it of items) {
      if (
        !Number.isInteger(it.quantity) ||
        it.quantity < 1 ||
        it.quantity > MAX_ORDER_ITEM_QUANTITY
      ) {
        throw new BadRequestException('Quantidade inválida')
      }
      wanted.set(it.slug, (wanted.get(it.slug) ?? 0) + it.quantity)
    }
    if (wanted.size < 1 || wanted.size > MAX_ORDER_ITEMS) {
      throw new BadRequestException('Carrinho inválido')
    }
    for (const qty of wanted.values()) {
      if (qty > MAX_ORDER_ITEM_QUANTITY) {
        throw new BadRequestException('Quantidade inválida')
      }
    }
    return wanted
  }
}
