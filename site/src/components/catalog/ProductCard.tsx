import Image from 'next/image'
import Link from 'next/link'
import type { PublicCatalogItemDto } from '@/api/model'
import { Card, CardBody } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatPrice } from '../../app/_lib/price'

// Cartao da listagem: foto quadrada, categoria, nome e preco; o cartao todo e um link.
export function ProductCard({
  item,
  priority = false
}: {
  item: PublicCatalogItemDto
  priority?: boolean
}) {
  const image = item.images[0]
  return (
    <li>
      <Card className="h-full">
        <Link
          href={`/catalogo/${encodeURIComponent(item.slug)}`}
          className="block h-full rounded-lg"
        >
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
          <CardBody>
            <p className="text-sm text-muted">{item.category.name}</p>
            <h2 className="text-lg font-semibold">{item.name}</h2>
            <p className="font-medium text-primary">
              {formatPrice(item.price)}
            </p>
          </CardBody>
        </Link>
      </Card>
    </li>
  )
}
