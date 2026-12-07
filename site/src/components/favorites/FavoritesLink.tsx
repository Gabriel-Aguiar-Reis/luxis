'use client'

import { HeartIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useFavorites } from './FavoritesProvider'

// Coração do cabeçalho, com a quantidade de peças salvas (some quando 0).
export function FavoritesLink({ className }: { className?: string }) {
  const t = useTranslations('Nav')
  const { count } = useFavorites()

  return (
    <Link
      href="/favoritos"
      aria-label={count > 0 ? t('favoritesCount', { count }) : t('favorites')}
      className={className}
    >
      <HeartIcon aria-hidden className="size-6" />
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
