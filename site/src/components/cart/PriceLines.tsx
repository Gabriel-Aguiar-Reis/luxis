import { useTranslations } from 'next-intl'
import type { PublicCatalogPromotionDto } from '@/api/model'
import { isPromotionLive, priceLines } from '@/lib/promotion'
import { formatPrice } from '../../app/_lib/price'

// Linhas de preço de uma peça com promoção vigente: quando a quantidade passa
// do que resta, separa em promocional + normal, como o servidor fará no pedido.
// Sem promoção vigente não renderiza nada (quem chama mostra o preço normal).
export function PriceLines({
  price,
  promotion,
  quantity
}: {
  price: string
  promotion: PublicCatalogPromotionDto | null | undefined
  quantity: number
}) {
  const t = useTranslations('Promotion')
  if (!isPromotionLive(promotion)) return null
  const { promo, regular } = priceLines(price, promotion, quantity)
  return (
    <ul className="flex flex-col text-sm">
      {promo && (
        <li className="font-medium text-primary">
          {t('promoLine', {
            quantity: promo.quantity,
            price: formatPrice(promo.unit)
          })}
        </li>
      )}
      {regular && (
        <li>
          {t('regularLine', {
            quantity: regular.quantity,
            price: formatPrice(regular.unit)
          })}
        </li>
      )}
    </ul>
  )
}
