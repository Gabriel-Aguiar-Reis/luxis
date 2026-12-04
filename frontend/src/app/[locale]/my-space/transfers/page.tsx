import { TransfersPage } from '@/components/transfers/transfers-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerTransfersPage() {
  return (
    <PageShell area="reseller" pageId="transfers" helpTopic="transfers">
      <TransfersPage />
    </PageShell>
  )
}
