'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import type { PublicCatalogPromotionDto } from '@/api/model'
import { isPromotionLive } from '@/lib/promotion'
import { formatPrice } from '../../app/_lib/price'
import { PromoBadge } from './PromoBadge'
import { PromoTimer } from './PromoTimer'

// Bloco de preço da vitrine: com promoção vigente mostra selo, "de" (base
// riscado), "por", prazo e, havendo limite, "restam N". Sem promoção, esgotada
// (restam 0) ou vencida: só o preço normal. O `remaining` pode estar atrasado
// alguns minutos (cache): nunca é apresentado como contagem em tempo real.
export function PromoPrice({
  price,
  promotion,
  size = 'card'
}: {
  price: string
  promotion: PublicCatalogPromotionDto | null | undefined
  size?: 'card' | 'page'
}) {
  const t = useTranslations('Promotion')
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => setNow(Date.now()), [])
  const expire = useCallback(() => setNow(Date.now()), [])
  const big = size === 'page'

  if (!isPromotionLive(promotion, now)) {
    return (
      <p
        className={
          big
            ? 'text-3xl font-medium'
            : 'mt-auto text-lg font-medium text-primary'
        }
      >
        {formatPrice(price)}
      </p>
    )
  }
  const remaining = promotion.remaining
  return (
    <div
      className={big ? 'flex flex-col gap-1.5' : 'mt-auto flex flex-col gap-1'}
    >
      <PromoBadge />
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-sm text-muted">
          {t('was')} <s>{formatPrice(price)}</s>
        </span>
      </p>
      <p
        className={
          big
            ? 'text-3xl font-semibold text-primary'
            : 'text-lg font-semibold text-primary'
        }
      >
        <span className="mr-1 text-sm font-normal text-muted">{t('now')}</span>
        {formatPrice(promotion.price)}
      </p>
      <PromoTimer endsAt={promotion.endsAt} onExpire={expire} />
      {remaining !== null && (
        <p className="text-sm font-medium">
          {t('remaining', { count: remaining })}
        </p>
      )}
      {big && remaining !== null && (
        <p className="text-xs text-muted">{t('remainingNote')}</p>
      )}
    </div>
  )
}
