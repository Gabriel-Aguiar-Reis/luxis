import { createHash } from 'crypto'

/**
 * Chave do carrinho para a idempotência: md5 hex de "id:qtd" ordenado por id e
 * juntado por "|". Um item de quantidade 1 dá md5("id:1"), o mesmo valor que a
 * migração grava nos pedidos antigos.
 */
export function orderItemsKey(
  lines: { productModelId: string; quantity: number }[]
): string {
  const text = [...lines]
    .sort((a, b) =>
      a.productModelId < b.productModelId
        ? -1
        : a.productModelId > b.productModelId
          ? 1
          : 0
    )
    .map((l) => `${l.productModelId}:${l.quantity}`)
    .join('|')
  return createHash('md5').update(text).digest('hex')
}
