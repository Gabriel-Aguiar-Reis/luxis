'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  GetAllOwnershipTransferReturn,
  OwnershipTransferStatus
} from '@/lib/api-types'
import type { OwnershipTransferWithSerialDto } from '@/api/model'
import {
  useCancelTransfer,
  useCreateTransfer,
  useDecideTransferItems,
  useDeleteTransfer,
  useUpdateTransferStatus
} from '@/hooks/use-transfers'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { TransferCreateDialog } from '@/components/transfers/transfer-create-dialog'
import { TransferDeleteDialog } from '@/components/transfers/transfer-delete-dialog'
import { TransfersTable } from '@/components/transfers/transfers-table'
import { StatusChangeConfirmDialog } from '@/components/common/status-change-confirm-dialog'
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { TransfersKpis } from '@/components/kpi/screens/logistics-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

export function TransfersPage() {
  const t = useTranslations('TransfersPage')
  const tEmpty = useTranslations('EmptyStates')
  const tConfirm = useTranslations('Confirm')
  const tStatuses = useTranslations('TransfersTable.statuses')
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [selectedTransfer, setSelectedTransfer] = useState<
    GetAllOwnershipTransferReturn[0] | null
  >(null)
  // Transferência concluída que o usuário está corrigindo (abre a criação ligada).
  const [correcting, setCorrecting] =
    useState<OwnershipTransferWithSerialDto | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string
    status: OwnershipTransferStatus
    from: string
    to: string
  } | null>(null)

  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)
  const userId = useAuthStore((state) => state.user?.id)

  const { mutate: decideItems, isPending: isDeciding } =
    useDecideTransferItems(queryClient)
  const { mutate: cancelTransfer } = useCancelTransfer(queryClient)
  const { mutate: updateTransferStatus } = useUpdateTransferStatus(queryClient)
  const { mutate: deleteTransfer } = useDeleteTransfer(queryClient)
  const { mutate: createTransfer } = useCreateTransfer(queryClient)

  // Permissões espelham as regras do backend: a administradora decide e conclui;
  // a revendedora cria, cancela o que pediu e recusa peças que vão para ela.
  const canCreate = can(role, 'create', 'transfer')
  const isAdmin = can(role, 'update', 'transfer')
  const canDelete = can(role, 'delete', 'transfer')
  const isReseller = role === 'RESELLER'

  useCreateIntent(canCreate ? () => setIsCreateDialogOpen(true) : undefined)

  const createButton = canCreate ? (
    <Button size="sm" onClick={() => setIsCreateDialogOpen(true)}>
      <Plus />
      <span className="hidden sm:inline">{t('newTransfer')}</span>
    </Button>
  ) : null

  return (
    <>
      <HeaderActions>{createButton}</HeaderActions>

      <TransfersKpis />
      <KpiStripBody>
        {
          <TransfersTable
            isReseller={isReseller}
            emptyState={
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
                action={createButton}
              />
            }
            userId={userId}
            isAdmin={isAdmin}
            busy={isDeciding}
            onChangeStatus={(transfer, status) => {
              setSelectedTransfer(transfer)
              setPendingStatusChange({
                id: transfer.id,
                status,
                from: transfer.fromResellerName,
                to: transfer.toResellerName
              })
            }}
            onCancel={(transfer) => {
              setSelectedTransfer(transfer)
              setPendingStatusChange({
                id: transfer.id,
                status: 'CANCELLED',
                from: transfer.fromResellerName,
                to: transfer.toResellerName
              })
            }}
            onDecide={(transfer, decision) =>
              decideItems({ id: transfer.id, dto: { decisions: [decision] } })
            }
            onCorrect={(transfer) => setCorrecting(transfer)}
            onDelete={
              canDelete
                ? (transfer) => {
                    setSelectedTransfer(transfer)
                    setIsDeleteDialogOpen(true)
                  }
                : undefined
            }
          />
        }
      </KpiStripBody>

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
            const { id, status } = pendingStatusChange
            // A doadora cancela pelo próprio endpoint; a administradora, pelo status.
            if (status === 'CANCELLED' && !isAdmin) cancelTransfer(id)
            else updateTransferStatus({ id, dto: { status } })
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
        isOpen={isCreateDialogOpen || correcting !== null}
        correction={correcting}
        onClose={() => {
          setIsCreateDialogOpen(false)
          setCorrecting(null)
        }}
        onCreate={(dto) => {
          createTransfer(dto)
        }}
      />
    </>
  )
}
