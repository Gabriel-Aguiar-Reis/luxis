'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  useGetCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  type CreateCustomerDto,
  type UpdateCustomerDto
} from '@/hooks/use-customers'
import { CustomersTable } from '@/components/customers/customers-table'
import { CustomerDialog } from '@/components/customers/customer-edit-dialog'
import type { GetAllCustomersResponse } from '@/hooks/use-customers'
import { useGetSales } from '@/hooks/use-sales'
import { HeaderActions } from '@/components/layout/page-shell'
import { useCreateIntent } from '@/components/layout/command-menu'
import { CustomersKpis } from '@/components/kpi/screens/registry-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

const EMPTY: never[] = []

export function CustomersPage() {
  const t = useTranslations('CustomersPage')
  const tEmpty = useTranslations('EmptyStates')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<
    GetAllCustomersResponse[0] | null
  >(null)

  const queryClient = useQueryClient()

  const { data: customers, isLoading, isError, refetch } = useGetCustomers()
  const { data: sales } = useGetSales()
  const { mutate: createCustomer } = useCreateCustomer(queryClient)
  const { mutate: updateCustomer } = useUpdateCustomer(queryClient)

  const handleNewCustomer = () => {
    setSelectedCustomer(null)
    setIsDialogOpen(true)
  }

  const handleEditCustomer = (customer: GetAllCustomersResponse[0]) => {
    setSelectedCustomer(customer)
    setIsDialogOpen(true)
  }

  const handleSaveCustomer = (
    id: string | null,
    dto: CreateCustomerDto | UpdateCustomerDto
  ) => {
    if (id) {
      updateCustomer({ id, dto: dto as UpdateCustomerDto })
    } else {
      createCustomer(dto as CreateCustomerDto)
    }
  }

  useCreateIntent(handleNewCustomer)

  return (
    <>
      <HeaderActions>
        <Button size="sm" onClick={handleNewCustomer}>
          <Plus />
          <span className="hidden sm:inline">{t('newCustomer')}</span>
        </Button>
      </HeaderActions>

      <CustomersKpis />
      <KpiStripBody>
        {isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => refetch()} />
          </div>
        ) : (
          <CustomersTable
            customers={customers ?? EMPTY}
            sales={sales ?? EMPTY}
            isLoading={isLoading}
            emptyState={
              <EmptyState
                title={tEmpty('customers.title')}
                description={tEmpty('customers.description')}
                action={
                  <Button size="sm" onClick={handleNewCustomer}>
                    <Plus />
                    {tEmpty('customers.action')}
                  </Button>
                }
              />
            }
            onEdit={handleEditCustomer}
          />
        )}
      </KpiStripBody>

      <CustomerDialog
        customer={selectedCustomer}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveCustomer}
      />
    </>
  )
}
