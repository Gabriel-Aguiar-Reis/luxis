'use client'

import { useState } from 'react'
import { ModelDialog } from '@/components/models/model-dialog'
import { ProductModel } from '@/lib/api-types'
import { ModelsTable } from '@/components/models/models-table'
import { useGetCategories } from '@/hooks/use-categories'
import {
  UpdateModelDto,
  useChangeProductModel,
  useGetModels
} from '@/hooks/use-product-models'
import { ModelDeleteDialog } from '@/components/models/model-delete-dialog'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/lib/i18n/navigation'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'

export function ModelsPage() {
  const t = useTranslations('ModelsPage')
  const tTitle = useTranslations('Admin-Models')
  const tEmpty = useTranslations('EmptyStates')
  const router = useRouter()
  const role = useAuthStore((state) => state.user?.role)
  const queryClient = useQueryClient()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedModel, setSelectedModel] = useState<ProductModel | undefined>(
    undefined
  )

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

  const { mutate: changeProductModel } = useChangeProductModel(queryClient)

  const handleEditModel = (id: string, dto: UpdateModelDto) => {
    changeProductModel({ id, dto })
  }
  const handleDeleteProductModel = (modelId: string) => {
    setSelectedModel(models?.find((model) => model.id === modelId))
    setIsDeleteDialogOpen(true)
  }

  const handleOpenDialog = (model: ProductModel) => {
    setSelectedModel(model)
    setIsDialogOpen(true)
  }

  const isLoading = isLoadingCategories || isLoadingModels
  const isError = isErrorCategories || isErrorModels

  if (isLoading) {
    return <ListSkeleton />
  }

  if (isError) {
    return (
      <ErrorState
        onRetry={() => {
          refetchCategories()
          refetchModels()
        }}
      />
    )
  }

  if (!categories || !models) {
    return (
      <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
    )
  }

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {tTitle('title')}
        </h2>
        <BusinessRulesHelp topic="models" />
      </div>
      {models.length === 0 ? (
        <EmptyState
          title={tEmpty('models.title')}
          description={tEmpty('models.description')}
          action={
            can(role, 'create', 'batch') ? (
              <Button
                className="min-h-11"
                onClick={() => router.push('/home/batches/create')}
              >
                {tEmpty('models.action')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ModelsTable
          models={models}
          categories={categories}
          handleEditModel={
            can(role, 'update', 'model') ? handleOpenDialog : () => undefined
          }
          handleDeleteProductModel={
            can(role, 'delete', 'model') ? handleDeleteProductModel : undefined
          }
        />
      )}

      <ModelDialog
        model={selectedModel}
        categories={categories}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => handleEditModel(id, dto)}
      />

      <ModelDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        modelId={selectedModel?.id || ''}
      />
    </div>
  )
}
