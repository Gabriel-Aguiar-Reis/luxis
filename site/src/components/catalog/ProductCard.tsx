import Image from 'next/image'
import Link from 'next/link'
import type { PublicCatalogItemDto } from '@/api/model'
import { Card, CardBody } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatPrice } from '../../app/_lib/price'
import { buttonClasses } from '@/components/ui/Button'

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
          <CardBody className="gap-3 p-3 sm:p-5">
            <p className="line-clamp-2 font-semibold leading-snug">
              {item.name}
            </p>
            {/* Celular: preco com um "Detalhes" discreto ao lado. A partir de sm: botao e preco na mesma linha. */}
            <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-2">
              {/* So indica que o cartao e clicavel: o link e o cartao todo (nao aninhar <button> em <a>).
                  O wrapper esconde no celular: `hidden` na mesma classe do botao perde para o `inline-flex`. */}
              <span aria-hidden="true" className="hidden sm:block">
                <span className={buttonClasses('secondary', 'sm')}>
                  Detalhes
                </span>
              </span>
              <p className="whitespace-nowrap text-lg font-medium text-primary sm:order-2 sm:ml-auto">
                {formatPrice(item.price)}
              </p>
              <span
                aria-hidden="true"
                className="border-b border-muted/40 text-[11px] leading-tight text-muted sm:hidden"
              >
                Detalhes
              </span>
            </div>
          </CardBody>
        </Link>
      </Card>
    </li>
  )
}
