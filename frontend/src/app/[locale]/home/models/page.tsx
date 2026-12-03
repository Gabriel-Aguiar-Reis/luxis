import { ModelsPage } from '@/components/models/models-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminProductsModelsPage() {
  return (
    <PageShell area="admin" pageId="models" helpTopic="models">
      <ModelsPage />
    </PageShell>
  )
}
