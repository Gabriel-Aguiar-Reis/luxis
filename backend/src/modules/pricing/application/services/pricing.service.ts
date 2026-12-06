import type { UUID } from 'crypto'
import { Inject, Injectable } from '@nestjs/common'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'
import type {
  CartLine,
  CheckoutQuote,
  QuotedLine
} from '@/modules/pricing/domain/pricing.types'

/**
 * Único ponto que calcula preço. Hoje o preço é o suggestedPrice do modelo;
 * promoções entram aqui sem mudar quem chama.
 */
@Injectable()
export class PricingService {
  constructor(
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly catalog: CatalogQueryRepository
  ) {}

  /** Cotação para fechar o pedido: só entra modelo visível e com preço > 0. */
  async quoteForCheckout(lines: CartLine[]): Promise<CheckoutQuote> {
    if (lines.length === 0) return { lines: [], unavailable: [] }
    const visible = await this.catalog.findVisibleByModelIds([
      ...new Set(lines.map((l) => l.productModelId))
    ])
    const prices = new Map(visible.map((v) => [v.modelId, v.suggestedPrice]))
    const quoted: QuotedLine[] = []
    const unavailable: UUID[] = []
    for (const line of lines) {
      const raw = prices.get(line.productModelId)
      const price = raw === undefined ? Number.NaN : Number(raw)
      if (!(price > 0)) {
        if (!unavailable.includes(line.productModelId))
          unavailable.push(line.productModelId)
        continue
      }
      quoted.push({ ...line, unitPrice: price.toFixed(2) })
    }
    return { lines: quoted, unavailable }
  }

  /** Preço atual por modelo, mesmo arquivado/não visível; ids inexistentes ficam de fora. */
  async currentPrices(modelIds: UUID[]): Promise<Map<UUID, string>> {
    const rows = await this.catalog.findPricesByModelIds([...new Set(modelIds)])
    return new Map(
      rows.map((r) => [r.modelId, Number(r.suggestedPrice).toFixed(2)])
    )
  }
}
