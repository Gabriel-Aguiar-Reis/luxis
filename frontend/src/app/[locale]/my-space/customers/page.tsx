import { CustomersPage } from '@/components/customers/customers-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerCustomersPage() {
  return (
    <PageShell area="reseller" pageId="customers" helpTopic="customers">
      <CustomersPage />
    </PageShell>
  )
}
