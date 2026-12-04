'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  type GetOneBatchResponse,
  useDeleteBatch,
  useGetBatches
} from '@/hooks/use-batches'
import { BatchesTable } from '@/components/batches/batches-table'
import { BatchDeleteDialog } from '@/components/batches/batch-delete-dialog'
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { useRouter } from '@/lib/i18n/navigation'
import { BatchesKpis } from '@/components/kpi/screens/logistics-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

const EMPTY: never[] = []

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

  const goToCreate = () => router.push('/home/batches/create')
  useCreateIntent(canCreate ? goToCreate : undefined)

  return (
    <>
      <HeaderActions>
        {canCreate && (
          <Button size="sm" onClick={goToCreate}>
            <Plus />
            <span className="hidden sm:inline">{t('newBatch')}</span>
          </Button>
        )}
      </HeaderActions>

      <BatchesKpis />
      <KpiStripBody>
        {isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => refetch()} />
          </div>
        ) : (
          <BatchesTable
            batches={batches ?? EMPTY}
            isLoading={isLoading}
            emptyState={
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
                      <Button className="min-h-11" onClick={goToCreate}>
                        <Plus />
                        {tEmpty('batches.newBatch')}
                      </Button>
                    </div>
                  ) : undefined
                }
              />
            }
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
      </KpiStripBody>

      <BatchDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => deleteBatch(id)}
        batch={selectedBatch}
      />
    </>
  )
}
