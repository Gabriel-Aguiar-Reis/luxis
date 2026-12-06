'use client'

import { useTranslations } from 'next-intl'
import { Button } from '../ui/Button'
import type { CartProduct } from './AddToCartDrawer'
import { useCartDrawers } from './CartDrawers'

// "Adicionar" do cartão do catálogo: abre a gaveta de quantidade. Fica fora do
// link do cartão (nunca um <button> dentro de <a>).
export function CardAddButton({ product }: { product: CartProduct }) {
  const t = useTranslations('Product.addToCart')
  const { openAdd } = useCartDrawers()
  return (
    <Button
      size="sm"
      className="w-full px-2"
      aria-label={t('cardLabel', { name: product.name })}
      onClick={() => openAdd(product)}
    >
      {t('cardCta')}
    </Button>
  )
}
