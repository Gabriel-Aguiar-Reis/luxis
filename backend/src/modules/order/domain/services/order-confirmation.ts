/** Centavos inteiros: preço e quantidade pequenos, sem erro de ponto flutuante. */
const toCents = (price: string): number => Math.round(Number(price) * 100)
const fromCents = (cents: number): string => (cents / 100).toFixed(2)

export interface ConfirmationLine {
  itemId: string
  name: string
  quantity: number
  orderUnitPrice: string
  currentUnitPrice: string
  changed: boolean
}

export interface ConfirmationItem {
  id: string
  /** Chave de `current` (preço atual por modelo); sem ela vale o próprio `id`. */
  productModelId?: string
  name: string
  quantity: number
  unitPrice: string
}

/**
 * Compara o preço gravado no pedido com o preço atual do modelo, por item.
 * `current` vem por modelo (o chamador monta); modelo sem preço atual mantém o
 * do pedido. Pedido migrado (anterior aos itens) nunca marca mudança: sempre
 * se vende pelo preço atual, sem aviso de diferença.
 */
export function diffConfirmation(
  items: ConfirmationItem[],
  current: Map<string, string>,
  migrated: boolean
): ConfirmationLine[] {
  return items.map((item) => {
    const now = current.get(item.productModelId ?? item.id) ?? item.unitPrice
    return {
      itemId: item.id,
      name: item.name,
      quantity: item.quantity,
      orderUnitPrice: item.unitPrice,
      currentUnitPrice: now,
      changed: !migrated && toCents(now) !== toCents(item.unitPrice)
    }
  })
}

/** Totais (quantidade × preço) com o preço do pedido e com o atual. */
export function summarizeConfirmation(lines: ConfirmationLine[]): {
  orderTotal: string
  currentTotal: string
  changed: boolean
} {
  let order = 0
  let now = 0
  for (const l of lines) {
    order += toCents(l.orderUnitPrice) * l.quantity
    now += toCents(l.currentUnitPrice) * l.quantity
  }
  return {
    orderTotal: fromCents(order),
    currentTotal: fromCents(now),
    changed: lines.some((l) => l.changed)
  }
}
