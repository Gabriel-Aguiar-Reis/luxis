import { ResellerDashboard } from '@/components/dashboard/reseller-dashboard'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerDashboardPage() {
  return (
    <PageShell area="reseller" pageId="dashboard">
      <ResellerDashboard />
    </PageShell>
  )
}
