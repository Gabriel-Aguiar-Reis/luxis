'use client'

import { useState } from 'react'
import { MessageSquareWarning, Plus } from 'lucide-react'
import {
  GetOneReturnResponse,
  useCancelReturn,
  useCreateReturn,
  useDecideReturnItems,
  useCreateReturnContestation,
  useDeleteReturn,
  useReturnContestations,
  useUpdateReturnStatus
} from '@/hooks/use-returns'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ReturnsTable } from '@/components/returns/returns-table'
import { ReturnDeleteDialog } from '@/components/returns/return-delete-dialog'
import { ReturnContestDialog } from '@/components/returns/return-contest-dialog'
import { ReturnContestationsDialog } from '@/components/returns/return-contestations-dialog'
import { ReturnCreateDialog } from '@/components/returns/return-create-dialog'
import { StatusChangeConfirmDialog } from '@/components/common/status-change-confirm-dialog'
import type { ReturnStatus } from '@/lib/api-types'
import { useTranslations } from 'next-intl'
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { ReturnsKpis } from '@/components/kpi/screens/logistics-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

export function ReturnsPage() {
  const t = useTranslations('ReturnsPage')
  const tEmpty = useTranslations('EmptyStates')
  const tConfirm = useTranslations('Confirm')
  const tStatuses = useTranslations('ReturnsTable.statuses')
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isContestationsOpen, setIsContestationsOpen] = useState(false)
  const [contesting, setContesting] = useState<GetOneReturnResponse | null>(
    null
  )
  const [selectedReturn, setSelectedReturn] =
    useState<GetOneReturnResponse | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string
    status: ReturnStatus
  } | null>(null)

  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)
  const userId = useAuthStore((state) => state.user?.id)

  const { mutate: decideItems, isPending: isDeciding } =
    useDecideReturnItems(queryClient)
  const { mutate: cancelReturn } = useCancelReturn(queryClient)
  const { mutate: updateReturnStatus } = useUpdateReturnStatus(queryClient)
  const { mutate: deleteReturn } = useDeleteReturn(queryClient)
  const { mutate: createReturn } = useCreateReturn(queryClient)
  const { mutate: contest, isPending: isContesting } =
    useCreateReturnContestation(queryClient)

  // Permissões espelham as regras do backend: a administradora decide e conclui;
  // a revendedora cria e cancela peças ou a devolução que pediu.
  const canCreate = can(role, 'create', 'return')
  const isAdmin = can(role, 'update', 'return')
  const canDelete = can(role, 'delete', 'return')
  const isReseller = role === 'RESELLER'

  const pendingStatus = pendingStatusChange?.status

  const { data: contestations } = useReturnContestations(isAdmin || isReseller)
  const openContestations = (contestations ?? []).filter(
    (item) => item.status === 'OPEN'
  ).length

  useCreateIntent(canCreate ? () => setIsCreateDialogOpen(true) : undefined)

  const createButton = canCreate ? (
    <Button size="sm" onClick={() => setIsCreateDialogOpen(true)}>
      <Plus />
      <span className="hidden sm:inline">{t('newReturn')}</span>
    </Button>
  ) : null

  return (
    <>
      <HeaderActions>
        {isAdmin || isReseller ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsContestationsOpen(true)}
          >
            <MessageSquareWarning />
            <span className="hidden sm:inline">
              {t('contestations', { count: openContestations })}
            </span>
          </Button>
        ) : null}
        {createButton}
      </HeaderActions>

      <ReturnsKpis />
      <KpiStripBody>
        {
          <ReturnsTable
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
            userId={userId}
            isAdmin={isAdmin}
            busy={isDeciding}
            onChangeStatus={(ret, status) => {
              setSelectedReturn(ret)
              setPendingStatusChange({ id: ret.id, status })
            }}
            onCancel={(ret) => {
              setSelectedReturn(ret)
              setPendingStatusChange({ id: ret.id, status: 'CANCELLED' })
            }}
            onDecide={(ret, decision) =>
              decideItems({ id: ret.id, dto: { decisions: [decision] } })
            }
            onContest={isReseller ? (ret) => setContesting(ret) : undefined}
            onDelete={
              canDelete
                ? (ret) => {
                    setSelectedReturn(ret)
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
          status: pendingStatus ? tStatuses(pendingStatus) : ''
        })}
        effect={
          pendingStatus ? tConfirm(`effects.return.${pendingStatus}`) : ''
        }
        onCancel={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            const { id, status } = pendingStatusChange
            // A criadora cancela pelo próprio endpoint; a administradora, pelo status.
            if (status === 'CANCELLED' && !isAdmin) cancelReturn(id)
            else updateReturnStatus({ id, dto: { status } })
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
      <ReturnContestDialog
        isOpen={contesting !== null}
        code={contesting?.id.slice(0, 8) ?? ''}
        busy={isContesting}
        onClose={() => setContesting(null)}
        onSubmit={(reason) => contesting && contest(contesting.id, reason)}
      />
      <ReturnContestationsDialog
        isOpen={isContestationsOpen}
        isAdmin={isAdmin}
        onClose={() => setIsContestationsOpen(false)}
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
