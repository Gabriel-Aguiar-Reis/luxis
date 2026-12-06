import type { UUID } from 'crypto'

/**
 * Regra de carrinho aplicada ao pedido (gravada no momento do pedido). `code`
 * é nulo nas regras automáticas; nome e código ficam gravados mesmo que a
 * regra seja apagada depois.
 */
export class OrderAppliedRule {
  constructor(
    public readonly code: string | null,
    public readonly name: string,
    /** Desconto total da regra no pedido, com 2 casas. */
    public readonly discount: string,
    /** Nulo quando a regra foi apagada depois (FK SET NULL): não dá para recalcular. */
    public readonly ruleId: UUID | null = null
  ) {}
}
