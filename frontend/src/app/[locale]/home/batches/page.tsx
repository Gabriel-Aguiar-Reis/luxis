import { BatchesPage } from '@/components/batches/batches-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminBatchesPage() {
  return (
    <PageShell area="admin" pageId="batches" helpTopic="batches">
      <BatchesPage />
    </PageShell>
  )
}
