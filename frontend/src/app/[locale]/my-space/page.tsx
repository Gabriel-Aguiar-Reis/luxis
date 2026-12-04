import { HomeView } from '@/components/dashboard/home-view'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerHomePage() {
  return (
    <PageShell area="reseller" pageId="dashboard">
      <HomeView area="reseller" />
    </PageShell>
  )
}
