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
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { ReturnsKpis } from '@/components/kpi/screens/logistics-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

const EMPTY: never[] = []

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

  useCreateIntent(canCreate ? () => setIsCreateDialogOpen(true) : undefined)

  const createButton = canCreate ? (
    <Button size="sm" onClick={() => setIsCreateDialogOpen(true)}>
      <Plus />
      <span className="hidden sm:inline">{t('newReturn')}</span>
    </Button>
  ) : null

  return (
    <>
      <HeaderActions>{createButton}</HeaderActions>

      <ReturnsKpis />
      <KpiStripBody>
        {isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => refetch()} />
          </div>
        ) : (
          <ReturnsTable
            returns={returns ?? EMPTY}
            isLoading={isLoading}
            isReseller={isReseller}
            emptyState={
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
                action={createButton}
              />
            }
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
            onChangeStatus={
              canEdit
                ? (ret, status) => {
                    setSelectedReturn(ret)
                    setPendingStatusChange({ id: ret.id, dto: { status } })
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
      </KpiStripBody>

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
    </>
  )
}
