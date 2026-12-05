'use client'

import { useMemo, useState } from 'react'
import { EyeOff, Globe, Monitor, Smartphone, Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ProductModel } from '@/lib/api-types'
import { useCatalogCuration } from '@/hooks/use-catalog-curation'
import { useGetCategories } from '@/hooks/use-categories'
import { useGetModels } from '@/hooks/use-product-models'
import { useProductsSummary } from '@/hooks/use-products'
import { CatalogTable } from '@/components/catalog/catalog-table'
import {
  CatalogTab,
  EMPTY_FILTER,
  type CatalogFilterState
} from '@/components/catalog/preview/catalog-tab'
import { FeaturedTab } from '@/components/catalog/preview/featured-tab'
import { HiddenTab } from '@/components/catalog/preview/hidden-tab'
import { PieceTab } from '@/components/catalog/preview/piece-tab'
import type { PreviewActions } from '@/components/catalog/preview/piece-grid'
import type { Device } from '@/components/catalog/preview/site-chrome'
import { CatalogDialog } from '@/components/models/catalog-dialog'
import { KpiStat } from '@/components/kpi/kpi'
import { KpiStrip, KpiStripBody } from '@/components/kpi/kpi-strip'
import { ErrorState } from '@/components/ui/error-state'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { catalogHealth } from '@/lib/catalog-health'
import {
  buildSitePreview,
  homeFeatured,
  reorderGroup,
  type PreviewItem
} from '@/lib/catalog-preview'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/use-auth-store'

const EMPTY: never[] = []

type TabId = 'featured' | 'catalog' | 'piece' | 'hidden' | 'list'

/**
 * Catálogo do site (só ADMIN): previewer e curadoria. Mostra o site como a
 * cliente vê (mesmas regras de visibilidade e ordem), deixa reordenar,
 * destacar e resolver o que está fora do ar.
 */
export function CatalogPage() {
  const t = useTranslations('CatalogPage')
  const f = useFormatters()
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN')
  const [tab, setTab] = useState<TabId>('featured')
  const [device, setDevice] = useState<Device>('mobile')
  const [showControls, setShowControls] = useState(true)
  const [filter, setFilter] = useState<CatalogFilterState>(EMPTY_FILTER)
  const [pieceId, setPieceId] = useState<string | undefined>()
  const [selected, setSelected] = useState<ProductModel | undefined>()
  const [isOpen, setIsOpen] = useState(false)
  const curation = useCatalogCuration()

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
  const preview = useMemo(
    () =>
      buildSitePreview({
        models: models ?? EMPTY,
        categories: categories ?? EMPTY,
        summary: summary ?? EMPTY
      }),
    [models, categories, summary]
  )
  const home = useMemo(() => homeFeatured(preview.visible), [preview.visible])

  if (!isAdmin) {
    return <p className="text-muted-foreground p-4 text-sm">{t('adminOnly')}</p>
  }

  const openModel = (model: ProductModel) => {
    setSelected(model)
    setIsOpen(true)
  }

  /** Move uma peça para antes/depois de outra do mesmo grupo e grava a ordem. */
  const move = (
    id: string,
    targetId: string,
    placement: 'before' | 'after'
  ) => {
    const moving = preview.visible.find((item) => item.id === id)
    if (!moving) return
    const group = preview.visible.filter(
      (item) => item.featured === moving.featured
    )
    curation.reorder(
      reorderGroup(
        group.map(({ id: groupId, sortOrder }) => ({
          id: groupId,
          sortOrder
        })),
        id,
        targetId,
        placement
      )
    )
  }

  const actions: PreviewActions = {
    showControls,
    onMove: move,
    onToggleFeatured: (item: PreviewItem) =>
      curation.setFeatured(item.model, !item.featured),
    onEdit: (item: PreviewItem) => openModel(item.model),
    onOpen: (item: PreviewItem) => {
      setPieceId(item.id)
      setTab('piece')
    }
  }

  const showDevice = tab !== 'hidden' && tab !== 'list'

  return (
    <>
      <div className="shrink-0 border-b px-3 py-3 md:px-4">
        <h1 className="text-lg font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground text-sm">{t('description')}</p>
      </div>

      <KpiStrip id="catalog">
        <KpiStat
          icon={Globe}
          hint={t('kpi.live')}
          value={f.number(preview.visible.length)}
          sub={t('kpi.liveSub')}
          isLoading={isLoading}
        />
        <KpiStat
          icon={EyeOff}
          hint={t('kpi.hidden')}
          value={f.number(preview.hidden.length)}
          sub={t('kpi.hiddenSub')}
          tone={preview.hidden.length > 0 ? 'alert' : 'default'}
          isLoading={isLoading}
        />
        <KpiStat
          icon={Star}
          hint={t('kpi.featured')}
          value={f.number(home.total)}
          sub={t('kpi.featuredSub', {
            shown: home.shown.length,
            limit: home.limit
          })}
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
        ) : isLoading ? (
          <p className="text-muted-foreground p-4 text-sm" role="status">
            {t('loading')}
          </p>
        ) : (
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as TabId)}
            className="min-h-0 flex-1 gap-3 overflow-y-auto p-3 md:p-4"
          >
            <div className="bg-background sticky top-0 z-20 -mx-3 -mt-3 flex flex-col gap-3 border-b px-3 py-3 md:-mx-4 md:-mt-4 md:flex-row md:items-center md:justify-between md:px-4">
              <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <TabsList aria-label={t('tabsLabel')} className="w-max">
                  {(
                    [
                      ['featured', t('tabs.featured')],
                      ['catalog', t('tabs.catalog')],
                      ['piece', t('tabs.piece')],
                      [
                        'hidden',
                        t('tabs.hidden', { count: preview.hidden.length })
                      ],
                      ['list', t('tabs.list')]
                    ] as const
                  ).map(([id, label]) => (
                    <TabsTrigger key={id} value={id} className="px-3">
                      {label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              {showDevice && (
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="group"
                    aria-label={t('device.label')}
                    className="bg-muted inline-flex rounded-lg p-0.5"
                  >
                    {(
                      [
                        ['mobile', t('device.mobile'), Smartphone],
                        ['desktop', t('device.desktop'), Monitor]
                      ] as const
                    ).map(([id, label, Icon]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={device === id}
                        onClick={() => setDevice(id)}
                        className={cn(
                          'inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium md:min-h-8',
                          device === id
                            ? 'bg-background shadow-sm'
                            : 'text-muted-foreground'
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                  </div>
                  {tab !== 'piece' && (
                    <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
                      <Switch
                        checked={showControls}
                        onCheckedChange={setShowControls}
                      />
                      {t('controls.label')}
                    </label>
                  )}
                </div>
              )}
            </div>

            <TabsContent value="featured">
              <FeaturedTab
                preview={preview}
                device={device}
                actions={actions}
              />
            </TabsContent>
            <TabsContent value="catalog">
              <CatalogTab
                preview={preview}
                device={device}
                actions={actions}
                filter={filter}
                onFilterChange={setFilter}
              />
            </TabsContent>
            <TabsContent value="piece">
              <PieceTab
                preview={preview}
                selectedId={pieceId}
                onSelect={setPieceId}
                device={device}
                onEdit={(item) => openModel(item.model)}
                onBack={() => setTab('catalog')}
              />
            </TabsContent>
            <TabsContent value="hidden">
              <HiddenTab
                preview={preview}
                health={health}
                isSaving={curation.isSaving}
                onEdit={(item) => openModel(item.model)}
                onPublish={(item) => curation.publishNow(item.model)}
                onOpenModel={(id) => {
                  const model = models?.find((item) => item.id === id)
                  if (model) openModel(model)
                }}
              />
            </TabsContent>
            <TabsContent value="list" className="flex min-h-[32rem] flex-col">
              <CatalogTable
                models={models ?? EMPTY}
                categories={categories ?? EMPTY}
                summary={summary ?? EMPTY}
                health={health}
                isLoading={isLoading}
                onEdit={openModel}
              />
            </TabsContent>
          </Tabs>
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
