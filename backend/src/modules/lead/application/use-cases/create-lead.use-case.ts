import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { PublicLeadDto } from '@/modules/lead/application/dtos/lead.dto'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'
import { CustomerStatus } from '@/modules/customer/domain/enums/customer-status.enum'
import { CustomerRepository } from '@/modules/customer/domain/repositories/customer.repository'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'
import {
  buildWaUrl,
  normalizeWhatsapp
} from '@/modules/lead/domain/services/lead-whatsapp'
import { SiteSettingsRepository } from '@/modules/site-settings/domain/repositories/site-settings.repository'
import { CustomerPrincipal } from '@/shared/infra/auth/customer/customer-principal'

/** Janela em que o mesmo pedido (cliente + peça) devolve o lead existente. */
export const LEAD_IDEMPOTENCY_WINDOW_MS = 10 * 60_000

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
export class CreateLeadUseCase {
  constructor(
    @Inject('CustomerRepository')
    private readonly customers: CustomerRepository,
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly catalog: CatalogQueryRepository,
    @Inject('SiteSettingsRepository')
    private readonly siteSettings: SiteSettingsRepository,
    @Inject(LEAD_REPOSITORY)
    private readonly leads: LeadRepository
  ) {}

  async execute(
    principal: CustomerPrincipal,
    slug: string
  ): Promise<PublicLeadDto> {
    const customer = await this.customers.findByCognitoSub(principal.sub)
    if (!customer || customer.status !== CustomerStatus.ACTIVE) {
      throw new ProfileIncompleteException()
    }

    // Mesma regra de visibilidade do catálogo (única fonte): 404 se não aparece lá.
    const item = await this.catalog.findBySlug(slug)
    if (!item) throw new NotFoundException('Product not found')
    const productModelId = await this.leads.findModelIdBySlug(slug)
    if (!productModelId) throw new NotFoundException('Product not found')

    // Lido a cada pedido: mudar raio/faixa/WhatsApp vale já no pedido seguinte.
    const settings = await this.siteSettings.get()
    const hasCoords =
      typeof customer.lat === 'number' && typeof customer.lng === 'number'

    const routed = await this.leads.routeAndCreate({
      customerId: customer.id,
      productModelId,
      customerCoords: hasCoords
        ? { lat: customer.lat as number, lng: customer.lng as number }
        : null,
      radiusKm: settings.radiusKm,
      tieBandKm: settings.tieBandKm,
      idempotencyWindowMs: LEAD_IDEMPOTENCY_WINDOW_MS
    })

    // Revendedora com telefone que não vira WhatsApp (ou lead da administração):
    // o número é o da administração.
    const resellerNumber = routed.lead.resellerId
      ? normalizeWhatsapp(routed.resellerPhone)
      : null
    const number = resellerNumber ?? settings.adminWhatsapp
    return {
      code: routed.lead.code,
      waUrl: buildWaUrl(number, item.name, routed.lead.code),
      assignedTo: resellerNumber ? 'RESELLER' : 'ADMIN'
    }
  }
}
