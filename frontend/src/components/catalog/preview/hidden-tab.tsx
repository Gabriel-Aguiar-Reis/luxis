'use client'

import { useState } from 'react'
import { CircleCheck, Pencil, Rocket } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { CatalogHealthReport } from '@/components/models/catalog-health'
import type { CatalogHealth } from '@/lib/catalog-health'
import type { PreviewItem, SitePreview } from '@/lib/catalog-preview'
import { useHideReasonLabel } from './hide-reasons'
import { PieceImage } from './piece-grid'

/** Quantas peças a lista mostra de cada vez (o catálogo pode ter centenas fora do ar). */
const PAGE = 50

type HiddenTabProps = {
  preview: SitePreview
  health: CatalogHealth
  onEdit: (item: PreviewItem) => void
  onOpenModel: (id: string) => void
  onPublish: (item: PreviewItem) => void
  isSaving?: boolean
}

/** Peças que a cliente não vê, o motivo de cada uma e a ação para resolver. */
export function HiddenTab({
  preview,
  health,
  onEdit,
  onOpenModel,
  onPublish,
  isSaving
}: HiddenTabProps) {
  const t = useTranslations('CatalogPage.hidden')
  const reasonLabel = useHideReasonLabel()
  const [limit, setLimit] = useState(PAGE)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t('title')}</h2>
        <p className="text-muted-foreground text-sm">{t('intro')}</p>
      </div>

      <CatalogHealthReport health={health} onOpenModel={onOpenModel} />

      {preview.hidden.length === 0 ? (
        <p
          role="status"
          className="text-muted-foreground flex items-center gap-2 rounded-md border border-dashed p-4 text-sm"
        >
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          {t('empty')}
        </p>
      ) : (
        <ul aria-label={t('title')} className="flex flex-col gap-2">
          {preview.hidden.slice(0, limit).map(({ item, reasons }) => {
            const canPublish =
              reasons.some(
                (r) => r.code === 'draft' || r.code === 'scheduled'
              ) &&
              item.images.length > 0 &&
              !reasons.some((r) => r.code === 'archived')
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="size-14 shrink-0 overflow-hidden rounded-md">
                    <PieceImage item={item} width={160} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {item.categoryName}
                    </p>
                    <ul
                      aria-label={t('reasonsLabel', { name: item.name })}
                      className="mt-1 flex flex-wrap gap-1"
                    >
                      {reasons.map((reason) => (
                        <li
                          key={reason.code}
                          className="bg-badge-4 text-badge-text-4 rounded-full px-2 py-0.5 text-xs font-medium"
                        >
                          {reasonLabel(reason)}
                        </li>
                      ))}
                    </ul>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {t(`hints.${reasons[0].code}`)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canPublish && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={isSaving}
                      aria-label={t('publishNamed', { name: item.name })}
                      onClick={() => onPublish(item)}
                    >
                      <Rocket className="mr-2 size-4" aria-hidden="true" />
                      {t('publishNow')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    className="min-h-11"
                    aria-label={t('editNamed', { name: item.name })}
                    onClick={() => onEdit(item)}
                  >
                    <Pencil className="mr-2 size-4" aria-hidden="true" />
                    {t('edit')}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {preview.hidden.length > limit && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 self-center"
          onClick={() => setLimit((n) => n + PAGE)}
        >
          {t('showMore', { count: preview.hidden.length - limit })}
        </Button>
      )}
    </div>
  )
}
