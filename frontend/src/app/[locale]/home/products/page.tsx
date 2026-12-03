import { ProductsPage } from '@/components/products/products-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminProductsPage() {
  return (
    <PageShell area="admin" pageId="products" helpTopic="products">
      <ProductsPage />
    </PageShell>
  )
}
