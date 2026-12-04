import { Suspense } from 'react'
import { SaleCreateForm } from '@/components/sales/sale-create-form'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerSaleCreatePage() {
  return (
    <PageShell
      area="reseller"
      pageId="saleCreate"
      helpTopic="sales"
      backHref="/my-space/sales"
      mode="scroll"
    >
      <Suspense>
        <SaleCreateForm />
      </Suspense>
    </PageShell>
  )
}
