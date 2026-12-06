'use client'

import { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  ImageOff,
  Pencil,
  Star
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { cloudinaryThumb } from '@/lib/cloudinary'
import {
  formatSitePrice,
  neighborInGroup,
  type PreviewItem
} from '@/lib/catalog-preview'
import { cn } from '@/lib/utils'
import { DEVICE_COLUMNS, type Device } from './site-chrome'

/** Ações de curadoria compartilhadas pelas abas do preview. */
export type PreviewActions = {
  /** Mostra os controles de edição sob cada peça. */
  showControls: boolean
  /** Move `id` para antes/depois de `targetId` (mesmo grupo). */
  onMove: (id: string, targetId: string, placement: 'before' | 'after') => void
  onToggleFeatured: (item: PreviewItem) => void
  onEdit: (item: PreviewItem) => void
  /** Abre a peça na aba "Peça". */
  onOpen: (item: PreviewItem) => void
}

/** Foto da peça como o site mostra: quadrada, ou o espaço vazio sem foto. */
export function PieceImage({
  item,
  className,
  width = 600
}: {
  item: PreviewItem
  className?: string
  width?: number
}) {
  const t = useTranslations('CatalogPage')
  const image = item.images[0]
  return image ? (
    <img
      src={cloudinaryThumb(image.url, width)}
      alt={image.alt || item.name}
      loading="lazy"
      decoding="async"
      className={cn('aspect-square w-full object-cover', className)}
    />
  ) : (
    <span
      role="img"
      aria-label={t('noPhoto')}
      className={cn(
        'bg-site-secondary/50 text-site-muted flex aspect-square w-full items-center justify-center',
        className
      )}
    >
      <ImageOff className="size-6" aria-hidden="true" />
    </span>
  )
}

type PieceGridProps = {
  items: PreviewItem[]
  device: Device
  actions: PreviewActions
  /** Lista inteira na ordem do site, para achar o vizinho (ex.: além da página). */
  orderList?: PreviewItem[]
  label: string
  /** Peças que o site não mostraria neste momento (esmaecidas). */
  dimmed?: boolean
}

/**
 * Grade de cartões idêntica à do site (foto, nome, botão Detalhes e preço) com os
 * controles de curadoria por baixo: antes/depois, destaque e editar. Também
 * aceita arrastar e soltar (API nativa do HTML5); os botões servem ao teclado.
 */
export function PieceGrid({
  items,
  device,
  actions,
  orderList,
  label,
  dimmed
}: PieceGridProps) {
  const t = useTranslations('CatalogPage.card')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const order = orderList ?? items

  const dragged = dragging ? order.find((i) => i.id === dragging) : undefined
  const sameGroup = (target: PreviewItem) =>
    !!dragged &&
    dragged.id !== target.id &&
    dragged.featured === target.featured

  const drop = (target: PreviewItem) => {
    if (dragged && sameGroup(target)) {
      const from = order.findIndex((i) => i.id === dragged.id)
      const to = order.findIndex((i) => i.id === target.id)
      actions.onMove(dragged.id, target.id, from < to ? 'after' : 'before')
    }
    setDragging(null)
    setOver(null)
  }

  return (
    <ul
      aria-label={label}
      data-columns={DEVICE_COLUMNS[device]}
      className={cn(
        'grid gap-4',
        device === 'mobile' ? 'grid-cols-2' : 'grid-cols-4'
      )}
    >
      {items.map((item) => {
        const previous = neighborInGroup(order, item.id, 'previous')
        const next = neighborInGroup(order, item.id, 'next')
        return (
          <li
            key={item.id}
            draggable={actions.showControls}
            onDragStart={(event) => {
              setDragging(item.id)
              event.dataTransfer?.setData('text/plain', item.id)
            }}
            onDragOver={(event) => {
              if (sameGroup(item)) {
                event.preventDefault()
                setOver(item.id)
              }
            }}
            onDragLeave={() => setOver((c) => (c === item.id ? null : c))}
            onDrop={(event) => {
              event.preventDefault()
              drop(item)
            }}
            onDragEnd={() => {
              setDragging(null)
              setOver(null)
            }}
            className={cn(
              'flex flex-col gap-1.5',
              dragging === item.id && 'opacity-40',
              dimmed && 'opacity-70',
              over === item.id &&
                'outline-site-accent-strong rounded-[1.25rem] outline-2 outline-dashed'
            )}
          >
            <div className="border-site-border bg-site-surface shadow-site-card flex-1 overflow-hidden rounded-[1.25rem] border">
              <button
                type="button"
                onClick={() => actions.onOpen(item)}
                aria-label={t('open', { name: item.name })}
                className="block h-full w-full text-left"
              >
                <PieceImage item={item} />
                <span className="flex flex-col gap-3 p-3 sm:p-5">
                  <span className="text-site-text line-clamp-2 leading-snug font-semibold">
                    {item.name}
                  </span>
                  {device === 'mobile' ? (
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="text-site-primary text-lg font-medium whitespace-nowrap">
                        {formatSitePrice(item.price)}
                      </span>
                      <span
                        aria-hidden="true"
                        className="border-site-muted/40 text-site-muted border-b text-[11px] leading-tight"
                      >
                        {t('details')}
                      </span>
                    </span>
                  ) : (
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <span
                        aria-hidden="true"
                        className="bg-site-secondary text-site-text inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-medium"
                      >
                        {t('details')}
                      </span>
                      <span className="text-site-primary ml-auto text-lg font-medium whitespace-nowrap">
                        {formatSitePrice(item.price)}
                      </span>
                    </span>
                  )}
                </span>
              </button>
            </div>
            {actions.showControls && (
              <div
                role="group"
                aria-label={t('controls', { name: item.name })}
                className="flex flex-wrap items-center justify-center gap-1"
              >
                <GripVertical
                  className="text-muted-foreground size-4 cursor-grab"
                  aria-hidden="true"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="size-10"
                  disabled={!previous}
                  aria-label={t('before', { name: item.name })}
                  title={t('beforeShort')}
                  onClick={() =>
                    previous && actions.onMove(item.id, previous, 'before')
                  }
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="size-10"
                  disabled={!next}
                  aria-label={t('after', { name: item.name })}
                  title={t('afterShort')}
                  onClick={() => next && actions.onMove(item.id, next, 'after')}
                >
                  <ChevronRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant={item.featured ? 'default' : 'outline'}
                  className="size-10"
                  aria-pressed={item.featured}
                  aria-label={t(item.featured ? 'unfeature' : 'feature', {
                    name: item.name
                  })}
                  title={t(item.featured ? 'unfeatureShort' : 'featureShort')}
                  onClick={() => actions.onToggleFeatured(item)}
                >
                  <Star
                    className={cn('size-4', item.featured && 'fill-current')}
                  />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="size-10"
                  aria-label={t('edit', { name: item.name })}
                  title={t('editShort')}
                  onClick={() => actions.onEdit(item)}
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
