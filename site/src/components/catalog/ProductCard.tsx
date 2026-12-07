import Image from 'next/image'
import Link from 'next/link'
import type { PublicCatalogItemDto } from '@/api/model'
import { Skeleton } from '@/components/ui/Skeleton'
import { CardAddButton } from '../cart/CardAddButton'
import { PromoPrice } from './PromoPrice'

// Cartão da listagem: foto, nome e preço levam à peça (link); o botão de
// adicionar (abre a gaveta de quantidade) fica no canto inferior, fora do
// link: nunca um <button> dentro de <a>. Prazo e "restam" só na página da peça.
export function ProductCard({
  item,
  priority = false
}: {
  item: PublicCatalogItemDto
  priority?: boolean
}) {
  const [image, hoverImage] = item.images
  const href = `/catalogo/${encodeURIComponent(item.slug)}`
  const sizes = '(min-width: 1024px) 25vw, 50vw'

  return (
    <li className="group relative transition-transform duration-200 hover:scale-102">
      <Link href={href} className="flex flex-1 flex-col">
        {image ? (
          <div className="relative aspect-square w-full overflow-hidden">
            <Image
              src={image.url}
              alt={image.alt || item.name}
              fill
              priority={priority}
              sizes={sizes}
              className={`object-cover transition-opacity duration-300 ${
                hoverImage ? 'group-hover:opacity-0' : ''
              }`}
            />
            {hoverImage && (
              <Image
                src={hoverImage.url}
                alt=""
                aria-hidden
                fill
                sizes={sizes}
                className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />
            )}
          </div>
        ) : (
          <Skeleton className="aspect-square w-full rounded-none" />
        )}
        <div className="p-3 pb-2">
          <div>
            <p className="line-clamp-2 font-light leading-snug group-hover:text-primary-hover group-hover:underline">
              {item.name}
            </p>
            {/* Só a linha do preço reserva espaço para o botão; o nome usa a largura toda. */}
            <div className="pr-11">
              <PromoPrice price={item.price} promotion={item.promotion} />
            </div>
          </div>
        </div>
      </Link>
      <CardAddButton product={item} className="absolute bottom-0 right-0" />
    </li>
  )
}
