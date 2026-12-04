'use client'

import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useGetUsers } from '@/hooks/use-users'
import {
  type GetOneSaleResponse,
  useConfirmSale,
  useDeleteSale,
  useUpdateMarkInstallmentPaid,
  useUpdateSale,
  useUpdateSaleStatus
} from '@/hooks/use-sales'
import { useRouter } from '@/lib/i18n/navigation'
import { SalesTable } from '@/components/sales/sales-table'
import { SaleDeleteDialog } from '@/components/sales/sale-delete-dialog'
import { SaleEditStatusDialog } from '@/components/sales/sale-edit-status-dialog'
import { SaleMarkInstallmentPaidDialog } from '@/components/sales/sale-mark-installment-paid-dialog'
import { SaleDialog } from '@/components/sales/sale-dialog'
import { SaleConfirmDialog } from '@/components/sales/sale-confirm-dialog'
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { SalesKpis } from '@/components/kpi/screens/sales-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

type TableProps = React.ComponentProps<typeof SalesTable>

/** Admin/assistente: carrega as revendedoras para o filtro da coluna. */
function AdminSalesTable(props: TableProps) {
  const { data: users } = useGetUsers()
  const resellers = useMemo(
    () =>
      (users ?? [])
        .filter((user) => user.role === 'RESELLER')
        .map((user) => ({
          id: user.id,
          name: `${user.name.value} ${user.surname.value}`.trim()
        })),
    [users]
  )
  return <SalesTable {...props} resellers={resellers} />
}

type SalesPageProps = {
  role?: 'ADMIN' | 'RESELLER'
}

export function SalesPage({ role = 'ADMIN' }: SalesPageProps) {
  const t = useTranslations('SalesPage')
  const tEmpty = useTranslations('EmptyStates')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isEditStatusDialogOpen, setIsEditStatusDialogOpen] = useState(false)
  const [isMarkInstallmentPaidDialogOpen, setIsMarkInstallmentPaidDialogOpen] =
    useState(false)
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false)
  const [selectedSale, setSelectedSale] = useState<GetOneSaleResponse | null>(
    null
  )

  const router = useRouter()
  const queryClient = useQueryClient()

  const { mutate: updateSale } = useUpdateSale(queryClient)
  const { mutate: updateSaleStatus } = useUpdateSaleStatus(queryClient)
  const { mutateAsync: markInstallmentPaid } =
    useUpdateMarkInstallmentPaid(queryClient)
  const { mutate: deleteSale } = useDeleteSale(queryClient)
  const { mutate: confirmSale } = useConfirmSale(queryClient)

  // Permissões baseadas no role
  const canEdit = role === 'ADMIN'
  const canDelete = true

  const goToCreate = () =>
    router.push(`/${role === 'ADMIN' ? 'home' : 'my-space'}/sales/create`)

  useCreateIntent(goToCreate)

  const Table = role === 'RESELLER' ? SalesTable : AdminSalesTable

  return (
    <>
      <HeaderActions>
        <Button size="sm" onClick={goToCreate}>
          <Plus />
          <span className="hidden sm:inline">{t('newSale')}</span>
        </Button>
      </HeaderActions>

      <SalesKpis role={role} />
      <KpiStripBody>
        {
          <Table
            emptyState={
              <EmptyState
                title={tEmpty(
                  role === 'RESELLER' ? 'salesReseller.title' : 'sales.title'
                )}
                description={tEmpty(
                  role === 'RESELLER'
                    ? 'salesReseller.description'
                    : 'sales.description'
                )}
                action={
                  <Button size="sm" onClick={goToCreate}>
                    <Plus />
                    {tEmpty('sales.action')}
                  </Button>
                }
              />
            }
            showReseller={role !== 'RESELLER'}
            onEdit={
              canEdit
                ? (sale) => {
                    setSelectedSale(sale)
                    setIsDialogOpen(true)
                  }
                : undefined
            }
            onEditStatus={
              canEdit
                ? (sale) => {
                    setSelectedSale(sale)
                    setIsEditStatusDialogOpen(true)
                  }
                : undefined
            }
            onDelete={
              canDelete
                ? (sale) => {
                    setSelectedSale(sale)
                    setIsDeleteDialogOpen(true)
                  }
                : undefined
            }
            onMarkInstallmentPaid={(sale) => {
              setSelectedSale(sale)
              setIsMarkInstallmentPaidDialogOpen(true)
            }}
            onConfirm={(sale) => {
              setSelectedSale(sale)
              setIsConfirmDialogOpen(true)
            }}
          />
        }
      </KpiStripBody>

      <SaleDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={(id, dto) => {
          updateSale({ id, dto })
        }}
        sale={selectedSale}
      />

      <SaleMarkInstallmentPaidDialog
        isOpen={isMarkInstallmentPaidDialogOpen}
        onClose={() => setIsMarkInstallmentPaidDialogOpen(false)}
        onSave={(id, dto) => markInstallmentPaid({ id, dto })}
        sale={selectedSale}
      />

      <SaleEditStatusDialog
        isOpen={isEditStatusDialogOpen}
        onClose={() => setIsEditStatusDialogOpen(false)}
        onSave={(id, dto) => {
          updateSaleStatus({ id, dto })
        }}
        sale={selectedSale}
      />

      <SaleDeleteDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onDelete={(id) => {
          deleteSale(id)
        }}
        sale={selectedSale}
      />

      <SaleConfirmDialog
        isOpen={isConfirmDialogOpen}
        onClose={() => setIsConfirmDialogOpen(false)}
        onConfirm={(id) => {
          confirmSale(id)
        }}
        sale={selectedSale}
      />
    </>
  )
}
