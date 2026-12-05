import { AdminLeadsPage } from '@/components/leads/admin-leads-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminLeadsRoute() {
  return (
    <PageShell area="admin" pageId="leads">
      <AdminLeadsPage />
    </PageShell>
  )
}
