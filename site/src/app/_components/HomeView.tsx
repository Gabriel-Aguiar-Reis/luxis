import { useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Container, Section } from '@/components/ui/Container'
import { Skeleton } from '@/components/ui/Skeleton'
import type { PublicCatalogItemDto } from '@/api/model'
import { placeholderImages, placeholders } from '@/content/placeholders'

type HomeViewProps = {
  // Destaques do catalogo; vazio quando nao ha ou o backend esta fora do ar.
  items: PublicCatalogItemDto[]
  whatsappUrl: string | null
  instagramUrl: string
  // Cadastro de revendedora (URL do painel ou a pagina informativa).
  signupUrl: string
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

export function formatPrice(price: string): string {
  const value = Number(price)
  return Number.isFinite(value) ? brl.format(value) : price
}

function FeaturedCard({ item }: { item: PublicCatalogItemDto }) {
  const image = item.images[0]
  return (
    <li>
      <Card className="h-full">
        <Link
          href={`/catalogo/${item.slug}`}
          className="block h-full rounded-lg"
        >
          {image ? (
            <Image
              src={image.url}
              alt={image.alt || item.name}
              width={600}
              height={600}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 50vw"
              className="aspect-square w-full object-cover"
            />
          ) : (
            <Skeleton className="aspect-square w-full rounded-none" />
          )}
          <CardBody>
            <p className="text-sm text-muted">{item.category.name}</p>
            <h3 className="text-lg font-semibold">{item.name}</h3>
            <p className="font-medium text-primary">
              {formatPrice(item.price)}
            </p>
          </CardBody>
        </Link>
      </Card>
    </li>
  )
}

// Estado vazio: esqueleto (decorativo) e uma frase que leva ao Instagram.
function FeaturedEmpty({ instagramUrl }: { instagramUrl: string }) {
  const t = useTranslations('Home')
  return (
    <div>
      <div
        aria-hidden="true"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        data-testid="featured-skeleton"
      >
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="aspect-square w-full" />
        ))}
      </div>
      <p className="mt-6 text-center text-muted">{t('featuredEmpty')}</p>
      <div className="mt-4 flex justify-center">
        <Button href={instagramUrl} variant="secondary">
          {t('instagramCta')}
        </Button>
      </div>
    </div>
  )
}

export function HomeView({
  items,
  whatsappUrl,
  instagramUrl,
  signupUrl
}: HomeViewProps) {
  const t = useTranslations('Home')
  const copy = placeholders.home

  return (
    <>
      <Section className="pt-8 sm:pt-12">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl font-semibold text-primary sm:text-5xl">
              {copy.heroTitle}
            </h1>
            <p className="max-w-prose text-lg">{copy.heroText}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button href="/catalogo" size="lg">
                {t('seeCatalog')}
              </Button>
              {whatsappUrl && (
                <Button href={whatsappUrl} variant="secondary" size="lg">
                  {t('talkOnWhatsapp')}
                </Button>
              )}
            </div>
          </div>
          <Image
            src={placeholderImages.hero}
            alt={placeholders.images.hero}
            width={1200}
            height={1200}
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="aspect-square w-full rounded-lg object-cover shadow-card"
          />
        </Container>
      </Section>

      <Section tone="soft" aria-labelledby="destaques">
        <Container>
          <h2 id="destaques" className="mb-6 text-3xl font-semibold">
            {t('featuredTitle')}
          </h2>
          {items.length > 0 ? (
            <>
              <ul
                aria-label={t('featuredListLabel')}
                className="grid grid-cols-2 gap-4 lg:grid-cols-4"
              >
                {items.map((item) => (
                  <FeaturedCard key={item.slug} item={item} />
                ))}
              </ul>
              <div className="mt-8 flex justify-center">
                <Button href="/catalogo" variant="secondary">
                  {t('featuredAll')}
                </Button>
              </div>
            </>
          ) : (
            <FeaturedEmpty instagramUrl={instagramUrl} />
          )}
        </Container>
      </Section>

      <Section aria-labelledby="sobre">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <Image
            src={placeholderImages.about}
            alt={placeholders.images.about}
            width={1200}
            height={1200}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="aspect-[4/3] w-full rounded-lg object-cover shadow-card"
          />
          <div className="flex flex-col items-start gap-4">
            <h2 id="sobre" className="text-3xl font-semibold">
              {t('aboutTitle')}
            </h2>
            <p className="max-w-prose">{copy.aboutSummary}</p>
            <Button href="/sobre" variant="ghost">
              {t('aboutMore')}
            </Button>
          </div>
        </Container>
      </Section>

      <Section tone="soft" aria-labelledby="depoimentos">
        <Container>
          <h2 id="depoimentos" className="text-3xl font-semibold">
            {t('testimonialsTitle')}
          </h2>
          <p className="mt-1 text-sm text-muted">{t('testimonialsDraft')}</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {copy.testimonials.map((item, index) => (
              <li key={`${item.author}-${index}`}>
                <Card className="h-full">
                  <CardBody>
                    <figure className="flex flex-col gap-3">
                      <blockquote>{item.quote}</blockquote>
                      <figcaption className="text-sm font-medium text-primary">
                        {item.author}
                      </figcaption>
                    </figure>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section aria-labelledby="revendedora">
        <Container>
          <div className="flex flex-col items-start gap-4 rounded-lg bg-primary p-6 text-white sm:p-10">
            <h2 id="revendedora" className="text-3xl font-semibold">
              {t('resellerTitle')}
            </h2>
            <p className="max-w-prose">{copy.resellerPitch}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button href={signupUrl} variant="secondary" size="lg">
                {t('resellerCta')}
              </Button>
              <Link
                href="/seja-revendedora"
                className="inline-flex min-h-14 items-center justify-center rounded-md px-4 text-lg font-medium text-white underline underline-offset-4 hover:bg-white/15"
              >
                {t('resellerLearn')}
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="soft" aria-labelledby="redes">
        <Container className="flex flex-col items-center gap-4 text-center">
          <h2 id="redes" className="text-3xl font-semibold">
            {t('socialTitle')}
          </h2>
          <p className="max-w-prose text-muted">{t('socialText')}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button href={instagramUrl} size="lg">
              {t('instagramCta')}
            </Button>
            {whatsappUrl && (
              <Button href={whatsappUrl} variant="secondary" size="lg">
                {t('talkOnWhatsapp')}
              </Button>
            )}
          </div>
        </Container>
      </Section>
    </>
  )
}
