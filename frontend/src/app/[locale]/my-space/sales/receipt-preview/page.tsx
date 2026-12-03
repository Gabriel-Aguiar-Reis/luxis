import { ReceiptPreviewEntry } from '@/components/sales/receipt-preview-entry'
import { PageShell } from '@/components/layout/page-shell'

export default function ReceiptPreviewPage() {
  return (
    <PageShell
      area="reseller"
      pageId="receiptPreview"
      backHref="/my-space/sales"
      mode="scroll"
    >
      <ReceiptPreviewEntry basePath="/my-space" />
    </PageShell>
  )
}
