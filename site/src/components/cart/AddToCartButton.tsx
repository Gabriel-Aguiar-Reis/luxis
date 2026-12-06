'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { addItem } from '@/lib/cart'
import { FormMessage } from '../account/fields'
import { Button } from '../ui/Button'
import { useCart } from './CartProvider'

// "Adicionar ao carrinho" na página da peça (estática/ISR: o estado do
// carrinho só existe no navegador).
export function AddToCartButton({ slug }: { slug: string }) {
  const t = useTranslations('Product.addToCart')
  const { items, add } = useCart()
  const [full, setFull] = useState(false)
  const inCart = items.some((item) => item.slug === slug)

  if (inCart) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p role="status" className="font-medium text-primary">
          {t('added')}
        </p>
        <Button href="/carrinho" variant="secondary" size="lg">
          {t('viewCart')}
        </Button>
      </div>
    )
  }

  const click = () => {
    // 21º item distinto: addItem devolve o carrinho igual.
    if (addItem(items, slug) === items) return setFull(true)
    setFull(false)
    add(slug)
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="lg" onClick={click}>
        {t('cta')}
      </Button>
      {full && <FormMessage tone="error">{t('full')}</FormMessage>}
    </div>
  )
}
