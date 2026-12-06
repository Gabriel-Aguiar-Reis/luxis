import type { UUID } from 'crypto'
import { Inject, Injectable } from '@nestjs/common'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'
import { resolvePrice } from '@/modules/promotion/domain/services/resolve-price'
import type {
  PriceResolution,
  PromotionCandidate
} from '@/modules/promotion/domain/promotion.types'
import {
  PROMOTION_REPOSITORY,
  type PromotionRepository,
  type ReservationExclusion
} from '@/modules/promotion/domain/repositories/promotion.repository'
import type {
  CartLine,
  CheckoutQuote,
  QuotedLine
} from '@/modules/pricing/domain/pricing.types'

/**
 * Único ponto que calcula preço: preço do modelo + promoção vigente
 * (`resolvePrice`), sempre no servidor.
 */
@Injectable()
export class PricingService {
  constructor(
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly catalog: CatalogQueryRepository,
    @Inject(PROMOTION_REPOSITORY)
    private readonly promotions: PromotionRepository
  ) {}

  /**
   * Cotação para fechar o pedido: só entra modelo visível e com preço > 0.
   * A promoção cobre no máximo o que resta do limite; o excedente sai como
   * outra linha do mesmo modelo, a preço base (linha promocional primeiro).
   * `exclude`: reservas de pedidos abertos da própria cliente na janela de
   * idempotência não contam (reenvio do carrinho não compete com ele mesmo).
   */
  async quoteForCheckout(
    lines: CartLine[],
    now: Date = new Date(),
    exclude?: ReservationExclusion
  ): Promise<CheckoutQuote> {
    if (lines.length === 0) return { lines: [], unavailable: [] }
    const visible = await this.catalog.findVisibleByModelIds([
      ...new Set(lines.map((l) => l.productModelId))
    ])
    const rows = new Map(visible.map((v) => [v.modelId, v]))
    const priced = visible.filter((v) => Number(v.suggestedPrice) > 0)
    const candidates = await this.candidatesFor(
      priced.map((v) => ({
        modelId: v.modelId,
        categoryId: v.categoryId
      })),
      now,
      exclude
    )
    const quoted: QuotedLine[] = []
    const unavailable: UUID[] = []
    // unidades promocionais já usadas por alvo nesta cotação
    const used = new Map<UUID, number>()
    for (const line of lines) {
      const row = rows.get(line.productModelId)
      const price = row === undefined ? Number.NaN : Number(row.suggestedPrice)
      if (row === undefined || !(price > 0)) {
        if (!unavailable.includes(line.productModelId))
          unavailable.push(line.productModelId)
        continue
      }
      const basePrice = price.toFixed(2)
      const res = resolvePrice({
        modelId: row.modelId,
        categoryId: row.categoryId,
        basePrice,
        candidates,
        now
      })
      const normal = {
        ...line,
        unitPrice: basePrice,
        basePrice,
        promotionId: null,
        promotionTargetId: null
      }
      if (res.promotionId === null || res.targetId === null) {
        quoted.push(normal)
        continue
      }
      const already = used.get(res.targetId) ?? 0
      const room =
        res.remaining === null
          ? line.quantity
          : Math.max(0, res.remaining - already)
      const promoQty = Math.min(line.quantity, room)
      if (promoQty > 0) {
        used.set(res.targetId, already + promoQty)
        quoted.push({
          ...line,
          quantity: promoQty,
          unitPrice: res.unitPrice,
          basePrice,
          promotionId: res.promotionId,
          promotionTargetId: res.targetId
        })
      }
      if (line.quantity > promoQty)
        quoted.push({ ...normal, quantity: line.quantity - promoQty })
    }
    return { lines: quoted, unavailable }
  }

  /** Vitrine: preço resolvido por modelo, com uma única leitura de promoções. */
  async resolveForCatalog(
    models: { modelId: UUID; categoryId: UUID; basePrice: string }[],
    now: Date = new Date()
  ): Promise<Map<UUID, PriceResolution>> {
    const out = new Map<UUID, PriceResolution>()
    if (models.length === 0) return out
    const candidates = await this.candidatesFor(models, now)
    for (const m of models) {
      out.set(
        m.modelId,
        resolvePrice({
          modelId: m.modelId,
          categoryId: m.categoryId,
          basePrice: m.basePrice,
          candidates,
          now
        })
      )
    }
    return out
  }

  private candidatesFor(
    models: { modelId: UUID; categoryId: UUID }[],
    now: Date,
    exclude?: ReservationExclusion
  ): Promise<PromotionCandidate[]> {
    if (models.length === 0) return Promise.resolve([])
    return this.promotions.findCandidates(
      [...new Set(models.map((m) => m.modelId))],
      [...new Set(models.map((m) => m.categoryId))],
      now,
      exclude
    )
  }

  /** Preço atual por modelo, mesmo arquivado/não visível; ids inexistentes ficam de fora. */
  async currentPrices(modelIds: UUID[]): Promise<Map<UUID, string>> {
    const rows = await this.catalog.findPricesByModelIds([...new Set(modelIds)])
    return new Map(
      rows.map((r) => [r.modelId, Number(r.suggestedPrice).toFixed(2)])
    )
  }
}
