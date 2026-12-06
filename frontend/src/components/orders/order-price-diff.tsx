'use client'

import { ArrowRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { OrderConfirmationLineDto } from '@/api/model'
import { useFormatters } from '@/lib/use-formatters'

/**
 * Diferença de preço de uma linha: preço do pedido x preço atual do modelo.
 * Some quando o preço não mudou.
 */
export function OrderPriceDiff({ line }: { line: OrderConfirmationLineDto }) {
  const t = useTranslations('ConfirmOrder.priceDiff')
  const f = useFormatters()
  if (!line.changed && !line.limitExhausted) return null
  return (
    <div className="flex flex-col gap-1">
      {line.changed && (
        <p
          data-testid="price-diff"
          title={t('title')}
          className="text-warning-foreground flex border border-amber-500/40 bg-amber-500/10 flex-wrap items-center gap-x-1.5 rounded-md px-2 py-1 text-xs"
        >
          <span className="line-through">
            {t('order', { price: f.currency(line.orderUnitPrice) })}
          </span>
          <ArrowRight className="size-3" aria-hidden />
          <span className="font-medium">
            {t('current', { price: f.currency(line.currentUnitPrice) })}
          </span>
        </p>
      )}
      {line.limitExhausted && (
        <p
          data-testid="limit-exhausted"
          className="text-warning-foreground border border-amber-500/40 bg-amber-500/10 rounded-md px-2 py-1 text-xs"
        >
          {t('limitExhausted')}
        </p>
      )}
    </div>
  )
}
