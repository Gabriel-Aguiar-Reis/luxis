'use client'

import { useMemo, useState } from 'react'
import { CircleAlert, EyeOff, Globe, Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ProductModel } from '@/lib/api-types'
import { useGetCategories } from '@/hooks/use-categories'
import { useGetModels } from '@/hooks/use-product-models'
import { useProductsSummary } from '@/hooks/use-products'
import { CatalogTable } from '@/components/catalog/catalog-table'
import { CatalogDialog } from '@/components/models/catalog-dialog'
import { CatalogHealthReport } from '@/components/models/catalog-health'
import { KpiStat } from '@/components/kpi/kpi'
import { KpiStrip, KpiStripBody } from '@/components/kpi/kpi-strip'
import { ErrorState } from '@/components/ui/error-state'
import { catalogHealth } from '@/lib/catalog-health'
import { publicationState } from '@/lib/catalog-page'
import { useFormatters } from '@/lib/use-formatters'
import { useAuthStore } from '@/stores/use-auth-store'

const EMPTY: never[] = []

/** Catálogo do site (só ADMIN): KPIs, saúde, tabela e edição por modelo. */
export function CatalogPage() {
  const t = useTranslations('CatalogPage')
  const f = useFormatters()
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN')
  const [selected, setSelected] = useState<ProductModel | undefined>()
  const [isOpen, setIsOpen] = useState(false)

  const {
    data: categories,
    isLoading: isLoadingCategories,
    isError: isErrorCategories,
    refetch: refetchCategories
  } = useGetCategories()
  const {
    data: models,
    isLoading: isLoadingModels,
    isError: isErrorModels,
    refetch: refetchModels
  } = useGetModels()
  const { data: summary, isLoading: isLoadingSummary } = useProductsSummary()

  const isLoading = isLoadingCategories || isLoadingModels || isLoadingSummary
  const isError = isErrorCategories || isErrorModels

  const health = useMemo(
    () => catalogHealth(models ?? EMPTY, summary ?? EMPTY),
    [models, summary]
  )
  const counts = useMemo(() => {
    const list = models ?? EMPTY
    const published = list.filter(
      (model) => publicationState(model) === 'published'
    ).length
    return {
      published,
      unpublished: list.length - published,
      featured: list.filter((model) => model.isFeatured).length
    }
  }, [models])

  if (!isAdmin) {
    return <p className="text-muted-foreground p-4 text-sm">{t('adminOnly')}</p>
  }

  const openModel = (model: ProductModel) => {
    setSelected(model)
    setIsOpen(true)
  }

  return (
    <>
      <div className="shrink-0 border-b px-3 py-3 md:px-4">
        <h1 className="text-lg font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground text-sm">{t('description')}</p>
      </div>

      <KpiStrip id="catalog">
        <KpiStat
          icon={Globe}
          hint={t('kpi.published')}
          value={f.number(counts.published)}
          sub={t('kpi.publishedSub')}
          isLoading={isLoading}
        />
        <KpiStat
          icon={EyeOff}
          hint={t('kpi.unpublished')}
          value={f.number(counts.unpublished)}
          sub={t('kpi.unpublishedSub')}
          isLoading={isLoading}
        />
        <KpiStat
          icon={CircleAlert}
          hint={t('kpi.problems')}
          value={f.number(health.issues.length)}
          sub={t('kpi.problemsSub')}
          tone={health.issues.length > 0 ? 'alert' : 'default'}
          isLoading={isLoading}
        />
        <KpiStat
          icon={Star}
          hint={t('kpi.featured')}
          value={f.number(counts.featured)}
          sub={t('kpi.featuredSub')}
          isLoading={isLoading}
        />
      </KpiStrip>

      <KpiStripBody>
        {isError ? (
          <div className="p-4">
            <ErrorState
              onRetry={() => {
                refetchCategories()
                refetchModels()
              }}
            />
          </div>
        ) : (
          <>
            {!isLoading && (
              <CatalogHealthReport
                health={health}
                onOpenModel={(id) => {
                  const model = models?.find((item) => item.id === id)
                  if (model) openModel(model)
                }}
              />
            )}
            <CatalogTable
              models={models ?? EMPTY}
              categories={categories ?? EMPTY}
              summary={summary ?? EMPTY}
              health={health}
              isLoading={isLoading}
              onEdit={openModel}
            />
          </>
        )}
      </KpiStripBody>

      <CatalogDialog
        model={selected}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
