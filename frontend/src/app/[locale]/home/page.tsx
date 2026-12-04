import { AdminHome } from '@/components/dashboard/admin-home'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminDashboardPage() {
  return (
    <PageShell area="admin" pageId="dashboard">
      <AdminHome />
    </PageShell>
  )
}
