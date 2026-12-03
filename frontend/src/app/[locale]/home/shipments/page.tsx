import { ShipmentsPage } from '@/components/shipments/shipments-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminShipmentsPage() {
  return (
    <PageShell area="admin" pageId="shipments" helpTopic="shipments">
      <ShipmentsPage />
    </PageShell>
  )
}
