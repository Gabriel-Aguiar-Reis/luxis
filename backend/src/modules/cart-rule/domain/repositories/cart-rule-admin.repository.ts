import type { UUID } from 'crypto'
import type { CartRuleStatus } from '@/modules/cart-rule/domain/cart-rule-status'
import type {
  CartRuleKind,
  CartRuleParams,
  CartRuleScope
} from '@/modules/cart-rule/domain/cart-rule.types'

/** Campos gravados de uma regra (sem consumo, que só o consumo real mexe). */
export interface CartRuleWrite {
  name: string
  kind: CartRuleKind
  /** Normalizado (maiúsculas) ou `null` = regra automática. */
  code: string | null
  startsAt: Date
  endsAt: Date
  scope: CartRuleScope
  excludePromoted: boolean
  stackable: boolean
  priority: number
  maxUses: number | null
  perCustomerUses: number | null
  firstPurchaseOnly: boolean
  /** "300.00" */
  minOrderTotal: string | null
  minItems: number | null
  params: CartRuleParams
  /** Regra exclusiva dessas clientes (vazio = vale para todas). */
  customerIds: UUID[]
}

export type CartRulePatch = Partial<CartRuleWrite> & {
  /**
   * Tipo contra o qual o caso de uso validou `params`. Sob o lock, se o tipo
   * gravado já for outro (edição concorrente), o patch é recusado (409).
   */
  validatedKind?: CartRuleKind
}

export interface CartRuleView extends CartRuleWrite {
  id: UUID
  endedAt: Date | null
  usesConsumed: number
  createdBy: UUID
  createdAt: Date
  /** Pedidos NEW/CONTACTED que carregam a regra (só para exibir). */
  reserved: number
}

export interface CartRulePageFilter {
  status?: CartRuleStatus
  kind?: CartRuleKind
  q?: string
  page: number
  limit: number
}

export interface CartRuleAdminRepository {
  /** Código duplicado (sem diferenciar maiúsculas) responde 409. */
  create(input: CartRuleWrite & { createdBy: UUID }): Promise<UUID>
  /**
   * Aplica só os campos presentes. As regras de edição são reconferidas sob o
   * `FOR UPDATE` da regra, com `now` (a regra pode ter começado, sido
   * encerrada ou consumida entre a leitura e a gravação): 404 se não existe;
   * 409 se está encerrada à mão e o patch mexe em mais que o nome, ou se já
   * começou e o patch mexe no que só vale antes ou baixa um limite; 409 se o
   * limite novo fica abaixo do consumido; 400 se o fim não fica depois do
   * início; 409 em código duplicado.
   */
  update(id: UUID, patch: CartRulePatch, now?: Date): Promise<void>
  /**
   * Grava `ended_at` num único UPDATE condicional (404 se não existe; 409 se
   * já está encerrada à mão ou pelo prazo).
   */
  end(id: UUID, now: Date): Promise<void>
  findById(id: UUID): Promise<CartRuleView | null>
  /** Mais recentes primeiro (início, depois criação). Sem N+1. */
  findPage(
    filter: CartRulePageFilter,
    now: Date
  ): Promise<{ items: CartRuleView[]; total: number }>
  findExistingCategoryIds(ids: UUID[]): Promise<UUID[]>
  findExistingCustomerIds(ids: UUID[]): Promise<UUID[]>
}

export const CART_RULE_ADMIN_REPOSITORY = 'CartRuleAdminRepository'
