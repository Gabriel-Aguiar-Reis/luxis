'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  GetOneShipmentResponse,
  UpdateShipmentStatusDto,
  useCreateShipment,
  useDeleteShipment,
  useGetShipments,
  useUpdateShipment,
  useUpdateShipmentStatus
} from '@/hooks/use-shipments'
import { ShipmentsTable } from '@/components/shipments/shipments-table'
import { ShipmentDialog } from '@/components/shipments/shipments-dialog'
import { ShipmentEditStatusDialog } from '@/components/shipments/shipment-edit-status-dialog'
import { ShipmentDeleteDialog } from '@/components/shipments/shipment-delete-dialog'
import { ShipmentCreateDialog } from '@/components/shipments/shipment-create-dialog'
import { StatusChangeConfirmDialog } from '@/components/common/status-change-confirm-dialog'
import { useTranslations } from 'next-intl'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

export function ShipmentsPage() {
  const t = useTranslations('ShipmentsPage')
  const tEmpty = useTranslations('EmptyStates')
  const tConfirm = useTranslations('Confirm')
  const tStatuses = useTranslations('ShipmentsTable.statuses')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditStatusDialogOpen, setIsEditStatusDialogOpen] = useState(false)
  const [selectedShipment, setSelectedShipment] =
    useState<GetOneShipmentResponse | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string
    dto: UpdateShipmentStatusDto
  } | null>(null)

  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)

  const { data: shipments, isLoading, isError, refetch } = useGetShipments()

  const { mutate: updateShipment } = useUpdateShipment(queryClient)
  const { mutate: updateShipmentStatus } = useUpdateShipmentStatus(queryClient)
  const { mutate: deleteShipment } = useDeleteShipment(queryClient)
  const { mutate: createShipment } = useCreateShipment(queryClient)

  // Permissões espelham as regras do backend (lib/permissions.ts)
  const canCreate = can(role, 'create', 'shipment')
  const canEdit = can(role, 'update', 'shipment')
  const canDelete = can(role, 'delete', 'shipment')
  const isReseller = role === 'RESELLER'

  const pendingStatus = pendingStatusChange?.dto.status
  const effectKey =
    pendingStatus === 'DELIVERED' ||
    pendingStatus === 'CANCELLED' ||
    pendingStatus === 'APPROVED' ||
    pendingStatus === 'PENDING'
      ? pendingStatus
      : null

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
          <BusinessRulesHelp topic="shipments" />
          {canCreate && (
            <Button
              className="min-h-11"
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('newShipment')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-50 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !shipments || shipments.length === 0 ? (
        <EmptyState
          title={
            isReseller
              ? tEmpty('shipmentsReseller.title')
              : tEmpty('shipments.title')
          }
          description={
            isReseller
              ? tEmpty('shipmentsReseller.description')
              : tEmpty('shipments.description')
          }
          action={
            canCreate ? (
              <Button
                className="min-h-11"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                {t('newShipment')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ShipmentsTable
          shipments={shipments}
          showActions={canEdit || canDelete}
          onEdit={
            canEdit
              ? (shipment) => {
                  setSelectedShipment(shipment)
                  setIsDialogOpen(true)
                }
              : undefined
          }
          onEditStatus={
            canEdit
              ? (shipment) => {
                  setSelectedShipment(shipment)
                  setIsEditStatusDialogOpen(true)
                }
              : undefined
          }
          onDelete={
            canDelete
              ? (shipment) => {
                  setSelectedShipment(shipment)
                  setIsDeleteDialogOpen(true)
                }
              : undefined
          }
        />
      )}

      <ShipmentDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => {
          updateShipment({ id, dto })
        }}
        shipment={selectedShipment}
      />
      <ShipmentEditStatusDialog
        isOpen={isEditStatusDialogOpen}
        onClose={() => setIsEditStatusDialogOpen(false)}
        onSave={(id, dto) => {
          // Antes de mudar, explica o efeito no estoque.
          setPendingStatusChange({ id, dto })
        }}
        shipment={selectedShipment}
      />
      <StatusChangeConfirmDialog
        open={pendingStatusChange !== null && effectKey !== null}
        title={tConfirm('statusChangeTitle', {
          status: effectKey ? tStatuses(effectKey) : ''
        })}
        effect={effectKey ? tConfirm(`effects.shipment.${effectKey}`) : ''}
        onCancel={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            updateShipmentStatus(pendingStatusChange)
          }
          setPendingStatusChange(null)
        }}
      />
      <ShipmentDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteShipment(id)
        }}
        shipment={selectedShipment}
      />
      <ShipmentCreateDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onCreate={(dto) => {
          createShipment(dto)
        }}
      />
    </div>
  )
}
