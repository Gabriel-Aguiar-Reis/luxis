import { BatchCreateForm } from '@/components/batches/batch-create-form'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminBatchCreatePage() {
  return (
    <PageShell
      area="admin"
      pageId="batchCreate"
      helpTopic="batches"
      backHref="/home/batches"
      mode="scroll"
    >
      <BatchCreateForm />
    </PageShell>
  )
}
