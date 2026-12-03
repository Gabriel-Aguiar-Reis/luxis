import { TransfersPage } from '@/components/transfers/transfers-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminUsersTransfersPage() {
  return (
    <PageShell area="admin" pageId="transfers" helpTopic="transfers">
      <TransfersPage />
    </PageShell>
  )
}
