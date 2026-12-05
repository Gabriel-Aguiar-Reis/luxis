import { MyLeadsPage } from '@/components/leads/my-leads-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerLeadsRoute() {
  return (
    <PageShell area="reseller" pageId="leads" mode="scroll">
      <MyLeadsPage />
    </PageShell>
  )
}
