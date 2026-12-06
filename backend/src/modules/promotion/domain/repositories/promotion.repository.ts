import type { UUID } from 'crypto'
import type { EntityManager } from 'typeorm'
import type { PromotionCandidate } from '@/modules/promotion/domain/promotion.types'

/** Situação do limite de um alvo, para decidir o preço na confirmação. */
export interface TargetUsage {
  targetId: UUID
  /** `null` = sem limite. */
  unitLimit: number | null
  unitsConsumed: number
  /** Unidades reservadas por pedidos NEW/CONTACTED (menos retiradas). */
  reserved: number
}

export interface PromotionRepository {
  /**
   * Limite e consumo dos alvos, inclusive de promoção vencida ou encerrada
   * (a confirmação honra o preço do pedido). `reserved` exclui as unidades do
   * pedido `excludeOrderId`, para o preview tratar a reserva do próprio pedido
   * como dele (não como de outro).
   */
  findTargetUsage(
    targetIds: UUID[],
    excludeOrderId?: string
  ): Promise<TargetUsage[]>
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
