'use client'

import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { homeFeatured, type SitePreview } from '@/lib/catalog-preview'
import { PieceGrid, type PreviewActions } from './piece-grid'
import { DeviceFrame, type Device, SiteButton } from './site-chrome'

type FeaturedTabProps = {
  preview: SitePreview
  device: Device
  actions: PreviewActions
}

/** Destaques da página inicial, exatamente como a home do site os mostra. */
export function FeaturedTab({ preview, device, actions }: FeaturedTabProps) {
  const t = useTranslations('CatalogPage')
  const [candidate, setCandidate] = useState('')
  const home = homeFeatured(preview.visible)
  const allFeatured = preview.visible.filter((item) => item.featured)
  const overflowItems = allFeatured.slice(home.limit)
  const candidates = preview.visible.filter((item) => !item.featured)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t('featured.title')}</h2>
        <p className="text-muted-foreground text-sm">
          {t('featured.intro', { limit: home.limit })}
        </p>
        <p className="text-sm font-medium" data-testid="featured-fits">
          {t('featured.fits', {
            shown: home.shown.length,
            limit: home.limit
          })}
        </p>
      </div>

      {home.overflow > 0 && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          {t('featured.overflow', { count: home.overflow, limit: home.limit })}
        </p>
      )}

      <DeviceFrame device={device} label={t('featured.frameLabel')}>
        <div className="bg-site-secondary/30 px-4 py-8">
          <h3 className="font-site-heading text-site-text mb-5 text-3xl font-semibold">
            {t('site.featuredTitle')}
          </h3>
          {home.shown.length > 0 ? (
            <>
              <PieceGrid
                items={home.shown}
                orderList={allFeatured}
                device={device}
                actions={actions}
                label={t('site.featuredListLabel')}
              />
              <div className="mt-6 flex justify-center">
                <SiteButton variant="secondary" disabled>
                  {t('site.featuredAll')}
                </SiteButton>
              </div>
            </>
          ) : (
            <p role="status" className="text-site-muted py-6 text-center">
              {t('site.featuredEmpty')}
            </p>
          )}
        </div>
      </DeviceFrame>

      {overflowItems.length > 0 && (
        <section
          aria-label={t('featured.overflowTitle')}
          className="flex flex-col gap-2"
        >
          <h3 className="text-sm font-medium">{t('featured.overflowTitle')}</h3>
          <p className="text-muted-foreground text-xs">
            {t('featured.overflowHint')}
          </p>
          <div className="max-w-3xl">
            <PieceGrid
              items={overflowItems}
              orderList={allFeatured}
              device={device}
              actions={actions}
              label={t('featured.overflowTitle')}
              dimmed
            />
          </div>
        </section>
      )}

      <div className="flex flex-col gap-2 border-t pt-4">
        <label htmlFor="catalog-add-featured" className="text-sm font-medium">
          {t('featured.addLabel')}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            id="catalog-add-featured"
            value={candidate}
            onChange={(event) => setCandidate(event.target.value)}
            disabled={candidates.length === 0}
            className="border-input bg-background min-h-11 flex-1 rounded-md border px-3 text-sm sm:max-w-sm"
          >
            <option value="">
              {candidates.length === 0
                ? t('featured.addNone')
                : t('featured.addPlaceholder')}
            </option>
            {candidates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            className="min-h-11"
            disabled={!candidate}
            onClick={() => {
              const item = candidates.find((c) => c.id === candidate)
              if (item) actions.onToggleFeatured(item)
              setCandidate('')
            }}
          >
            {t('featured.addButton')}
          </Button>
        </div>
      </div>
    </div>
  )
}
