import { createHash } from 'crypto'

/**
 * Chave do carrinho para a idempotência: md5 hex de "id:qtd" (ou "id:qtd:promoção"
 * quando a linha tem promoção) ordenado e juntado por "|". Um item de quantidade 1
 * sem promoção dá md5("id:1"), o mesmo valor que a migração grava nos pedidos
 * antigos; trocar a promoção troca a chave.
 */
export function orderItemsKey(
  lines: {
    productModelId: string
    quantity: number
    promotionId?: string | null
  }[]
): string {
  const text = lines
    .map((l) =>
      l.promotionId
        ? `${l.productModelId}:${l.quantity}:${l.promotionId}`
        : `${l.productModelId}:${l.quantity}`
    )
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .join('|')
  return createHash('md5').update(text).digest('hex')
}
