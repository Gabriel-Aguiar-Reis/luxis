import type { QualityOutcome } from '@/api/model'

/** Dias no fornecedor acima dos quais a pendência é "atrasada" (espelha o backend). */
export const SUPPLIER_OVERDUE_DAYS = 30

/** Todos os estados da peça, na ordem usada em filtros e abas. */
export const PRODUCT_STATUSES = [
  'IN_STOCK',
  'ASSIGNED',
  'SOLD',
  'QUARANTINE',
  'AT_SUPPLIER',
  'LOST'
] as const

/** Reservada, com o fornecedor ou perdida: fora de venda, romaneio e estoque. */
export const NON_SELLABLE_STATUSES = ['QUARANTINE', 'AT_SUPPLIER', 'LOST']

/** `true` se a peça pode aparecer num seletor de venda/romaneio (sem status = confia no servidor). */
export function isSellableStatus(status: string | null | undefined) {
  return !status || !NON_SELLABLE_STATUSES.includes(status)
}

export function isOverdue(days: number | null | undefined) {
  return days != null && days > SUPPLIER_OVERDUE_DAYS
}

/** Chave de mensagem e contagem para "N dias"; `notSent` quando a peça ainda não foi enviada. */
export function formatDaysAtSupplier(days: number | null | undefined) {
  return days == null
    ? { key: 'notSent' as const, count: 0 }
    : { key: 'days' as const, count: days }
}

/** Custo da peça nas telas de qualidade: compra + custo com o fornecedor. */
export function pieceTotalCost(unitCost: number, supplierCost: number) {
  return Math.round((unitCost + supplierCost) * 100) / 100
}

export type ResolveError = 'refundRequired' | 'refundTooHigh' | 'rebathInvalid'

export type ResolveDraft = {
  outcome: QualityOutcome
  rebathCost?: string
  refundAmount?: string
  /** Custo de compra da peça (teto do reembolso). */
  unitCost: number
}

export type ResolveResult =
  | {
      ok: true
      dto: {
        outcome: QualityOutcome
        rebathCost?: number
        refundAmount?: number
      }
    }
  | { ok: false; error: ResolveError }

/** Aceita "7,5" e "7.5"; vazio vira `undefined`, texto inválido vira `NaN`. */
export function parseMoney(raw: string | undefined) {
  const text = (raw ?? '').trim().replace(',', '.')
  if (!text) return undefined
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN
}

/** Valida o desfecho de uma peça antes de enviar (o servidor valida de novo). */
export function validateResolve(draft: ResolveDraft): ResolveResult {
  const { outcome, unitCost } = draft
  if (outcome === 'REFUNDED') {
    const refund = parseMoney(draft.refundAmount)
    if (refund === undefined || Number.isNaN(refund) || refund < 0) {
      return { ok: false, error: 'refundRequired' }
    }
    if (refund > unitCost) return { ok: false, error: 'refundTooHigh' }
    return { ok: true, dto: { outcome, refundAmount: refund } }
  }
  if (outcome === 'REBATHED') {
    const cost = parseMoney(draft.rebathCost)
    if (cost !== undefined && (Number.isNaN(cost) || cost < 0)) {
      return { ok: false, error: 'rebathInvalid' }
    }
    return {
      ok: true,
      dto: cost === undefined ? { outcome } : { outcome, rebathCost: cost }
    }
  }
  return { ok: true, dto: { outcome } }
}
