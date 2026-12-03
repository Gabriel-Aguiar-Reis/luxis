'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { Button } from '@/components/ui/button'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  GetOneBatchResponse,
  useDeleteBatch,
  useGetBatches
} from '@/hooks/use-batches'
import { BatchesTable } from '@/components/batches/batches-table'
import { BatchDeleteDialog } from '@/components/batches/batch-delete-dialog'
import { useRouter } from '@/lib/i18n/navigation'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'

export function BatchesPage() {
  const t = useTranslations('BatchesPage')
  const tEmpty = useTranslations('EmptyStates')
  const role = useAuthStore((state) => state.user?.role)
  const canCreate = can(role, 'create', 'batch')
  const canDelete = can(role, 'delete', 'batch')
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedBatch, setSelectedBatch] =
    useState<GetOneBatchResponse | null>(null)

  const { data: batches, isLoading, isError, refetch } = useGetBatches()

  const { mutate: deleteBatch } = useDeleteBatch(useQueryClient())

  const router = useRouter()

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t('title')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <BusinessRulesHelp topic="batches" />
          {canCreate && (
            <Button
              className="min-h-11"
              onClick={() => router.push('/home/batches/create')}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('newBatch')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !batches || batches.length === 0 ? (
        <EmptyState
          title={tEmpty('batches.title')}
          description={tEmpty('batches.description')}
          action={
            canCreate ? (
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() => router.push('/home/suppliers')}
                >
                  {tEmpty('batches.suppliers')}
                </Button>
                <Button
                  className="min-h-11"
                  onClick={() => router.push('/home/batches/create')}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {tEmpty('batches.newBatch')}
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : (
        <BatchesTable
          batches={batches}
          onDelete={
            canDelete
              ? (batch) => {
                  setSelectedBatch(batch)
                  setIsDeleteDialogOpen(true)
                }
              : undefined
          }
        />
      )}

      <BatchDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteBatch(id)
        }}
        batch={selectedBatch}
      />
    </div>
  )
}
