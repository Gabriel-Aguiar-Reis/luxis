import { SuppliersPage } from '@/components/suppliers/suppliers-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminSuppliersPage() {
  return (
    <PageShell area="admin" pageId="suppliers" helpTopic="suppliers">
      <SuppliersPage />
    </PageShell>
  )
}
