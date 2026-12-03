import { ProductsPage } from '@/components/products/products-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerInventoryPage() {
  return (
    <PageShell area="reseller" pageId="inventory" helpTopic="products">
      <ProductsPage />
    </PageShell>
  )
}
