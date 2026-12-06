import Image from 'next/image'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { PublicCatalogItemDto } from '@/api/model'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatPrice } from '../../app/_lib/price'
import { CardAddButton } from '../cart/CardAddButton'

// Cartão da listagem: foto, nome e preço levam à peça (link); embaixo, os
// botões "Detalhes" e "Adicionar" (este abre a gaveta de quantidade). O botão
// fica fora do link: nunca um <button> dentro de <a>.
export function ProductCard({
  item,
  priority = false
}: {
  item: PublicCatalogItemDto
  priority?: boolean
}) {
  const t = useTranslations('Product.addToCart')
  const image = item.images[0]
  const href = `/catalogo/${encodeURIComponent(item.slug)}`
  return (
    <li>
      <Card className="flex h-full flex-col">
        <Link href={href} className="flex flex-1 flex-col rounded-t-lg">
          {image ? (
            <Image
              src={image.url}
              alt={image.alt || item.name}
              width={600}
              height={600}
              priority={priority}
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="aspect-square w-full object-cover"
            />
          ) : (
            <Skeleton className="aspect-square w-full rounded-none" />
          )}
          <CardBody className="flex-1 gap-2 p-3 pb-2 sm:p-5 sm:pb-3">
            <p className="line-clamp-2 font-semibold leading-snug">
              {item.name}
            </p>
            <p className="mt-auto text-lg font-medium text-primary">
              {formatPrice(item.price)}
            </p>
          </CardBody>
        </Link>
        {/* Celular: só "Adicionar" (a foto e o nome já levam à peça). A partir de sm: os dois lado a lado. */}
        <div className="grid gap-2 p-3 pt-0 sm:grid-cols-2 sm:p-5 sm:pt-0">
          <span className="hidden sm:block">
            <Button
              href={href}
              variant="secondary"
              size="sm"
              className="w-full px-2"
              aria-label={t('detailsLabel', { name: item.name })}
            >
              {t('details')}
            </Button>
          </span>
          <CardAddButton product={item} />
        </div>
      </Card>
    </li>
  )
}
