import { ReturnsPage } from '@/components/returns/returns-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerReturnsPage() {
  return (
    <PageShell area="reseller" pageId="returns" helpTopic="returns">
      <ReturnsPage />
    </PageShell>
  )
}
