'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Supplier } from '@/lib/api-types'
import {
  useCreateSupplier,
  useDeleteSupplier,
  useGetSuppliers,
  useUpdateSupplier
} from '@/hooks/use-suppliers'
import { SuppliersTable } from '@/components/suppliers/suppliers-table'
import { SupplierDialog } from '@/components/suppliers/supplier-dialog'
import { useQueryClient } from '@tanstack/react-query'
import { SupplierDeleteDialog } from '@/components/suppliers/supplier-delete-dialog'
import { SupplierCreateDialog } from '@/components/suppliers/supplier-create-dialog'
import { Button } from '@/components/ui/button'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { PhoneNumberUtil } from 'google-libphonenumber'
import { useTranslations } from 'next-intl'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'

export function SuppliersPage() {
  const t = useTranslations('SuppliersPage')
  const tEmpty = useTranslations('EmptyStates')
  const role = useAuthStore((state) => state.user?.role)
  const canManage = can(role, 'create', 'supplier')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(
    null
  )

  const phoneUtil = PhoneNumberUtil.getInstance()

  const { data: suppliers, isLoading, isError, refetch } = useGetSuppliers()
  const { mutate: updateSupplier } = useUpdateSupplier(useQueryClient())
  const { mutate: deleteSupplier } = useDeleteSupplier(useQueryClient())
  const { mutate: createSupplier } = useCreateSupplier(useQueryClient())

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t('title')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <BusinessRulesHelp topic="suppliers" />
          {canManage && (
            <Button
              className="min-h-11"
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('newSupplier')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !suppliers || suppliers.length === 0 ? (
        <EmptyState
          title={tEmpty('suppliers.title')}
          description={tEmpty('suppliers.description')}
          action={
            canManage ? (
              <Button
                className="min-h-11"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                {t('newSupplier')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <SuppliersTable
          suppliers={suppliers}
          onEdit={
            canManage
              ? (supplier) => {
                  setSelectedSupplier(supplier)
                  setIsDialogOpen(true)
                }
              : undefined
          }
          onDelete={
            canManage
              ? (supplier) => {
                  setSelectedSupplier(supplier)
                  setIsDeleteDialogOpen(true)
                }
              : undefined
          }
          onCreate={canManage ? () => setIsCreateDialogOpen(true) : undefined}
          phoneUtil={phoneUtil}
        />
      )}

      <SupplierDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => {
          updateSupplier({ id, dto })
        }}
        supplier={selectedSupplier}
      />
      <SupplierDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteSupplier(id)
        }}
        supplier={selectedSupplier}
      />
      <SupplierCreateDialog
        isOpen={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onCreate={(dto) => {
          createSupplier(dto)
        }}
      />
    </div>
  )
}
