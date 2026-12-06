import type { UUID } from 'crypto'
import type { EntityManager } from 'typeorm'
import type { PromotionCandidate } from '@/modules/promotion/domain/promotion.types'

export interface PromotionRepository {
  /**
   * Alvos de promoções vigentes em `now` (`starts_at <= now < ends_at`, não
   * encerradas) que valem para algum dos modelos/categorias, com `reserved`
   * (unidades de pedidos NEW/CONTACTED menos retiradas) já somado por alvo.
   */
  findCandidates(
    modelIds: UUID[],
    categoryIds: UUID[],
    now: Date
  ): Promise<PromotionCandidate[]>
  /** Consome `units` do limite do alvo; `false` se não couber. */
  consume(
    manager: EntityManager | undefined,
    targetId: UUID,
    units: number
  ): Promise<boolean>
  release(
    manager: EntityManager | undefined,
    targetId: UUID,
    units: number
  ): Promise<void>
}

export const PROMOTION_REPOSITORY = 'PromotionRepository'
