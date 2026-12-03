import { SalesPage } from '@/components/sales/sales-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerSalesPage() {
  return (
    <PageShell area="reseller" pageId="sales" helpTopic="sales">
      <SalesPage role="RESELLER" />
    </PageShell>
  )
}
