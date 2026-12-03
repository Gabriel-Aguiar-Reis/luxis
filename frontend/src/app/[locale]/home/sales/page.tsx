import { SalesPage } from '@/components/sales/sales-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminSalesPage() {
  return (
    <PageShell area="admin" pageId="sales" helpTopic="sales">
      <SalesPage />
    </PageShell>
  )
}
