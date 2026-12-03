import { Suspense } from 'react'
import { SaleCreateForm } from '@/components/sales/sale-create-form'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminSaleCreatePage() {
  return (
    <PageShell
      area="admin"
      pageId="saleCreate"
      helpTopic="sales"
      backHref="/home/sales"
      mode="scroll"
    >
      <Suspense>
        <SaleCreateForm />
      </Suspense>
    </PageShell>
  )
}
