'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useCart } from './CartProvider'

// Ícone do carrinho no cabeçalho, com a quantidade de peças (some quando 0).
export function CartLink({ className }: { className?: string }) {
  const t = useTranslations('Nav')
  const { count } = useCart()

  return (
    <Link
      href="/carrinho"
      aria-label={count > 0 ? t('cartCount', { count }) : t('cart')}
      className={className}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 7h12l-1 12H7L6 7z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      {count > 0 && (
        <span
          aria-hidden="true"
          className="ml-1 inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-semibold leading-6 text-white"
        >
          {count}
        </span>
      )}
    </Link>
  )
}
