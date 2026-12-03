'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  GetAllOwnershipTransferReturn,
  OwnershipTransferStatus
} from '@/lib/api-types'
import {
  useCreateTransfer,
  useDeleteTransfer,
  useGetTransfers,
  useUpdateTransfer,
  useUpdateTransferStatus
} from '@/hooks/use-transfers'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { TransferCreateDialog } from '@/components/transfers/transfer-create-dialog'
import { TransferDeleteDialog } from '@/components/transfers/transfer-delete-dialog'
import { TransferDialog } from '@/components/transfers/transfer-dialog'
import { TransferEditStatusDialog } from '@/components/transfers/transfer-edit-status-dialog'
import { TransfersTable } from '@/components/transfers/transfers-table'
import { StatusChangeConfirmDialog } from '@/components/common/status-change-confirm-dialog'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

export function TransfersPage() {
  const t = useTranslations('TransfersPage')
  const tEmpty = useTranslations('EmptyStates')
  const tConfirm = useTranslations('Confirm')
  const tStatuses = useTranslations('TransfersTable.statuses')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditStatusDialogOpen, setIsEditStatusDialogOpen] = useState(false)
  const [selectedTransfer, setSelectedTransfer] = useState<
    GetAllOwnershipTransferReturn[0] | null
  >(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string
    status: OwnershipTransferStatus
    from: string
    to: string
  } | null>(null)

  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)

  const { data: transfers, isLoading, isError, refetch } = useGetTransfers()

  const { mutate: updateTransfer } = useUpdateTransfer(queryClient)
  const { mutate: updateTransferStatus } = useUpdateTransferStatus(queryClient)
  const { mutate: deleteTransfer } = useDeleteTransfer(queryClient)
  const { mutate: createTransfer } = useCreateTransfer(queryClient)

  // Permissões espelham as regras do backend (lib/permissions.ts):
  // a revendedora só cria e lê; editar/excluir/mudar status é da administradora.
  const canCreate = can(role, 'create', 'transfer')
  const canEdit = can(role, 'update', 'transfer')
  const canDelete = can(role, 'delete', 'transfer')
  const isReseller = role === 'RESELLER'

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
          <BusinessRulesHelp topic="transfers" />
          {canCreate && (
            <Button
              onClick={() => setIsCreateDialogOpen(true)}
              className="min-h-11"
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('newTransfer')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-50 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !transfers || transfers.length === 0 ? (
        <EmptyState
          title={
            isReseller
              ? tEmpty('transfersReseller.title')
              : tEmpty('transfers.title')
          }
          description={
            isReseller
              ? tEmpty('transfersReseller.description')
              : tEmpty('transfers.description')
          }
          action={
            canCreate ? (
              <Button
                className="min-h-11"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                {t('newTransfer')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <TransfersTable
          transfers={transfers}
          onEdit={
            canEdit
              ? (transfer) => {
                  setSelectedTransfer(transfer)
                  setIsDialogOpen(true)
                }
              : undefined
          }
          onEditStatus={
            canEdit
              ? (transfer) => {
                  setSelectedTransfer(transfer)
                  setIsEditStatusDialogOpen(true)
                }
              : undefined
          }
          onDelete={
            canDelete
              ? (transfer) => {
                  setSelectedTransfer(transfer)
                  setIsDeleteDialogOpen(true)
                }
              : undefined
          }
        />
      )}

      <TransferDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => {
          updateTransfer({ id, dto })
        }}
        transfer={selectedTransfer}
      />
      <TransferEditStatusDialog
        isOpen={isEditStatusDialogOpen}
        onClose={() => setIsEditStatusDialogOpen(false)}
        onSave={(id, status) => {
          // Antes de mudar, explica o efeito no estoque.
          setPendingStatusChange({
            id,
            status,
            from: selectedTransfer?.fromResellerName ?? '',
            to: selectedTransfer?.toResellerName ?? ''
          })
        }}
        transfer={selectedTransfer}
      />
      <StatusChangeConfirmDialog
        open={pendingStatusChange !== null}
        title={tConfirm('statusChangeTitle', {
          status: pendingStatusChange
            ? tStatuses(pendingStatusChange.status)
            : ''
        })}
        effect={
          pendingStatusChange
            ? tConfirm(`effects.transfer.${pendingStatusChange.status}`, {
                from: pendingStatusChange.from,
                to: pendingStatusChange.to
              })
            : ''
        }
        onCancel={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            updateTransferStatus({
              id: pendingStatusChange.id,
              dto: { status: pendingStatusChange.status }
            })
          }
          setPendingStatusChange(null)
        }}
      />
      <TransferDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteTransfer(id)
        }}
        transfer={selectedTransfer}
      />
      <TransferCreateDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onCreate={(dto) => {
          createTransfer(dto)
        }}
      />
    </div>
  )
}
