import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { PublicOrderDto } from '@/modules/order/application/dtos/order.dto'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'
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

/** Janela em que o mesmo pedido (cliente + peça) devolve o pedido existente. */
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

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject('CustomerRepository')
    private readonly customers: CustomerRepository,
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly catalog: CatalogQueryRepository,
    @Inject('SiteSettingsRepository')
    private readonly siteSettings: SiteSettingsRepository,
    @Inject(ORDER_REPOSITORY)
    private readonly orders: OrderRepository
  ) {}

  async execute(
    principal: CustomerPrincipal,
    slug: string
  ): Promise<PublicOrderDto> {
    const customer = await this.customers.findByCognitoSub(principal.sub)
    if (!customer || customer.status !== CustomerStatus.ACTIVE) {
      throw new ProfileIncompleteException()
    }

    // Mesma regra de visibilidade do catálogo (única fonte): 404 se não aparece lá.
    const item = await this.catalog.findBySlug(slug)
    if (!item) throw new NotFoundException('Product not found')
    const productModelId = await this.orders.findModelIdBySlug(slug)
    if (!productModelId) throw new NotFoundException('Product not found')

    // Lido a cada pedido: mudar raio/faixa/WhatsApp vale já no pedido seguinte.
    const settings = await this.siteSettings.get()
    const hasCoords =
      typeof customer.lat === 'number' && typeof customer.lng === 'number'

    const routed = await this.orders.routeAndCreate({
      customerId: customer.id,
      productModelId,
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
      waUrl: buildWaUrl(number, item.name, routed.order.code),
      assignedTo: resellerNumber ? 'RESELLER' : 'ADMIN'
    }
  }
}
