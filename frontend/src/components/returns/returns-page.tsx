'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import {
  GetOneReturnResponse,
  useCreateReturn,
  useDeleteReturn,
  useGetReturns,
  useUpdateReturn,
  useUpdateReturnStatus
} from '@/hooks/use-returns'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { ReturnsTable } from '@/components/returns/returns-table'
import { ReturnEditStatusDialog } from '@/components/returns/return-edit-status-dialog'
import { ReturnDeleteDialog } from '@/components/returns/return-delete-dialog'
import { ReturnDialog } from '@/components/returns/return-dialog'
import { ReturnCreateDialog } from '@/components/returns/return-create-dialog'
import { StatusChangeConfirmDialog } from '@/components/common/status-change-confirm-dialog'
import { UpdateReturnStatusDto } from '@/lib/api-types'
import { useTranslations } from 'next-intl'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

export function ReturnsPage() {
  const t = useTranslations('ReturnsPage')
  const tEmpty = useTranslations('EmptyStates')
  const tConfirm = useTranslations('Confirm')
  const tStatuses = useTranslations('ReturnsTable.statuses')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditStatusDialogOpen, setIsEditStatusDialogOpen] = useState(false)
  const [selectedReturn, setSelectedReturn] =
    useState<GetOneReturnResponse | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string
    dto: UpdateReturnStatusDto
  } | null>(null)

  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)

  const { data: returns, isLoading, isError, refetch } = useGetReturns()

  const { mutate: updateReturn } = useUpdateReturn(queryClient)
  const { mutate: updateReturnStatus } = useUpdateReturnStatus(queryClient)
  const { mutate: deleteReturn } = useDeleteReturn(queryClient)
  const { mutate: createReturn } = useCreateReturn(queryClient)

  // Permissões espelham as regras do backend (lib/permissions.ts):
  // a revendedora só cria e lê; editar/excluir/mudar status é da administradora.
  const canCreate = can(role, 'create', 'return')
  const canEdit = can(role, 'update', 'return')
  const canDelete = can(role, 'delete', 'return')
  const isReseller = role === 'RESELLER'

  const pendingStatus = pendingStatusChange?.dto.status

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t('title')}
          </h2>
          <p className="text-muted-foreground text-sm">{t('description')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BusinessRulesHelp topic="returns" />
          {canCreate && (
            <Button
              className="min-h-11"
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('newReturn')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-50 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !returns || returns.length === 0 ? (
        <EmptyState
          title={
            isReseller
              ? tEmpty('returnsReseller.title')
              : tEmpty('returns.title')
          }
          description={
            isReseller
              ? tEmpty('returnsReseller.description')
              : tEmpty('returns.description')
          }
          action={
            canCreate ? (
              <Button
                className="min-h-11"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                {t('newReturn')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ReturnsTable
          returns={returns}
          onEdit={
            canEdit
              ? (ret) => {
                  setSelectedReturn(ret)
                  setIsDialogOpen(true)
                }
              : undefined
          }
          onEditStatus={
            canEdit
              ? (ret) => {
                  setSelectedReturn(ret)
                  setIsEditStatusDialogOpen(true)
                }
              : undefined
          }
          onDelete={
            canDelete
              ? (ret) => {
                  setSelectedReturn(ret)
                  setIsDeleteDialogOpen(true)
                }
              : undefined
          }
        />
      )}

      <ReturnDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => {
          updateReturn({ id, dto })
        }}
        ret={selectedReturn}
      />
      <ReturnEditStatusDialog
        isOpen={isEditStatusDialogOpen}
        onClose={() => setIsEditStatusDialogOpen(false)}
        onSave={(id, dto) => {
          // Antes de mudar, explica o efeito no estoque.
          setPendingStatusChange({ id, dto })
        }}
        ret={selectedReturn}
      />
      <StatusChangeConfirmDialog
        open={pendingStatusChange !== null}
        title={tConfirm('statusChangeTitle', {
          status: pendingStatus ? tStatuses(pendingStatus) : ''
        })}
        effect={
          pendingStatus ? tConfirm(`effects.return.${pendingStatus}`) : ''
        }
        onCancel={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            updateReturnStatus(pendingStatusChange)
          }
          setPendingStatusChange(null)
        }}
      />
      <ReturnDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteReturn(id)
        }}
        ret={selectedReturn}
      />
      <ReturnCreateDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onCreate={(dto) => {
          createReturn(dto)
        }}
      />
    </div>
  )
}
