import { useTranslations } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { use } from 'react'
import { brand } from '@/config/brand'

export default function HomePage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = use(params)
  setRequestLocale(locale)
  const t = useTranslations('Home')

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-semibold">{brand.name}</h1>
      <p className="text-xl">{t('title')}</p>
      <p className="max-w-md text-neutral-600">{t('description')}</p>
      <a
        href={brand.instagramUrl}
        className="underline"
        target="_blank"
        rel="noopener noreferrer"
      >
        @{brand.instagramHandle}
      </a>
    </main>
  )
}
