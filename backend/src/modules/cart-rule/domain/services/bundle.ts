import type { UUID } from 'crypto'
import type { BundleParams } from '@/modules/cart-rule/domain/cart-rule.types'
import { allocateDiscount } from '@/modules/cart-rule/domain/services/allocate-discount'
import { toCents } from '@/modules/cart-rule/domain/services/money'
import type { RuleEvaluator } from '@/modules/cart-rule/domain/services/rule-evaluator'
import {
  expandUnits,
  perLineFromUnits,
  type Unit
} from '@/modules/cart-rule/domain/services/units'

/**
 * Combo. Conjuntos completos = mínimo, entre os itens, de
 * floor(qtd no carrinho / qtd exigida). Cada item consome as `conjuntos x qtd`
 * peças MAIS BARATAS do modelo (empate: menor índice). Desconto =
 * soma do preço dessas peças − conjuntos x `bundlePrice`; nunca negativo e
 * nunca acima do valor restante delas. É rateado entre as peças usadas na
 * proporção do valor restante (resto de centavos conforme `allocateDiscount`).
 */
export const evaluateBundle: RuleEvaluator = ({ rule, eligible }) => {
  const p = rule.params as BundleParams
  const bundlePrice = toCents(p.bundlePrice)
  for (const it of p.items)
    if (!Number.isSafeInteger(it.quantity) || it.quantity < 1)
      throw new RangeError(`quantidade do combo inválida: ${it.quantity}`)

  const units = expandUnits(eligible)
  const byModel = new Map<UUID, Unit[]>()
  eligible.forEach((l) => {
    if (!byModel.has(l.productModelId)) byModel.set(l.productModelId, [])
  })
  // expandUnits preserva a ordem das linhas; reagrupa por modelo
  const modelOfLine = new Map(eligible.map((l) => [l.index, l.productModelId]))
  for (const u of units) byModel.get(modelOfLine.get(u.index) as UUID)?.push(u)

  const have = (m: UUID) => byModel.get(m)?.length ?? 0
  const sets = Math.min(
    ...p.items.map((it) => Math.floor(have(it.productModelId) / it.quantity))
  )
  if (!Number.isFinite(sets) || sets < 1) {
    const missing = p.items.reduce(
      (s, it) => s + Math.max(0, it.quantity - have(it.productModelId)),
      0
    )
    return {
      result: null,
      hints:
        missing > 0
          ? [{ ruleId: rule.id, kind: 'MISSING_ITEMS', missingItems: missing }]
          : []
    }
  }

  const used: Unit[] = []
  for (const it of p.items)
    used.push(
      ...(byModel.get(it.productModelId) as Unit[])
        .slice()
        .sort((a, b) => a.unitCents - b.unitCents || a.index - b.index)
        .slice(0, sets * it.quantity)
    )
  const usedPrice = used.reduce((s, u) => s + u.unitCents, 0)
  const usedRemaining = used.reduce((s, u) => s + u.remainingCents, 0)
  const discount = Math.min(usedPrice - sets * bundlePrice, usedRemaining)
  if (discount <= 0) return { result: null, hints: [] }

  const shares = allocateDiscount(
    used.map((u) => u.remainingCents),
    discount
  )
  return {
    result: {
      ruleId: rule.id,
      discountCents: discount,
      perLine: perLineFromUnits(used, shares)
    },
    hints: []
  }
}
