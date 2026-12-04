import { useTranslations } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { use } from 'react'
import { Container, Section } from '@/components/ui/Container'
import { Button } from '@/components/ui/Button'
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
    <Section>
      <Container className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-4xl font-semibold text-primary">{brand.name}</h1>
        <p className="text-xl">{t('title')}</p>
        <p className="max-w-md text-muted">{t('description')}</p>
        <Button href={brand.instagramUrl} variant="secondary">
          {brand.handle}
        </Button>
      </Container>
    </Section>
  )
}
