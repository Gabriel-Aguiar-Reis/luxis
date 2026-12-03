import { ReturnsPage } from '@/components/returns/returns-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminUsersReturnsPage() {
  return (
    <PageShell area="admin" pageId="returns" helpTopic="returns">
      <ReturnsPage />
    </PageShell>
  )
}
