'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  useGetCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  CreateCustomerDto,
  UpdateCustomerDto
} from '@/hooks/use-customers'
import { CustomersTable } from '@/components/customers/customers-table'
import { CustomerDialog } from '@/components/customers/customer-edit-dialog'
import { GetAllCustomersResponse } from '@/hooks/use-customers'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'

export function CustomersPage() {
  const t = useTranslations('CustomersPage')
  const tEmpty = useTranslations('EmptyStates')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<
    GetAllCustomersResponse[0] | null
  >(null)

  const queryClient = useQueryClient()

  const { data: customers, isLoading, isError, refetch } = useGetCustomers()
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

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
          {t('title')}
        </h2>
        <div className="flex items-center gap-2">
          <BusinessRulesHelp topic="customers" />
          <Button onClick={handleNewCustomer}>
            <Plus className="mr-2 h-4 w-4" />
            {t('newCustomer')}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : !customers || customers.length === 0 ? (
        <EmptyState
          title={tEmpty('customers.title')}
          description={tEmpty('customers.description')}
          action={
            <Button onClick={handleNewCustomer}>
              <Plus className="mr-2 h-4 w-4" />
              {tEmpty('customers.action')}
            </Button>
          }
        />
      ) : (
        <CustomersTable customers={customers} onEdit={handleEditCustomer} />
      )}

      <CustomerDialog
        customer={selectedCustomer}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveCustomer}
      />
    </div>
  )
}
